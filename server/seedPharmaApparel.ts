import { db } from './database';

export function seedPharmaAndApparel() {
  const insertProd = db.prepare(`
    INSERT INTO products (
      id, sku, barcode, name, description, category_id, supplier_id, business_type,
      cost_price, selling_price, wholesale_price, stock_quantity, min_stock_level,
      max_stock_level, unit, location_id, image_url, is_active, has_variants,
      has_batches, has_serials, has_bom, custom_attributes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const dateStr = new Date().toISOString();

  const prods = [
    ['prod_ph_1', 'PH-PARA-500MG', '890300300301', 'Paracetamol Extra Strength 500mg (100 Tabs)', 'Fast-acting fever reducer and mild pain reliever', 'cat_6', 'sup_4', 'pharmacy', 2.90, 8.50, 7.00, 52, 15, 120, 'box', 'loc_1', 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300', 1, 0, 1, 0, 0, '{"dosage":"500mg"}', dateStr, dateStr],
    ['prod_ph_2', 'PH-VITC-1000MG', '890300300302', 'Vitamin C 1000mg + Zinc Effervescent (20 Tabs)', 'Immune support orange flavor effervescent tablets', 'cat_6', 'sup_4', 'pharmacy', 3.40, 9.99, 8.20, 31, 10, 80, 'box', 'loc_1', 'https://images.unsplash.com/photo-1550572017-ed200f5e6343?w=300', 1, 0, 1, 0, 0, '{"flavor":"Orange"}', dateStr, dateStr],
    ['prod_ph_3', 'PH-IBU-400MG', '890300300303', 'Ibuprofen Rapid Release 400mg (50 Softgels)', 'Anti-inflammatory targeted headache relief', 'cat_6', 'sup_4', 'pharmacy', 4.20, 11.49, 9.80, 5, 12, 60, 'box', 'loc_1', 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=300', 1, 0, 1, 0, 0, '{"dosage":"400mg"}', dateStr, dateStr],
    ['prod_rt_1', 'RT-ALMOND-MILK', '890400400401', 'Silk Unsweetened Vanilla Almond Milk (64oz)', 'Dairy-free plant-based almond milk enriched with calcium', 'cat_1', 'sup_1', 'retail', 2.10, 4.49, 3.80, 22, 12, 50, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=300', 1, 0, 1, 0, 0, '{"calories":"30 kcal"}', dateStr, dateStr],
    ['prod_rt_2', 'RT-SALT-HIMALAYAN', '890400400402', 'Chef Choice Himalayan Pink Salt Grinder (200g)', 'Natural mineral coarse pink rock salt with ceramic grinder', 'cat_1', 'sup_1', 'retail', 2.80, 6.99, 5.50, 40, 15, 90, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1607672632458-9eb56696346b?w=300', 1, 0, 0, 0, 0, '{"origin":"Pakistan"}', dateStr, dateStr],
    ['prod_ap_1', 'AP-TEE-HEAVY', '890500500501', 'Classic Heavyweight Cotton Crewneck Tee', '100% combed ring-spun cotton preshrunk modern fit tee', 'cat_7', 'sup_5', 'apparel', 6.50, 19.99, 16.00, 48, 15, 120, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300', 1, 1, 0, 0, 0, '{"material":"100% Cotton"}', dateStr, dateStr],
    ['prod_ap_2', 'AP-DENIM-SLIM', '890500500502', 'Selvedge Stretch Denim Jeans - Indigo Wash', 'Premium stretch selvedge denim tailored slim fit', 'cat_7', 'sup_5', 'apparel', 24.00, 69.99, 58.00, 19, 10, 45, 'pair', 'loc_1', 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=300', 1, 1, 0, 0, 0, '{"fabric":"98% Cotton"}', dateStr, dateStr]
  ];

  for (const p of prods) {
    insertProd.run(...p);
  }

  // Batches
  const insertBatch = db.prepare(`
    INSERT INTO product_batches (id, product_id, batch_number, expiry_date, manufactured_date, cost_price, quantity, initial_quantity, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const expNear = new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0];
  const expMonth = new Date(Date.now() + 25 * 86400000).toISOString().split('T')[0];
  const expFuture = new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0];
  const expPast = new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0];

  insertBatch.run('btch_1', 'prod_fb_2', 'LOT-MK-0419', expNear, new Date(Date.now() - 6*86400000).toISOString().split('T')[0], 1.60, 8, 30, 'active');
  insertBatch.run('btch_2', 'prod_fb_4', 'LOT-CR-9912', expNear, new Date(Date.now() - 1*86400000).toISOString().split('T')[0], 1.10, 4, 25, 'active');
  insertBatch.run('btch_3', 'prod_ph_3', 'LOT-IBU-7721', expMonth, new Date(Date.now() - 300*86400000).toISOString().split('T')[0], 4.20, 5, 40, 'active');
  insertBatch.run('btch_4', 'prod_ph_1', 'LOT-PAR-8802', expFuture, new Date(Date.now() - 60*86400000).toISOString().split('T')[0], 2.90, 52, 60, 'active');
  insertBatch.run('btch_5', 'prod_fb_1', 'LOT-CF-1104', expFuture, new Date(Date.now() - 10*86400000).toISOString().split('T')[0], 14.50, 45, 50, 'active');
  insertBatch.run('btch_6', 'prod_rt_1', 'LOT-AM-3022', expPast, new Date(Date.now() - 90*86400000).toISOString().split('T')[0], 2.10, 2, 20, 'expired');

  // Variants
  const insertVariant = db.prepare('INSERT INTO product_variants (id, product_id, sku, barcode, name, cost_price, selling_price, stock_quantity, attributes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertVariant.run('var_1', 'prod_ap_1', 'AP-TEE-BLK-M', '890500500511', 'Size: M / Color: Black', 6.50, 19.99, 16, '{"size":"M","color":"Black"}');
  insertVariant.run('var_2', 'prod_ap_1', 'AP-TEE-BLK-L', '890500500512', 'Size: L / Color: Black', 6.50, 19.99, 20, '{"size":"L","color":"Black"}');
  insertVariant.run('var_3', 'prod_ap_1', 'AP-TEE-WHT-M', '890500500513', 'Size: M / Color: White', 6.50, 19.99, 12, '{"size":"M","color":"White"}');
  insertVariant.run('var_4', 'prod_ap_2', 'AP-DEN-32-32', '890500500521', 'Waist: 32 / Length: 32 - Indigo', 24.00, 69.99, 11, '{"waist":"32","length":"32"}');
  insertVariant.run('var_5', 'prod_ap_2', 'AP-DEN-34-32', '890500500522', 'Waist: 34 / Length: 32 - Indigo', 24.00, 69.99, 8, '{"waist":"34","length":"32"}');
}
