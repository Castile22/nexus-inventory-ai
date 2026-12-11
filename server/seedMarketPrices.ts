import { db } from './database';

/**
 * Offline market benchmark seed.
 *
 * IMPORTANT - these are PRE-SEEDED REFERENCE FIGURES, not live scraped prices.
 * The system is "100% offline by design", so there is no network call here and
 * there never will be.  Every row carries a `source` + `captured_at` timestamp
 * so the UI can present the number honestly as a dated benchmark instead of
 * implying it is a live market quote.
 *
 * The catalogue is deliberately skewed so a demo shows all three outcomes:
 *   - items priced ABOVE the benchmark  (overpriced - review)
 *   - items priced BELOW the benchmark  (underpriced - room to raise)
 *   - items priced within +/-3%         (competitively priced)
 *
 * Rows are keyed by SKU, not product id, so a re-seed that regenerates ids
 * still matches.  The benchmark only applies to products that exist, so an
 * unknown SKU is skipped rather than throwing.
 */

const SOURCE = 'PH Retail Market Benchmark';
// Fixed timestamp so the seeded dataset is deterministic across resets.
const CAPTURED_AT = '2026-10-24T00:00:00.000Z';

interface Benchmark {
  low: number;
  avg: number;
  high: number;
  /** Short note shown alongside the figure in the assistant. */
  note?: string;
}

/**
 * sku -> benchmark band.
 * `avg` is the reference point we compare the store's selling_price against.
 */
const BENCHMARKS: Record<string, Benchmark> = {
  // --- Food & Beverage -------------------------------------------------
  'MENU-LATTE-01':     { low: 4.75,  avg: 5.25,  high: 5.95 },
  'BAKE-CROISSANT-01': { low: 3.40,  avg: 3.95,  high: 4.50 },
  'BAKE-MUFFIN-01':    { low: 3.80,  avg: 4.40,  high: 5.10 },
  'RAW-COFFEE-01':     { low: 20.50, avg: 22.50, high: 26.00 },
  'RAW-MILK-01':       { low: 2.95,  avg: 3.35,  high: 3.85 },

  // --- Hardware --------------------------------------------------------
  'HW-DRILL-20V':      { low: 135.00, avg: 149.00, high: 168.00 },
  'HW-HAMMER-16OZ':    { low: 21.50,  avg: 24.50,  high: 28.50 },
  'HW-SCREW-WOOD':     { low: 7.95,   avg: 9.25,   high: 10.75 },
  'EL-USBC-HUB-7IN1':  { low: 41.50,  avg: 46.50,  high: 54.00 },

  // --- Pharmacy --------------------------------------------------------
  'PH-PARA-500MG':     { low: 7.25,  avg: 8.25,  high: 9.50 },
  'PH-IBU-400MG':      { low: 10.50, avg: 12.00, high: 13.75 },
  'PH-VITC-1000MG':    { low: 9.00,  avg: 10.25, high: 11.90 },

  // --- Retail ----------------------------------------------------------
  'RT-ALMOND-MILK':    { low: 4.15,  avg: 4.75,  high: 5.40 },
  'RT-SALT-HIMALAYAN': { low: 5.95,  avg: 6.75,  high: 7.85 },

  // --- Apparel ---------------------------------------------------------
  'AP-TEE-HEAVY':      { low: 16.50, avg: 18.50, high: 21.50 },
  'AP-DENIM-SLIM':     { low: 64.00, avg: 74.50, high: 86.00 }
};

export function seedMarketPrices(): number {
  const products = db
    .prepare('SELECT id, sku FROM products WHERE is_active = 1')
    .all() as { id: string; sku: string }[];

  const insert = db.prepare(`
    INSERT INTO market_prices (id, product_id, market_low, market_high, market_avg, source, captured_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(product_id) DO UPDATE SET
      market_low = excluded.market_low,
      market_high = excluded.market_high,
      market_avg = excluded.market_avg,
      source = excluded.source,
      captured_at = excluded.captured_at
  `);

  let seeded = 0;
  for (const p of products) {
    const b = BENCHMARKS[p.sku];
    // Unknown SKU: skip quietly rather than abort the whole seed.
    if (!b) continue;
    insert.run(`mkt_${p.id}`, p.id, b.low, b.high, b.avg, SOURCE, CAPTURED_AT);
    seeded++;
  }

  return seeded;
}
