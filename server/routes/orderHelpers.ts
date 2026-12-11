import { db } from '../database';

/**
 * Validates one checkout line and reconciles every stock bucket it touches
 * (product, variant, FEFO batches, BOM components, serial numbers).
 *
 * Tax is intentionally NOT computed here: order-level discounts only exist
 * once the whole cart is known, and tax must be charged on the discounted
 * base so the recorded order matches what the POS screen displayed - POST
 * /orders owns that math.
 */
export function processOrderDeduction(item: any, orderId: string, invoiceNumber: string, userName: string, locationId: string, now: string) {
  const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id) as any;
  if (!prod) throw new Error(`Product not found: ${item.product_id}`);

  const unitPrice = item.unit_price !== undefined ? Number(item.unit_price) : Number(prod.selling_price);
  const qty = Number(item.quantity);
  const itemDiscount = Math.max(0, Number(item.discount || 0));

  if (!Number.isFinite(qty) || qty <= 0) throw new Error(`Invalid quantity for ${prod.name}`);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error(`Invalid price for ${prod.name}`);
  if (itemDiscount > unitPrice * qty) throw new Error(`Discount exceeds line total for ${prod.name}`);

  // A BOM product is assembled on demand from its components, so its own
  // finished-goods counter may sit at zero while the item stays sellable.
  // Every other tracking type must have the stock on hand before it sells.
  if (!prod.has_bom && qty > Number(prod.stock_quantity)) {
    throw new Error(`Insufficient stock for ${prod.name} (available: ${prod.stock_quantity})`);
  }

  if (item.variant_id) {
    const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(item.variant_id) as any;
    if (!variant) throw new Error(`Variant not found: ${item.variant_id}`);
    if (qty > Number(variant.stock_quantity)) {
      throw new Error(`Insufficient stock for ${prod.name} (${item.variant_name || variant.name}: ${variant.stock_quantity})`);
    }
    db.prepare('UPDATE product_variants SET stock_quantity = stock_quantity - ? WHERE id = ?').run(qty, item.variant_id);
  }

  const itemSubtotal = unitPrice * qty - itemDiscount;

  // Deduct main product stock
  const newStock = Math.max(0, prod.stock_quantity - qty);
  db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(newStock, now, prod.id);

  // Batch FEFO
  if (prod.has_batches) {
    if (item.batch_id) {
      db.prepare('UPDATE product_batches SET quantity = MAX(0, quantity - ?) WHERE id = ?').run(qty, item.batch_id);
    } else {
      const activeBatches = db.prepare('SELECT * FROM product_batches WHERE product_id = ? AND quantity > 0 ORDER BY expiry_date ASC').all(prod.id) as any[];
      let rem = qty;
      for (const b of activeBatches) {
        if (rem <= 0) break;
        const dec = Math.min(b.quantity, rem);
        db.prepare('UPDATE product_batches SET quantity = quantity - ? WHERE id = ?').run(dec, b.id);
        rem -= dec;
      }
    }
  }

  // BOM
  if (prod.has_bom) {
    const boms = db.prepare('SELECT * FROM product_bom WHERE parent_product_id = ?').all(prod.id) as any[];
    for (const ing of boms) {
      const ingQty = ing.quantity_required * qty;
      const ingProd = db.prepare('SELECT * FROM products WHERE id = ?').get(ing.ingredient_product_id) as any;
      if (ingProd) {
        const ingNew = Math.max(0, ingProd.stock_quantity - ingQty);
        db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(ingNew, now, ingProd.id);
        db.prepare(`
          INSERT INTO stock_movements (
            id, product_id, location_id, movement_type, quantity_delta,
            previous_quantity, new_quantity, unit_cost, reference_id, reason, created_by, created_at
          ) VALUES (?, ?, ?, 'bom_consumption', ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(`mov_bom_${Date.now()}_${ing.id}`, ingProd.id, locationId, -ingQty, ingProd.stock_quantity, ingNew, ingProd.cost_price, orderId, `BOM deduction for ${prod.name}`, userName, now);
      }
    }
  }

  if (item.serial_number) {
    db.prepare("UPDATE product_serials SET status = 'sold', notes = ? WHERE product_id = ? AND serial_number = ?").run(`Sold in ${invoiceNumber}`, prod.id, item.serial_number);
  }

  db.prepare(`
    INSERT INTO stock_movements (
      id, product_id, location_id, batch_id, movement_type, quantity_delta,
      previous_quantity, new_quantity, unit_cost, reference_id, reason, created_by, created_at
    ) VALUES (?, ?, ?, ?, 'sale', ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(`mov_${Date.now()}_${Math.random()}`, prod.id, locationId, item.batch_id || null, -qty, prod.stock_quantity, newStock, prod.cost_price, orderId, `POS Sale: ${invoiceNumber}`, userName, now);

  return {
    productId: prod.id,
    variantId: item.variant_id || null,
    batchId: item.batch_id || null,
    serialNumber: item.serial_number || null,
    productName: item.variant_name ? `${prod.name} (${item.variant_name})` : prod.name,
    sku: item.sku || prod.sku,
    unitPrice,
    costPrice: prod.cost_price,
    quantity: qty,
    subtotal: itemSubtotal,
    discount: itemDiscount
  };
}
