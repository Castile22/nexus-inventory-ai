import { db } from './database';

export function seedOrdersAndPurchases() {
  const insertOrder = db.prepare(`
    INSERT INTO orders (
      id, invoice_number, customer_id, location_id, user_name, total_amount, tax_amount,
      discount_amount, net_amount, payment_method, amount_tendered, change_amount, status,
      notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (
      id, order_id, product_id, variant_id, batch_id, serial_number, product_name,
      sku, unit_price, cost_price, quantity, subtotal, discount, tax
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMovement = db.prepare(`
    INSERT INTO stock_movements (
      id, product_id, location_id, batch_id, movement_type, quantity_delta,
      previous_quantity, new_quantity, unit_cost, reference_id, reason, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const customers = ['cust_1', 'cust_2', 'cust_3', 'cust_4'];
  const paymentMethods: ('cash' | 'card' | 'transfer')[] = ['card', 'cash', 'card', 'card', 'transfer', 'cash'];

  const prods = [
    { id: 'prod_fb_3', name: 'Artisan Caffe Latte (16oz)', sku: 'MENU-LATTE-01', cost: 1.20, price: 5.50 },
    { id: 'prod_fb_4', name: 'Butter Croissant (Fresh Baked)', sku: 'BAKE-CROISSANT-01', cost: 1.10, price: 3.75 },
    { id: 'prod_fb_5', name: 'Blueberry Streusel Muffin', sku: 'BAKE-MUFFIN-01', cost: 1.30, price: 4.25 },
    { id: 'prod_hw_1', name: 'DeWalt 20V MAX Cordless Drill Kit', sku: 'HW-DRILL-20V', cost: 95.00, price: 159.99 },
    { id: 'prod_hw_3', name: 'Multi-Purpose Wood Screws (Box 100)', sku: 'HW-SCREW-WOOD', cost: 3.80, price: 8.99 },
    { id: 'prod_ph_1', name: 'Paracetamol Extra Strength 500mg', sku: 'PH-PARA-500MG', cost: 2.90, price: 8.50 },
    { id: 'prod_rt_1', name: 'Silk Unsweetened Almond Milk', sku: 'RT-ALMOND-MILK', cost: 2.10, price: 4.49 }
  ];

  let seq = 1001;

  /**
   * Basket patterns, expressed as indexes into `prods`.
   *
   * The old logic always paired `prods[0]` (the latte), which put that item in
   * 100% of baskets.  Association-rule lift can never exceed 1 when an item is
   * in every basket, so the market-basket panel always came back empty no
   * matter how the thresholds were tuned.
   *
   * These patterns keep the pairings believable (a drill really is bought with
   * screws; a latte really is bought with a croissant) while making sure no
   * single item dominates - so genuine lift > 1 associations can emerge.
   * Index map: 0 latte, 1 croissant, 2 muffin, 3 drill, 4 screws,
   *            5 paracetamol, 6 almond milk.
   */
  const baskets: number[][] = [
    [0, 1], [0, 1], [0, 1],   // cafe: latte + croissant
    [0, 2],                   // cafe: latte + muffin
    [1, 2],                   // bakery: croissant + muffin (no latte)
    [0], [1], [2],            // singles
    [3, 4], [3, 4], [3, 4],   // hardware: drill + screws (needs screws)
    [3], [4],                 // hardware singles
    [5], [6],                 // pharmacy / grocery singles
    [0, 1, 2],                // full cafe order
  ];

  for (let day = 30; day >= 0; day--) {
    const date = new Date(Date.now() - day * 86400000);
    const count = (date.getDay() === 0 || date.getDay() === 6) ? 5 : 3;

    for (let i = 0; i < count; i++) {
      date.setHours(9 + i * 2, (i * 17) % 60, 0, 0);
      const iso = date.toISOString();
      const oId = `ord_${seq}`;
      const inv = `INV-2026-${seq}`;
      seq++;

      const cust = customers[seq % customers.length];
      const pay = paymentMethods[seq % paymentMethods.length];

      const items = baskets[seq % baskets.length].map(idx => prods[idx]);
      let total = 0;
      const orderItems = items.map((p, idx) => {
        const qty = 1;
        const sub = p.price * qty;
        total += sub;
        return { id: `oi_${oId}_${idx}`, p, qty, sub };
      });

      const tax = total * 0.085;
      const net = total + tax;
      const tendered = pay === 'cash' ? Math.ceil(net / 5) * 5 : net;
      const change = pay === 'cash' ? tendered - net : 0;

      insertOrder.run(oId, inv, cust, 'loc_1', 'David Kim (Cashier)', total, tax, 0, net, pay, tendered, change, 'completed', 'POS Sale', iso);

      for (const item of orderItems) {
        insertOrderItem.run(item.id, oId, item.p.id, null, null, null, item.p.name, item.p.sku, item.p.price, item.p.cost, item.qty, item.sub, 0, item.sub * 0.085);
        insertMovement.run(`mov_${item.id}`, item.p.id, 'loc_1', null, 'sale', -item.qty, 50, 50 - item.qty, item.p.cost, oId, `POS Sale: ${inv}`, 'David Kim', iso);
      }
    }
  }

  // Sample POs
  const insertPo = db.prepare('INSERT INTO purchase_orders (id, po_number, supplier_id, location_id, status, order_date, expected_delivery_date, total_amount, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insertPoItem = db.prepare('INSERT INTO purchase_order_items (id, purchase_order_id, product_id, product_name, sku, unit_cost, quantity_ordered, quantity_received, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');

  insertPo.run('po_1', 'PO-2026-001', 'sup_2', 'loc_2', 'received', new Date(Date.now() - 14*86400000).toISOString().split('T')[0], new Date(Date.now() - 11*86400000).toISOString().split('T')[0], 580.00, 'Bi-weekly restock', new Date(Date.now() - 14*86400000).toISOString());
  insertPoItem.run('poi_1', 'po_1', 'prod_fb_1', 'Colombian Supremo Espresso Beans (1kg)', 'RAW-COFFEE-01', 14.50, 40, 40, 580.00);

  insertPo.run('po_2', 'PO-2026-002', 'sup_3', 'loc_1', 'draft', new Date().toISOString().split('T')[0], new Date(Date.now() + 7*86400000).toISOString().split('T')[0], 950.00, 'AI Suggested Restock', new Date().toISOString());
  insertPoItem.run('poi_2', 'po_2', 'prod_hw_1', 'DeWalt 20V MAX Cordless Drill Kit', 'HW-DRILL-20V', 95.00, 10, 0, 950.00);
}
