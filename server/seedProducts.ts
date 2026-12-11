import { db } from './database';

export function seedProductsAndCatalog() {
  const insertProfile = db.prepare(`
    INSERT INTO business_profile (
      id, name, type, currency, currency_symbol, tax_rate, tax_inclusive,
      low_stock_threshold, address, phone, email, receipt_header, receipt_footer, theme,
      holding_cost_rate, order_cost
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProfile.run(
    'prof_1',
    'Nexus Multi-Store Enterprise',
    'retail',
    'PHP',
    '₱',
    8.5,
    0,
    10,
    '100 Innovation Parkway, Suite 400, Tech City, CA 94016',
    '+1 (555) 839-2041',
    'support@nexusinventory.ai',
    'NEXUS ENTERPRISE RETAIL & PROVISIONS\nTax ID: 94-8291038\nVisit us: www.nexusinventory.ai',
    'Thank you for your business!\nItems may be exchanged within 30 days with receipt.\nOffline POS System Powered by Nexus AI',
    'dark',
    0.20,
    25.0
  );

  const insertCategory = db.prepare('INSERT INTO categories (id, name, description, business_type, icon, color) VALUES (?, ?, ?, ?, ?, ?)');
  const categories = [
    ['cat_1', 'Groceries & Provisions', 'Everyday retail items and packaged food', 'retail', 'ShoppingBag', '#0ea5e9'],
    ['cat_2', 'Beverages & Cafe', 'Fresh coffees, teas, syrups and soft drinks', 'food_beverage', 'Coffee', '#f59e0b'],
    ['cat_3', 'Bakery & Fresh Food', 'Artisan pastries and perishable items', 'food_beverage', 'Utensils', '#ef4444'],
    ['cat_4', 'Hardware & Power Tools', 'Tools, fasteners, and heavy hardware', 'hardware', 'Wrench', '#8b5cf6'],
    ['cat_5', 'Electronics & Accessories', 'Gadgets, peripherals and electronics', 'hardware', 'Cpu', '#06b6d4'],
    ['cat_6', 'Pharmacy & Wellness', 'Supplements, OTC medicine, and health care', 'pharmacy', 'Activity', '#10b981'],
    ['cat_7', 'Apparel & Fashion', 'Clothing, footwear, and accessories', 'apparel', 'Shirt', '#ec4899']
  ];
  for (const cat of categories) {
    insertCategory.run(...cat);
  }

  const insertSupplier = db.prepare('INSERT INTO suppliers (id, name, contact_person, email, phone, address, lead_time_days, payment_terms, rating, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const suppliers = [
    ['sup_1', 'Apex Wholesale Distributors', 'David Miller', 'david@apexwholesale.com', '+1 (555) 201-9988', '450 Industrial Ave, Chicago, IL', 5, 'Net 30', 4.8, 'Top tier supplier for packaged retail & grocery items.'],
    ['sup_2', 'Artisan Coffee Roasters Co.', 'Elena Rostova', 'orders@artisancoffee.io', '+1 (555) 482-1192', '12 Roaster Row, Seattle, WA', 3, 'Net 15', 5.0, 'Organic single-origin coffee beans & cafe syrups.'],
    ['sup_3', 'Titan Tool & Hardware Mfg', 'Marcus Vance', 'mvance@titantools.com', '+1 (555) 902-3341', '800 Forge Way, Cleveland, OH', 8, 'Net 45', 4.7, 'Professional grade power tools, fasteners, and drills.'],
    ['sup_4', 'BioHealth Pharmaceuticals', 'Dr. Aris Thorne', 'supply@biohealthrx.com', '+1 (555) 310-7762', '25 Science Park, Boston, MA', 4, 'Net 30', 4.9, 'Licensed OTC medicines, supplements, and vitamins.'],
    ['sup_5', 'Vanguard Apparel & Textiles', 'Chloe Bennett', 'sales@vanguardtextile.com', '+1 (555) 774-2200', '19 Fashion Blvd, Los Angeles, CA', 7, 'Net 30', 4.6, 'Premium ring-spun cotton t-shirts & denim.']
  ];
  for (const sup of suppliers) {
    insertSupplier.run(...sup);
  }

  const insertLocation = db.prepare('INSERT INTO locations (id, name, type, address, is_default) VALUES (?, ?, ?, ?, ?)');
  const locations = [
    ['loc_1', 'Main Storefront', 'store', '100 Innovation Parkway, Floor 1', 1],
    ['loc_2', 'Backroom Cold Storage', 'backroom', '100 Innovation Parkway, Suite B', 0],
    ['loc_3', 'Central Warehouse A', 'warehouse', '900 Logistics Way, Dock 4', 0]
  ];
  for (const loc of locations) {
    insertLocation.run(...loc);
  }

  const insertUser = db.prepare('INSERT INTO users (id, name, username, pin_code, role, is_active) VALUES (?, ?, ?, ?, ?, ?)');
  const users = [
    ['usr_1', 'Alex Mercer (Admin)', 'admin', '1234', 'admin', 1],
    ['usr_2', 'Sarah Connor (Manager)', 'manager', '5678', 'manager', 1],
    ['usr_3', 'David Kim (Cashier)', 'cashier', '0000', 'cashier', 1]
  ];
  for (const u of users) {
    insertUser.run(...u);
  }

  const insertCustomer = db.prepare('INSERT INTO customers (id, name, email, phone, address, loyalty_points, total_spent, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const customers = [
    ['cust_1', 'Bruce Wayne', 'bruce@waynecorp.com', '+1 (555) 019-2831', '1007 Mountain Drive, Gotham', 420, 1850.50, 'VIP Business Client', new Date(Date.now() - 60*86400000).toISOString()],
    ['cust_2', 'Diana Prince', 'diana@themisc.org', '+1 (555) 381-0029', 'Gateway City Museum', 210, 890.00, 'Regular shopper', new Date(Date.now() - 45*86400000).toISOString()],
    ['cust_3', 'Clark Kent', 'clark@dailyplanet.com', '+1 (555) 918-4421', '344 Clinton St, Metropolis', 95, 340.20, 'Prefers digital receipts', new Date(Date.now() - 30*86400000).toISOString()],
    ['cust_4', 'Tony Stark', 'tony@starkind.com', '+1 (555) 888-3000', '10880 Malibu Point, CA', 650, 3200.00, 'Hardware and tools enthusiast', new Date(Date.now() - 50*86400000).toISOString()]
  ];
  for (const cust of customers) {
    insertCustomer.run(...cust);
  }
}
