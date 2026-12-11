import { Router, Request, Response } from 'express';
import { db } from '../database';

export const purchasesRouter = Router();

/** Money helper - PO totals are stored rounded to centavos. */
const r2 = (n: number) => Math.round(n * 100) / 100;

// List purchase orders
purchasesRouter.get('/', (req: Request, res: Response) => {
  try {
    const pos = db.prepare(`
      SELECT po.*, s.name as supplier_name, s.email as supplier_email, s.lead_time_days, l.name as location_name
      FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id = s.id
      LEFT JOIN locations l ON po.location_id = l.id
      ORDER BY po.created_at DESC
    `).all() as any[];

    const getItems = db.prepare('SELECT * FROM purchase_order_items WHERE purchase_order_id = ?');

    const result = pos.map(po => ({
      ...po,
      items: getItems.all(po.id)
    }));

    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create Purchase Order
purchasesRouter.post('/', (req: Request, res: Response) => {
  try {
    const { supplier_id, location_id, expected_delivery_date, notes, items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'PO must contain at least one item' });
    }
    if (!supplier_id) {
      return res.status(400).json({ success: false, error: 'Supplier is required' });
    }

    const poId = `po_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    // 6-digit ms tail can never collide with the seeded PO-2026-00x series.
    const poNumber = `PO-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const orderDate = now.split('T')[0];

    db.transaction(() => {
      let totalAmount = 0;
      const resolved = items.map((item: any) => {
        // The product row is the source of truth for name/SKU - trusting the
        // client here let a bad payload hit NOT NULL violations mid-insert.
        const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id) as any;
        if (!prod) throw new Error(`Unknown product: ${item.product_id}`);

        // Accept both snake_case and the older camelCase keys so a stale
        // client bundle cannot silently create garbage lines.
        const qty = Number(item.quantity_ordered ?? item.quantity);
        const cost = Number(item.unit_cost ?? item.unitCost);
        if (!Number.isFinite(qty) || qty <= 0) throw new Error(`Invalid quantity for ${prod.name}`);
        if (!Number.isFinite(cost) || cost < 0) throw new Error(`Invalid unit cost for ${prod.name}`);

        const subtotal = r2(cost * qty);
        totalAmount += subtotal;
        return {
          product_id: prod.id,
          product_name: item.product_name || prod.name,
          sku: item.sku || prod.sku,
          unit_cost: cost,
          quantity_ordered: qty,
          subtotal
        };
      });

      db.prepare(`
        INSERT INTO purchase_orders (
          id, po_number, supplier_id, location_id, status, order_date,
          expected_delivery_date, total_amount, notes, created_at
        ) VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)
      `).run(poId, poNumber, supplier_id, location_id || 'loc_1', orderDate, expected_delivery_date || null, r2(totalAmount), notes || '', now);

      const insertItem = db.prepare(`
        INSERT INTO purchase_order_items (
          id, purchase_order_id, product_id, product_name, sku,
          unit_cost, quantity_ordered, quantity_received, subtotal
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
      `);

      resolved.forEach((line: any, idx: number) => {
        insertItem.run(`poi_${poId}_${idx}`, poId, line.product_id, line.product_name, line.sku, line.unit_cost, line.quantity_ordered, line.subtotal);
      });
    })();

    res.json({ success: true, data: { id: poId, po_number: poNumber } });
  } catch (err: any) {
    const clientError = /unknown product|invalid|required/i.test(err.message || '');
    res.status(clientError ? 400 : 500).json({ success: false, error: err.message });
  }
});

/**
 * Receives a purchase order: bumps stock, opens a batch for batch-tracked
 * products, writes the stock movement and flips the PO status.
 *
 * Shared by POST /:id/receive and PUT /:id/status so the reconciliation
 * logic exists in exactly one place.
 */
const receivePurchaseOrder = (poId: string): void => {
  const now = new Date().toISOString();

  db.transaction(() => {
    const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(poId) as any;
    if (!po) throw new Error('Purchase order not found');
    if (po.status === 'received') throw new Error('Purchase order already received');
    if (po.status === 'cancelled') throw new Error('Cannot receive a cancelled purchase order');

    const items = db.prepare('SELECT * FROM purchase_order_items WHERE purchase_order_id = ?').all(poId) as any[];

    for (const item of items) {
      const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id) as any;
      if (prod) {
        const prevQty = prod.stock_quantity;
        const targetQty = prevQty + item.quantity_ordered;

        db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(targetQty, now, prod.id);

        // If batch tracked, create a new restock batch
        if (prod.has_batches) {
          const expDate = new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0];
          db.prepare(`
            INSERT INTO product_batches (id, product_id, batch_number, expiry_date, manufactured_date, cost_price, quantity, initial_quantity, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
          `).run(`btch_${Date.now()}_${item.id}`, prod.id, `LOT-REC-${Date.now().toString().slice(-4)}`, expDate, now.split('T')[0], item.unit_cost, item.quantity_ordered, item.quantity_ordered);
        }

        db.prepare(`
          INSERT INTO stock_movements (
            id, product_id, location_id, movement_type, quantity_delta,
            previous_quantity, new_quantity, unit_cost, reference_id, reason, created_by, created_at
          ) VALUES (?, ?, ?, 'purchase', ?, ?, ?, ?, ?, ?, 'Procurement', ?)
        `).run(`mov_${Date.now()}_${item.id}`, prod.id, po.location_id || 'loc_1', item.quantity_ordered, prevQty, targetQty, item.unit_cost, poId, `PO Received: ${po.po_number}`, now);
      }

      db.prepare('UPDATE purchase_order_items SET quantity_received = quantity_ordered WHERE id = ?').run(item.id);
    }

    db.prepare("UPDATE purchase_orders SET status = 'received' WHERE id = ?").run(poId);
  })();
};

// Receive Purchase Order (Updates Stock + Batches + Movements)
purchasesRouter.post('/:id/receive', (req: Request<{ id: string }>, res: Response) => {
  try {
    receivePurchaseOrder(req.params.id);
    res.json({ success: true, message: 'Purchase order received and stock updated!' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update PO status from the Purchasing table.  "received" is special-cased
// because it must reconcile stock as well, so it reuses the routine above.
purchasesRouter.put('/:id/status', (req: Request<{ id: string }>, res: Response) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, error: 'Status is required' });
    }

    if (status === 'received') {
      receivePurchaseOrder(req.params.id);
      return res.json({ success: true, message: 'Purchase order received and stock updated!' });
    }

    const allowed = ['draft', 'confirmed', 'ordered', 'shipped', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, error: `Invalid status "${status}". Allowed: ${allowed.join(', ')}` });
    }

    const existing = db.prepare('SELECT status FROM purchase_orders WHERE id = ?').get(req.params.id) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Purchase order not found' });
    }
    // Stock was already reconciled - flipping a received PO back to draft or
    // cancelled would leave inventory permanently out of sync with the ledger.
    if (existing.status === 'received') {
      return res.status(400).json({ success: false, error: 'Received purchase orders cannot be changed' });
    }

    db.prepare('UPDATE purchase_orders SET status = ? WHERE id = ?').run(status, req.params.id);

    res.json({ success: true, message: `Purchase order marked as ${status}` });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
