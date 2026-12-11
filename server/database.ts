import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const DB_PATH = path.join(DB_DIR, 'nexus_inventory.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS business_profile (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      currency TEXT NOT NULL,
      currency_symbol TEXT NOT NULL,
      tax_rate REAL NOT NULL,
      tax_inclusive INTEGER NOT NULL,
      low_stock_threshold REAL NOT NULL,
      address TEXT,
      phone TEXT,
      email TEXT,
      receipt_header TEXT,
      receipt_footer TEXT,
      theme TEXT NOT NULL DEFAULT 'dark',
      holding_cost_rate REAL DEFAULT 0.20,
      order_cost REAL DEFAULT 25.0
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      business_type TEXT,
      icon TEXT,
      color TEXT
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact_person TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      lead_time_days INTEGER DEFAULT 7,
      payment_terms TEXT,
      rating REAL DEFAULT 5,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      address TEXT,
      is_default INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sku TEXT UNIQUE NOT NULL,
      barcode TEXT,
      name TEXT NOT NULL,
      description TEXT,
      category_id TEXT,
      supplier_id TEXT,
      business_type TEXT NOT NULL,
      cost_price REAL NOT NULL,
      selling_price REAL NOT NULL,
      wholesale_price REAL,
      stock_quantity REAL NOT NULL DEFAULT 0,
      min_stock_level REAL NOT NULL DEFAULT 5,
      max_stock_level REAL,
      unit TEXT NOT NULL DEFAULT 'pcs',
      location_id TEXT,
      image_url TEXT,
      is_active INTEGER DEFAULT 1,
      has_variants INTEGER DEFAULT 0,
      has_batches INTEGER DEFAULT 0,
      has_serials INTEGER DEFAULT 0,
      has_bom INTEGER DEFAULT 0,
      custom_attributes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      barcode TEXT,
      name TEXT NOT NULL,
      cost_price REAL NOT NULL,
      selling_price REAL NOT NULL,
      stock_quantity REAL NOT NULL DEFAULT 0,
      attributes TEXT,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_batches (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      batch_number TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      manufactured_date TEXT,
      cost_price REAL NOT NULL,
      quantity REAL NOT NULL,
      initial_quantity REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_serials (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      serial_number TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_stock',
      warranty_end_date TEXT,
      notes TEXT,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_bom (
      id TEXT PRIMARY KEY,
      parent_product_id TEXT NOT NULL,
      ingredient_product_id TEXT NOT NULL,
      quantity_required REAL NOT NULL,
      unit TEXT NOT NULL,
      FOREIGN KEY (parent_product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (ingredient_product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      address TEXT,
      loyalty_points REAL DEFAULT 0,
      total_spent REAL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_id TEXT,
      location_id TEXT,
      user_name TEXT NOT NULL,
      total_amount REAL NOT NULL,
      tax_amount REAL NOT NULL,
      discount_amount REAL NOT NULL,
      net_amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      amount_tendered REAL NOT NULL,
      change_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      variant_id TEXT,
      batch_id TEXT,
      serial_number TEXT,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      unit_price REAL NOT NULL,
      cost_price REAL NOT NULL,
      quantity REAL NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL DEFAULT 0,
      tax REAL DEFAULT 0,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      po_number TEXT UNIQUE NOT NULL,
      supplier_id TEXT NOT NULL,
      location_id TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      order_date TEXT NOT NULL,
      expected_delivery_date TEXT,
      total_amount REAL NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id TEXT PRIMARY KEY,
      purchase_order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      unit_cost REAL NOT NULL,
      quantity_ordered REAL NOT NULL,
      quantity_received REAL DEFAULT 0,
      subtotal REAL NOT NULL,
      FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      location_id TEXT,
      batch_id TEXT,
      movement_type TEXT NOT NULL,
      quantity_delta REAL NOT NULL,
      previous_quantity REAL NOT NULL,
      new_quantity REAL NOT NULL,
      unit_cost REAL NOT NULL,
      reference_id TEXT,
      reason TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    /*
     * Offline market benchmark reference table.
     *
     * This is PRE-SEEDED reference data, NOT live scraped prices - the whole
     * system runs with zero internet by design.  The source and captured_at
     * columns are carried on every row so the UI can label figures as a dated
     * benchmark instead of implying they are live market quotes.
     *
     * One row per product: the observed low / high / average a comparable
     * item trades at in the local market.
     */
    CREATE TABLE IF NOT EXISTS market_prices (
      id TEXT PRIMARY KEY,
      product_id TEXT UNIQUE NOT NULL,
      market_low REAL NOT NULL,
      market_high REAL NOT NULL,
      market_avg REAL NOT NULL,
      source TEXT,
      captured_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      pin_code TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'cashier',
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      entity_id TEXT,
      user_name TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
    CREATE INDEX IF NOT EXISTS idx_batches_expiry ON product_batches(expiry_date);
    CREATE INDEX IF NOT EXISTS idx_market_prices_product ON market_prices(product_id);
  `);
}
