import { Router, Request, Response } from 'express';
import { db } from '../database';
import { processOrderDeduction } from './orderHelpers';

export const ordersRouter = Router();

// Get recent orders
ordersRouter.get('/', (req: Request, res: Response) => {
  try {
    const orders = db.prepare(`
      SELECT o.*, c.name as customer_name, c.email as customer_email, l.name as location_name
      FROM orders o
      LEFT JOIN customers c ON o.customer_id = c.id
      LEFT JOIN locations l ON o.location_id = l.id
      ORDER BY o.created_at DESC
      LIMIT 100
    `).all() as any[];

    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');

    const result = orders.map(order => ({
      ...order,
      items: getItems.all(order.id)
    }));

    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POS Checkout
ordersRouter.post('/', (req: Request, res: Response) => {
  try {
    const {
      customer_id, location_id, user_name, items, payment_method,
      amount_tendered, discount_amount, notes
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Checkout cart is empty' });
    }

    const method = ['cash', 'card', 'transfer'].includes(payment_method) ? payment_method : 'cash';
    const now = new Date().toISOString();
    const locId = location_id || 'loc_1';
    const cashier = user_name || 'Cashier';
    const r2 = (n: number) => Math.round(n * 100) / 100;

    const result = db.transaction(() => {
      // Unique per attempt - `Date.now()` alone can collide when two
      // checkouts land in the same millisecond.
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      // 8-digit ms tail can never collide with the seeded INV-2026-1xxx series,
      // and the UNIQUE constraint stays as the final backstop.
      const invoiceNumber = `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-8)}`;

      const taxProfile = db.prepare('SELECT tax_rate FROM business_profile LIMIT 1').get() as any;
      const taxRate = Number(taxProfile?.tax_rate ?? 8.5) / 100;

      let subtotalTotal = 0;
      const orderItemsToInsert: any[] = [];

      for (const item of items) {
        const processed = processOrderDeduction(item, orderId, invoiceNumber, cashier, locId, now);
        subtotalTotal += processed.subtotal;
        orderItemsToInsert.push({
          id: `oi_${orderId}_${orderItemsToInsert.length}`,
          orderId,
          ...processed
        });
      }

      // Tax is charged on the DISCOUNTED base so the recorded order matches
      // exactly what the POS screen displayed: (subtotal - discount) * rate.
      // The old math taxed the full subtotal and subtracted the discount
      // afterwards, which silently overcharged every discounted sale.
      const totalDiscount = Math.min(Math.max(0, Number(discount_amount || 0)), subtotalTotal);
      const taxableTotal = subtotalTotal - totalDiscount;
      const taxTotal = r2(taxableTotal * taxRate);

      // Prorate the order tax across the lines (last line absorbs the
      // rounding remainder) so SUM(order_items.tax) === orders.tax_amount.
      let taxAllocated = 0;
      orderItemsToInsert.forEach((oi, idx) => {
        const share = subtotalTotal > 0 ? oi.subtotal / subtotalTotal : 0;
        oi.tax = idx === orderItemsToInsert.length - 1
          ? r2(taxTotal - taxAllocated)
          : r2(taxTotal * share);
        taxAllocated = r2(taxAllocated + oi.tax);
      });

      const netTotal = r2(taxableTotal + taxTotal);
      const tendered = method === 'cash' ? r2(Number(amount_tendered) || netTotal) : netTotal;
      const change = method === 'cash' ? Math.max(0, r2(tendered - netTotal)) : 0;

      db.prepare(`
        INSERT INTO orders (
          id, invoice_number, customer_id, location_id, user_name, total_amount, tax_amount,
          discount_amount, net_amount, payment_method, amount_tendered, change_amount,
          status, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?)
      `).run(orderId, invoiceNumber, customer_id || null, locId, cashier, subtotalTotal, taxTotal, totalDiscount, netTotal, method, tendered, change, notes || 'POS Sale', now);

      const insertOi = db.prepare(`
        INSERT INTO order_items (
          id, order_id, product_id, variant_id, batch_id, serial_number,
          product_name, sku, unit_price, cost_price, quantity, subtotal, discount, tax
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const oi of orderItemsToInsert) {
        insertOi.run(oi.id, oi.orderId, oi.productId, oi.variantId, oi.batchId, oi.serialNumber, oi.productName, oi.sku, oi.unitPrice, oi.costPrice, oi.quantity, oi.subtotal, oi.discount, oi.tax);
      }

      if (customer_id) {
        const points = Math.floor(netTotal / 10);
        db.prepare('UPDATE customers SET loyalty_points = loyalty_points + ?, total_spent = total_spent + ? WHERE id = ?').run(points, netTotal, customer_id);
      }

      const profile = db.prepare('SELECT * FROM business_profile LIMIT 1').get();

      return {
        order: {
          id: orderId,
          invoice_number: invoiceNumber,
          customer_id,
          location_id: locId,
          user_name: cashier,
          total_amount: subtotalTotal,
          tax_amount: taxTotal,
          discount_amount: totalDiscount,
          net_amount: netTotal,
          payment_method: method,
          amount_tendered: tendered,
          change_amount: change,
          status: 'completed',
          created_at: now,
          items: orderItemsToInsert
        },
        profile
      };
    })();

    res.json({ success: true, data: result });
  } catch (err: any) {
    // 400 for cart/data problems the cashier can fix (stock, prices),
    // 500 only for genuinely unexpected failures.
    const clientError = /not found|insufficient|invalid|exceeds/i.test(err.message || '');
    res.status(clientError ? 400 : 500).json({ success: false, error: err.message });
  }
});

