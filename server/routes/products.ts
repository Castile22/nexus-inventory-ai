import { Router, Request, Response } from 'express';
import { db } from '../database';

export const productsRouter = Router();

/**
 * The UI branches on a single `tracking_type` value, but the schema stores
 * four independent boolean flags instead.  Derive the field the components
 * expect.  Every product in the dataset sets at most one flag, so the
 * precedence order is only a tie-breaker for future data.
 */
const deriveTrackingType = (row: any): string => {
  if (row.has_batches) return 'batch';
  if (row.has_serials) return 'serial';
  if (row.has_bom) return 'bom';
  if (row.has_variants) return 'variant';
  return 'standard';
};

// Get all products with related variants, batches, serials, and BOM
productsRouter.get('/', (req: Request, res: Response) => {
  try {
    const products = db.prepare(`
      SELECT p.*, c.name as category_name, c.color as category_color, s.name as supplier_name, l.name as location_name,
             mp.market_low, mp.market_high, mp.market_avg, mp.source as market_source, mp.captured_at as market_captured_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN locations l ON p.location_id = l.id
      LEFT JOIN market_prices mp ON mp.product_id = p.id
      WHERE p.is_active = 1
      ORDER BY p.name ASC
    `).all() as any[];

    const getVariants = db.prepare('SELECT * FROM product_variants WHERE product_id = ?');
    const getBatches = db.prepare('SELECT * FROM product_batches WHERE product_id = ? ORDER BY expiry_date ASC');
    const getSerials = db.prepare('SELECT * FROM product_serials WHERE product_id = ?');
    const getBom = db.prepare(`
      SELECT b.*, p.name as ingredient_name, p.sku as ingredient_sku, p.cost_price as ingredient_cost, p.stock_quantity as ingredient_stock, b.unit as ingredient_unit
      FROM product_bom b
      JOIN products p ON b.ingredient_product_id = p.id
      WHERE b.parent_product_id = ?
    `);

    const enriched = products.map(prod => {
      const variants = prod.has_variants ? getVariants.all(prod.id) : [];
      const batches = prod.has_batches ? getBatches.all(prod.id) : [];
      const serials = prod.has_serials ? getSerials.all(prod.id) : [];
      const bom = prod.has_bom ? getBom.all(prod.id) : [];

      let customAttributes = {};
      try {
        customAttributes = prod.custom_attributes ? JSON.parse(prod.custom_attributes) : {};
      } catch {
        customAttributes = {};
      }

      // Offline market benchmark.  Derived here (not stored) so a manual price
      // edit re-figures the comparison immediately instead of leaving a stale
      // percentage.  Positive = above benchmark, negative = below.
      const marketAvg = prod.market_avg != null ? Number(prod.market_avg) : null;
      const selling = Number(prod.selling_price) || 0;
      const priceDeltaPct =
        marketAvg != null && marketAvg > 0 ? ((selling - marketAvg) / marketAvg) * 100 : null;

      return {
        ...prod,
        custom_attributes: customAttributes,
        tracking_type: deriveTrackingType(prod),
        market_avg: marketAvg,
        market_low: prod.market_low != null ? Number(prod.market_low) : null,
        market_high: prod.market_high != null ? Number(prod.market_high) : null,
        market_source: prod.market_source ?? null,
        market_captured_at: prod.market_captured_at ?? null,
        price_delta_pct: priceDeltaPct,
        variants,
        batches,
        serials,
        bom
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get single product
productsRouter.get('/:id', (req: Request, res: Response) => {
  try {
    const prod = db.prepare(`
      SELECT p.*, c.name as category_name, s.name as supplier_name, l.name as location_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN locations l ON p.location_id = l.id
      WHERE p.id = ?
    `).get(req.params.id) as any;

    if (!prod) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    const variants = db.prepare('SELECT * FROM product_variants WHERE product_id = ?').all(prod.id);
    const batches = db.prepare('SELECT * FROM product_batches WHERE product_id = ? ORDER BY expiry_date ASC').all(prod.id);
    const serials = db.prepare('SELECT * FROM product_serials WHERE product_id = ?').all(prod.id);
    const bom = db.prepare(`
      SELECT b.*, p.name as ingredient_name, p.sku as ingredient_sku, p.cost_price as ingredient_cost, p.stock_quantity as ingredient_stock, b.unit as ingredient_unit
      FROM product_bom b
      JOIN products p ON b.ingredient_product_id = p.id
      WHERE b.parent_product_id = ?
    `).all(prod.id);

    let customAttributes = {};
    try {
      customAttributes = prod.custom_attributes ? JSON.parse(prod.custom_attributes) : {};
    } catch {
      customAttributes = {};
    }

    res.json({
      success: true,
      data: {
        ...prod,
        custom_attributes: customAttributes,
        tracking_type: deriveTrackingType(prod),
        variants,
        batches,
        serials,
        bom
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create product
productsRouter.post('/', (req: Request, res: Response) => {
  try {
    const {
      sku, barcode, name, description, category_id, supplier_id, business_type,
      cost_price, selling_price, wholesale_price, stock_quantity, min_stock_level,
      max_stock_level, unit, location_id, image_url, has_variants, has_batches,
      has_serials, has_bom, custom_attributes, variants, batches, bom
    } = req.body;

    const id = `prod_${Date.now()}`;
    const now = new Date().toISOString();

    db.transaction(() => {
      db.prepare(`
        INSERT INTO products (
          id, sku, barcode, name, description, category_id, supplier_id, business_type,
          cost_price, selling_price, wholesale_price, stock_quantity, min_stock_level,
          max_stock_level, unit, location_id, image_url, is_active, has_variants,
          has_batches, has_serials, has_bom, custom_attributes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, sku || `SKU-${Date.now()}`, barcode || `${Date.now()}`, name, description || '',
        category_id || 'cat_1', supplier_id || 'sup_1', business_type || 'retail',
        cost_price || 0, selling_price || 0, wholesale_price || 0, stock_quantity || 0,
        min_stock_level || 5, max_stock_level || 100, unit || 'pcs', location_id || 'loc_1',
        image_url || '',
        has_variants ? 1 : 0, has_batches ? 1 : 0, has_serials ? 1 : 0, has_bom ? 1 : 0,
        JSON.stringify(custom_attributes || {}), now, now
      );

      if (has_variants && Array.isArray(variants)) {
        const insertVar = db.prepare('INSERT INTO product_variants (id, product_id, sku, barcode, name, cost_price, selling_price, stock_quantity, attributes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        variants.forEach((v: any, idx: number) => {
          insertVar.run(`var_${id}_${idx}`, id, v.sku || `${sku}-V${idx}`, v.barcode || '', v.name, v.cost_price || cost_price, v.selling_price || selling_price, v.stock_quantity || 0, JSON.stringify(v.attributes || {}));
        });
      }

      if (has_batches && Array.isArray(batches)) {
        const insertBatch = db.prepare('INSERT INTO product_batches (id, product_id, batch_number, expiry_date, manufactured_date, cost_price, quantity, initial_quantity, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        batches.forEach((b: any, idx: number) => {
          insertBatch.run(`btch_${id}_${idx}`, id, b.batch_number || `LOT-${Date.now()}`, b.expiry_date, b.manufactured_date || now.split('T')[0], b.cost_price || cost_price, b.quantity || 0, b.quantity || 0, 'active');
        });
      }

      if (has_bom && Array.isArray(bom)) {
        const insertBomItem = db.prepare('INSERT INTO product_bom (id, parent_product_id, ingredient_product_id, quantity_required, unit) VALUES (?, ?, ?, ?, ?)');
        bom.forEach((bItem: any, idx: number) => {
          insertBomItem.run(`bom_${id}_${idx}`, id, bItem.ingredient_product_id, bItem.quantity_required, bItem.unit || 'pcs');
        });
      }

      if ((stock_quantity || 0) > 0) {
        db.prepare(`
          INSERT INTO stock_movements (
            id, product_id, location_id, movement_type, quantity_delta,
            previous_quantity, new_quantity, unit_cost, reason, created_by, created_at
          ) VALUES (?, ?, ?, 'initial', ?, 0, ?, ?, 'Initial inventory setup', 'Admin', ?)
        `).run(`mov_${Date.now()}`, id, location_id || 'loc_1', stock_quantity, stock_quantity, cost_price || 0, now);
      }
    })();

    res.json({ success: true, data: { id, name } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
// Adjust stock count manually
productsRouter.post('/:id/adjust-stock', (req: Request, res: Response) => {
  try {
    const { new_quantity, reason, unit_cost } = req.body;
    const prodId = req.params.id;
    const now = new Date().toISOString();

    db.transaction(() => {
      const prod = db.prepare('SELECT stock_quantity, cost_price, location_id FROM products WHERE id = ?').get(prodId) as any;
      if (!prod) throw new Error('Product not found');

      const prevQty = prod.stock_quantity;
      const targetQty = Number(new_quantity);
      const delta = targetQty - prevQty;
      const cost = unit_cost !== undefined ? Number(unit_cost) : prod.cost_price;

      db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(targetQty, now, prodId);

      db.prepare(`
        INSERT INTO stock_movements (
          id, product_id, location_id, movement_type, quantity_delta,
          previous_quantity, new_quantity, unit_cost, reason, created_by, created_at
        ) VALUES (?, ?, ?, 'adjustment', ?, ?, ?, ?, ?, 'Manager', ?)
      `).run(`mov_${Date.now()}`, prodId, prod.location_id || 'loc_1', delta, prevQty, targetQty, cost, reason || 'Manual stock adjustment', now);
    })();

    res.json({ success: true, message: 'Stock updated successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update product
productsRouter.put('/:id', (req: Request, res: Response) => {
  try {
    const {
      sku, barcode, name, description, category_id, supplier_id,
      cost_price, selling_price, wholesale_price, min_stock_level,
      max_stock_level, unit, location_id, image_url, custom_attributes,
      has_variants, has_batches, has_serials, has_bom
    } = req.body;
    const now = new Date().toISOString();

    // Only touch a flag when the client actually sent one (undefined -> null
    // -> COALESCE keeps the stored value).
    const flag = (v: any) => (v === undefined || v === null ? null : (v ? 1 : 0));

    const info = db.prepare(`
      UPDATE products SET
        sku = COALESCE(?, sku),
        barcode = COALESCE(?, barcode),
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        category_id = COALESCE(?, category_id),
        supplier_id = COALESCE(?, supplier_id),
        cost_price = COALESCE(?, cost_price),
        selling_price = COALESCE(?, selling_price),
        wholesale_price = COALESCE(?, wholesale_price),
        min_stock_level = COALESCE(?, min_stock_level),
        max_stock_level = COALESCE(?, max_stock_level),
        unit = COALESCE(?, unit),
        location_id = COALESCE(?, location_id),
        image_url = COALESCE(?, image_url),
        custom_attributes = COALESCE(?, custom_attributes),
        has_variants = COALESCE(?, has_variants),
        has_batches = COALESCE(?, has_batches),
        has_serials = COALESCE(?, has_serials),
        has_bom = COALESCE(?, has_bom),
        updated_at = ?
      WHERE id = ?
    `).run(
      sku, barcode, name, description, category_id, supplier_id,
      cost_price, selling_price, wholesale_price, min_stock_level,
      max_stock_level, unit, location_id, image_url,
      custom_attributes ? JSON.stringify(custom_attributes) : null,
      flag(has_variants), flag(has_batches), flag(has_serials), flag(has_bom),
      now, req.params.id
    );

    if (info.changes === 0) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    res.json({ success: true, message: 'Product updated successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Batches listing
productsRouter.get('/meta/batches', (req: Request, res: Response) => {
  try {
    const batches = db.prepare(`
      SELECT b.*, p.name as product_name, p.sku as product_sku, p.unit as product_unit
      FROM product_batches b
      JOIN products p ON b.product_id = p.id
      ORDER BY b.expiry_date ASC
    `).all();
    res.json({ success: true, data: batches });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Serials listing
productsRouter.get('/meta/serials', (req: Request, res: Response) => {
  try {
    const serials = db.prepare(`
      SELECT s.*, p.name as product_name, p.sku as product_sku
      FROM product_serials s
      JOIN products p ON s.product_id = p.id
      ORDER BY s.serial_number ASC
    `).all();
    res.json({ success: true, data: serials });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Stock Movements listing
productsRouter.get('/meta/movements', (req: Request, res: Response) => {
  try {
    const movements = db.prepare(`
      SELECT m.*, p.name as product_name, p.sku as product_sku, l.name as location_name
      FROM stock_movements m
      JOIN products p ON m.product_id = p.id
      LEFT JOIN locations l ON m.location_id = l.id
      ORDER BY m.created_at DESC
      LIMIT 100
    `).all();
    res.json({ success: true, data: movements });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Per-product sub-resources
 *
 * These are declared AFTER the /meta/* literals on purpose: a route such
 * as `/:id/batches` would otherwise swallow `/meta/batches` (Express
 * matches in registration order, and `meta` would bind to `:id`).
 * ------------------------------------------------------------------ */

// Variants for a single product (POS variant picker)
productsRouter.get('/:id/variants', (req: Request, res: Response) => {
  try {
    const variants = db.prepare(
      'SELECT * FROM product_variants WHERE product_id = ? ORDER BY name ASC'
    ).all(req.params.id);
    res.json({ success: true, data: variants });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Batches / lots for a single product (FEFO tracker).
// `manufacturing_date` is an alias for the column `manufactured_date`,
// which is how BatchSerialModal reads it.
productsRouter.get('/:id/batches', (req: Request, res: Response) => {
  try {
    const batches = db.prepare(`
      SELECT b.*, b.manufactured_date AS manufacturing_date
      FROM product_batches b
      WHERE b.product_id = ?
      ORDER BY b.expiry_date ASC
    `).all(req.params.id);
    res.json({ success: true, data: batches });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Serial numbers for a single product.
// `warranty_expiry` aliases the column `warranty_end_date`.
productsRouter.get('/:id/serials', (req: Request, res: Response) => {
  try {
    const serials = db.prepare(`
      SELECT s.*, s.warranty_end_date AS warranty_expiry
      FROM product_serials s
      WHERE s.product_id = ?
      ORDER BY s.serial_number ASC
    `).all(req.params.id);
    res.json({ success: true, data: serials });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Bill of materials for a single product
productsRouter.get('/:id/bom', (req: Request, res: Response) => {
  try {
    const bom = db.prepare(`
      SELECT b.*, p.name as ingredient_name, p.sku as ingredient_sku,
             p.cost_price as ingredient_cost, p.stock_quantity as ingredient_stock,
             b.unit as ingredient_unit
      FROM product_bom b
      JOIN products p ON b.ingredient_product_id = p.id
      WHERE b.parent_product_id = ?
    `).all(req.params.id);
    res.json({ success: true, data: bom });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Deactivate (soft delete) - keeps sales history and stock movements intact
productsRouter.delete('/:id', (req: Request, res: Response) => {
  try {
    const now = new Date().toISOString();
    const info = db.prepare(
      'UPDATE products SET is_active = 0, updated_at = ? WHERE id = ?'
    ).run(now, req.params.id);

    if (info.changes === 0) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    res.json({ success: true, message: 'Product deactivated' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
