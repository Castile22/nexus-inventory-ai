import { db } from './database';
import { seedProductsAndCatalog } from './seedProducts';
import { seedFbAndHardware } from './seedFbHardware';
import { seedPharmaAndApparel } from './seedPharmaApparel';
import { seedOrdersAndPurchases } from './seedOrders';
import { seedMarketPrices } from './seedMarketPrices';

export function seedDatabaseIfEmpty() {
  const productCount = (db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number }).count;
  // "Empty catalogue" is NOT the same as "fresh database".  The user can clear
  // the inventory on purpose (POST /api/profile/clear-inventory) and key in
  // their own products; keying the seed off products alone made the next
  // startup re-seed the demo catalogue and then crash on the business_profile
  // primary key.  The profile row is the real "this store is configured" marker.
  const profileCount = (db.prepare('SELECT COUNT(*) as count FROM business_profile').get() as { count: number }).count;

  if (productCount > 0 || profileCount > 0) {
    if (productCount > 0) {
      console.log(`Database already populated with ${productCount} products.`);
      // market_prices is keyed by SKU and upserts, so it is safe - and necessary
      // - to (re)apply it here: an existing database created before the benchmark
      // feature shipped would otherwise never gain the table's rows, and every
      // "market price" question would answer "no benchmark recorded".
      const mkt = seedMarketPrices();
      if (mkt > 0) console.log(`Market benchmark applied to ${mkt} products.`);
    } else {
      console.log('Store is configured with an empty catalogue - skipping the demo seed.');
    }
    return;
  }

  console.log('Seeding database with multi-business catalog & 30-day analytics data...');

  db.transaction(() => {
    seedProductsAndCatalog();
    seedFbAndHardware();
    seedPharmaAndApparel();
    seedOrdersAndPurchases();
    seedMarketPrices();
  })();

  console.log('Database seeded successfully!');
}

/**
 * Empties the INVENTORY while keeping the store configured.
 *
 * Used when the user wants to start from a blank catalogue and key in their own
 * products.  Categories, suppliers, locations, customers and the business
 * profile survive on purpose - they are configuration, not inventory, and the
 * product form needs them to stay selectable.
 *
 * Sales history goes too: order_items/purchase_order_items point at products
 * that no longer exist, so leaving them behind would corrupt every analytics
 * query that joins them.
 *
 * Reversible: POST /api/profile/preset re-seeds the full demo dataset.
 */
export function clearInventory(): { removedProducts: number } {
  const before = (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c;
  db.transaction(() => {
    // Children before parents - FK enforcement is ON.
    db.exec(`
      DELETE FROM order_items;
      DELETE FROM orders;
      DELETE FROM purchase_order_items;
      DELETE FROM purchase_orders;
      DELETE FROM stock_movements;
      DELETE FROM product_bom;
      DELETE FROM product_batches;
      DELETE FROM product_serials;
      DELETE FROM product_variants;
      DELETE FROM market_prices;
      DELETE FROM products;
    `);
  })();
  console.log(`Inventory cleared - removed ${before} products.`);
  return { removedProducts: before };
}

export function resetDatabaseWithPreset(presetType: string) {
  db.transaction(() => {
    // Clear all tables (children before parents - FK enforcement is ON).
    db.exec(`
      DELETE FROM order_items;
      DELETE FROM orders;
      DELETE FROM purchase_order_items;
      DELETE FROM purchase_orders;
      DELETE FROM stock_movements;
      DELETE FROM product_bom;
      DELETE FROM product_batches;
      DELETE FROM product_serials;
      DELETE FROM product_variants;
      DELETE FROM market_prices;
      DELETE FROM products;
      DELETE FROM categories;
      DELETE FROM suppliers;
      DELETE FROM locations;
      DELETE FROM customers;
      DELETE FROM business_profile;
      DELETE FROM users;
      DELETE FROM audit_logs;
    `);

    // Future-proof guard: a table added by a new feature that is missing from
    // the DELETE list above used to kill the re-seed with an opaque UNIQUE
    // constraint error (the missing `locations` delete did exactly this).
    // Fail loudly - and roll the whole reset back - instead.
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    ).all() as { name: string }[];
    for (const { name } of tables) {
      const row = db.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get() as any;
      if (row.c > 0) {
        throw new Error(
          `Preset reset left ${row.c} rows in "${name}" - add it to the DELETE list in resetDatabaseWithPreset`
        );
      }
    }

    seedProductsAndCatalog();
    seedFbAndHardware();
    seedPharmaAndApparel();
    seedOrdersAndPurchases();
    seedMarketPrices();

    if (presetType) {
      db.prepare('UPDATE business_profile SET type = ? WHERE id = ?').run(presetType, 'prof_1');
    }
  })();

  console.log(`Database reset and seeded for preset: ${presetType}`);
}
