import { db } from './database';

export function seedFbAndHardware() {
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
    ['prod_fb_1', 'RAW-COFFEE-01', '890100100101', 'Colombian Supremo Espresso Beans (1kg)', 'Single origin dark roast coffee beans for espresso', 'cat_2', 'sup_2', 'food_beverage', 14.50, 24.00, 20.00, 45, 12, 100, 'kg', 'loc_2', 'https://images.unsplash.com/photo-1587734195503-904fca47e0e9?w=300', 1, 0, 1, 0, 0, '{"origin":"Colombia","roast":"Dark"}', dateStr, dateStr],
    ['prod_fb_2', 'RAW-MILK-01', '890100100102', 'Whole Organic Barista Milk (1L)', 'Steam-ready fresh organic whole milk', 'cat_2', 'sup_1', 'food_beverage', 1.60, 3.20, 2.80, 8, 15, 60, 'l', 'loc_2', 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=300', 1, 0, 1, 0, 0, '{"fat":"3.8%","temp":"Refrigerated"}', dateStr, dateStr],
    ['prod_fb_3', 'MENU-LATTE-01', '890100100103', 'Artisan Caffe Latte (16oz)', 'Double espresso with silky steamed milk & latte art', 'cat_2', 'sup_2', 'food_beverage', 1.20, 5.50, 5.00, 100, 20, 200, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=300', 1, 0, 0, 0, 1, '{"caffeine":"High","serving":"Hot/Iced"}', dateStr, dateStr],
    ['prod_fb_4', 'BAKE-CROISSANT-01', '890100100104', 'Butter Croissant (Fresh Baked)', 'Authentic French golden flaky butter croissant', 'cat_3', 'sup_1', 'food_beverage', 1.10, 3.75, 3.25, 4, 15, 50, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=300', 1, 0, 1, 0, 0, '{"shelfLifeHours":"24h","bakedDaily":true}', dateStr, dateStr],
    ['prod_fb_5', 'BAKE-MUFFIN-01', '890100100105', 'Blueberry Streusel Muffin', 'Fresh blueberries with crunchy oat streusel topping', 'cat_3', 'sup_1', 'food_beverage', 1.30, 4.25, 3.75, 18, 10, 40, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1586985289688-ca3cf47d3e6e?w=300', 1, 0, 1, 0, 0, '{"sweetness":"Medium"}', dateStr, dateStr],
    ['prod_hw_1', 'HW-DRILL-20V', '890200200201', 'DeWalt 20V MAX Cordless Drill Kit', 'Brushless motor cordless drill with 2 batteries & charger', 'cat_4', 'sup_3', 'hardware', 95.00, 159.99, 139.99, 6, 8, 30, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=300', 1, 0, 0, 1, 0, '{"voltage":"20V","warranty":"3 Years","motor":"Brushless"}', dateStr, dateStr],
    ['prod_hw_2', 'HW-HAMMER-16OZ', '890200200202', 'Titanium Pro 16oz Claw Hammer', 'Shock-absorbing grip forged steel claw hammer', 'cat_4', 'sup_3', 'hardware', 12.50, 24.99, 21.00, 28, 10, 50, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1586864387967-d02ef85d93e8?w=300', 1, 0, 0, 0, 0, '{"weight":"16oz","material":"Forged Steel"}', dateStr, dateStr],
    ['prod_hw_3', 'HW-SCREW-WOOD', '890200200203', 'Multi-Purpose Wood Screws (Box 100)', 'Zinc plated countersunk star drive wood screws', 'cat_4', 'sup_3', 'hardware', 3.80, 8.99, 7.50, 65, 20, 150, 'box', 'loc_3', 'https://images.unsplash.com/photo-1581783342308-f792dbdd27c5?w=300', 1, 0, 0, 0, 0, '{"size":"#8 x 2 inch","count":100}', dateStr, dateStr],
    ['prod_hw_4', 'EL-USBC-HUB-7IN1', '890200200204', 'Anker 7-in-1 USB-C Power Hub 4K HDMI', 'Ultra-fast 100W PD charging & 4K HDMI multi-port hub', 'cat_5', 'sup_1', 'hardware', 24.00, 49.99, 42.00, 14, 8, 40, 'pcs', 'loc_1', 'https://images.unsplash.com/photo-1625842268584-8f3296236761?w=300', 1, 0, 0, 1, 0, '{"ports":"HDMI, USB-C, 100W PD"}', dateStr, dateStr]
  ];

  for (const p of prods) {
    insertProd.run(...p);
  }

  // BOM
  const insertBom = db.prepare('INSERT INTO product_bom (id, parent_product_id, ingredient_product_id, quantity_required, unit) VALUES (?, ?, ?, ?, ?)');
  insertBom.run('bom_1', 'prod_fb_3', 'prod_fb_1', 0.02, 'kg');
  insertBom.run('bom_2', 'prod_fb_3', 'prod_fb_2', 0.22, 'l');

  // Serials for Hardware
  const insertSerial = db.prepare('INSERT INTO product_serials (id, product_id, serial_number, status, warranty_end_date, notes) VALUES (?, ?, ?, ?, ?, ?)');
  const warrantyDate = new Date(Date.now() + 365 * 3 * 86400000).toISOString().split('T')[0];
  insertSerial.run('srl_1', 'prod_hw_1', 'DW-20V-99201', 'in_stock', warrantyDate, 'Tested OK in inspection');
  insertSerial.run('srl_2', 'prod_hw_1', 'DW-20V-99202', 'in_stock', warrantyDate, 'Warehouse stock');
  insertSerial.run('srl_3', 'prod_hw_1', 'DW-20V-99203', 'in_stock', warrantyDate, 'Display unit');
  insertSerial.run('srl_4', 'prod_hw_4', 'ANK-HUB-40192', 'in_stock', warrantyDate, 'Retail packaged');
}
