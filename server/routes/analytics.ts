import { Router, Request, Response } from 'express';
import { db } from '../database';
import { generateDemandForecast } from '../../src/services/forecasting';
import { computeABCXYZMatrix } from '../../src/services/abcXyzAnalyzer';
import { computeSmartReorderPlan } from '../../src/services/smartReorder';
import { computeMarketBasketRules } from '../../src/services/marketBasket';
import { detectInventoryAnomalies } from '../../src/services/anomalyDetector';
import { processOfflineNLQuery } from '../../src/services/nlpAssistant';
import type {
  Product,
  Order,
  OrderItem,
  Supplier,
  BatchItem,
  BusinessProfile,
  MarketPrice
} from '../../src/types';

export const analyticsRouter = Router();

/* ------------------------------------------------------------------ *
 * Row -> Domain mappers
 *
 * SQLite hands back snake_case rows, while the statistical engines in
 * src/services/* consume camelCase domain objects.  These mappers are the
 * translation layer; the routes below then adapt the engine output back to
 * the shape each React component expects.
 * ------------------------------------------------------------------ */

const toProduct = (r: any): Product => ({
  id: r.id,
  sku: r.sku,
  barcode: r.barcode || '',
  name: r.name,
  description: r.description || '',
  categoryId: r.category_id || '',
  categoryName: r.category_name,
  supplierId: r.supplier_id,
  supplierName: r.supplier_name,
  businessType: r.business_type,
  costPrice: Number(r.cost_price) || 0,
  sellingPrice: Number(r.selling_price) || 0,
  wholesalePrice: r.wholesale_price ?? undefined,
  stockQuantity: Number(r.stock_quantity) || 0,
  minStockLevel: Number(r.min_stock_level) || 0,
  maxStockLevel: r.max_stock_level ?? undefined,
  unit: r.unit || 'pcs',
  locationId: r.location_id || '',
  imageUrl: r.image_url ?? undefined,
  isActive: !!r.is_active,
  hasVariants: !!r.has_variants,
  hasBatches: !!r.has_batches,
  hasSerials: !!r.has_serials,
  hasBom: !!r.has_bom,
  createdAt: r.created_at,
  updatedAt: r.updated_at
});

const toOrderItem = (r: any): OrderItem => ({
  id: r.id,
  orderId: r.order_id,
  productId: r.product_id,
  variantId: r.variant_id ?? undefined,
  batchId: r.batch_id ?? undefined,
  serialNumber: r.serial_number ?? undefined,
  productName: r.product_name,
  sku: r.sku,
  unitPrice: Number(r.unit_price) || 0,
  costPrice: Number(r.cost_price) || 0,
  quantity: Number(r.quantity) || 0,
  subtotal: Number(r.subtotal) || 0,
  discount: Number(r.discount) || 0,
  tax: Number(r.tax) || 0
});

const toOrder = (r: any, items: OrderItem[]): Order => ({
  id: r.id,
  invoiceNumber: r.invoice_number,
  customerId: r.customer_id ?? undefined,
  locationId: r.location_id || '',
  userName: r.user_name,
  items,
  totalAmount: Number(r.total_amount) || 0,
  taxAmount: Number(r.tax_amount) || 0,
  discountAmount: Number(r.discount_amount) || 0,
  netAmount: Number(r.net_amount) || 0,
  paymentMethod: r.payment_method,
  amountTendered: Number(r.amount_tendered) || 0,
  changeAmount: Number(r.change_amount) || 0,
  status: r.status,
  notes: r.notes ?? undefined,
  createdAt: r.created_at
});

const toSupplier = (r: any): Supplier => ({
  id: r.id,
  name: r.name,
  contactPerson: r.contact_person ?? undefined,
  email: r.email ?? undefined,
  phone: r.phone ?? undefined,
  address: r.address ?? undefined,
  leadTimeDays: Number(r.lead_time_days) || 7,
  paymentTerms: r.payment_terms ?? undefined,
  rating: Number(r.rating) || 5,
  notes: r.notes ?? undefined
});

const toBatch = (r: any): BatchItem => ({
  id: r.id,
  productId: r.product_id,
  batchNumber: r.batch_number,
  expiryDate: r.expiry_date,
  manufacturedDate: r.manufactured_date ?? undefined,
  costPrice: Number(r.cost_price) || 0,
  quantity: Number(r.quantity) || 0,
  initialQuantity: Number(r.initial_quantity) || 0,
  status: r.status
});

const toProfile = (r: any): BusinessProfile => ({
  id: r.id,
  name: r.name,
  type: r.type,
  currency: r.currency,
  currency_symbol: r.currency_symbol,
  tax_rate: Number(r.tax_rate) || 0,
  tax_inclusive: !!r.tax_inclusive,
  low_stock_threshold: Number(r.low_stock_threshold) || 0,
  address: r.address || '',
  phone: r.phone || '',
  email: r.email || '',
  receipt_header: r.receipt_header || '',
  receipt_footer: r.receipt_footer || '',
  theme: r.theme || 'dark',
  holding_cost_rate: r.holding_cost_rate ?? 0.2,
  order_cost: r.order_cost ?? 25
});

/* ------------------------------------------------------------------ *
 * Shared loaders
 * ------------------------------------------------------------------ */

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, s.name AS supplier_name, s.lead_time_days
  FROM products p
  LEFT JOIN categories c ON p.category_id = c.id
  LEFT JOIN suppliers s ON p.supplier_id = s.id
  WHERE p.is_active = 1
  ORDER BY p.name ASC
`;

const loadProducts = (): any[] => db.prepare(PRODUCT_SELECT).all() as any[];

const loadSuppliers = (): Supplier[] =>
  (db.prepare('SELECT * FROM suppliers ORDER BY name ASC').all() as any[]).map(toSupplier);

const loadProfile = (): BusinessProfile | undefined => {
  const row = db.prepare('SELECT * FROM business_profile LIMIT 1').get() as any;
  return row ? toProfile(row) : undefined;
};

/**
 * Loads orders joined with their line items.  The engines need a nested
 * `items[]` array, but SQLite is flat, so we group in memory.
 */
const loadOrdersWithItems = (limit = 800): Order[] => {
  const orderRows = db.prepare(
    'SELECT * FROM orders ORDER BY created_at DESC LIMIT ?'
  ).all(limit) as any[];
  if (orderRows.length === 0) return [];

  const ids = orderRows.map(o => o.id);
  const placeholders = ids.map(() => '?').join(',');
  const itemRows = db.prepare(
    `SELECT * FROM order_items WHERE order_id IN (${placeholders})`
  ).all(...ids) as any[];

  const byOrder: Record<string, any[]> = {};
  for (const it of itemRows) {
    (byOrder[it.order_id] = byOrder[it.order_id] || []).push(it);
  }

  return orderRows.map(o => toOrder(o, (byOrder[o.id] || []).map(toOrderItem)));
};

/**
 * Quantity per product that is already covered by an OPEN purchase order.
 * "Open" = any status that has not been received or cancelled yet
 * (draft / confirmed / ordered / shipped), i.e. stock that is on the way but
 * not physically on the shelf.  Only the still-outstanding remainder counts,
 * so a partially-received PO contributes just what is left to arrive.
 */
const loadOnOrderQuantities = (): Record<string, number> => {
  const rows = db.prepare(`
    SELECT poi.product_id AS product_id,
           SUM(poi.quantity_ordered - COALESCE(poi.quantity_received, 0)) AS on_order
    FROM purchase_order_items poi
    JOIN purchase_orders po ON poi.purchase_order_id = po.id
    WHERE po.status IN ('draft', 'confirmed', 'ordered', 'shipped')
    GROUP BY poi.product_id
  `).all() as any[];

  const map: Record<string, number> = {};
  for (const row of rows) {
    const qty = Number(row.on_order) || 0;
    if (qty > 0) map[row.product_id] = qty;
  }
  return map;
};

const loadActiveBatches = (): BatchItem[] => {
  const rows = db.prepare(`
    SELECT b.*, p.name AS product_name, p.sku AS product_sku
    FROM product_batches b
    JOIN products p ON b.product_id = p.id
    WHERE b.status = 'active' AND b.quantity > 0
    ORDER BY b.expiry_date ASC
  `).all() as any[];
  return rows.map(toBatch);
};

/**
 * Offline market benchmarks joined to their product.
 *
 * `priceDeltaPct` is derived here rather than stored, so a manual price edit
 * immediately re-figures the comparison instead of leaving a stale percentage.
 * Positive = the store is priced above the benchmark, negative = below.
 *
 * These rows are PRE-SEEDED REFERENCE DATA, not live scraped prices - the
 * `source` and `capturedAt` fields ride along so the UI can label the figure
 * as a dated benchmark rather than implying it is a live market quote.
 */
const loadMarketPrices = (): MarketPrice[] => {
  const rows = db.prepare(`
    SELECT mp.*, p.name AS product_name, p.sku AS sku, p.selling_price, p.cost_price,
           c.name AS category_name
    FROM market_prices mp
    JOIN products p ON mp.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.is_active = 1
    ORDER BY p.name ASC
  `).all() as any[];

  return rows.map(r => {
    const selling = Number(r.selling_price) || 0;
    const avg = Number(r.market_avg) || 0;
    return {
      productId: r.product_id,
      productName: r.product_name,
      sku: r.sku,
      categoryName: r.category_name ?? undefined,
      marketLow: Number(r.market_low) || 0,
      marketHigh: Number(r.market_high) || 0,
      marketAvg: avg,
      sellingPrice: selling,
      costPrice: Number(r.cost_price) || 0,
      priceDeltaPct: avg > 0 ? ((selling - avg) / avg) * 100 : 0,
      source: r.source ?? undefined,
      capturedAt: r.captured_at
    } as MarketPrice;
  });
};

/* ------------------------------------------------------------------ *
 * Dashboard Summary Metrics  (raw snake_case - matches DashboardCards)
 * ------------------------------------------------------------------ */

analyticsRouter.get('/dashboard', (req: Request, res: Response) => {
  try {
    const totalRevRow = db.prepare(
      "SELECT COALESCE(SUM(net_amount), 0) AS total_revenue, COUNT(*) AS total_orders FROM orders WHERE status = 'completed'"
    ).get() as any;
    const inventoryValRow = db.prepare(
      'SELECT COALESCE(SUM(cost_price * stock_quantity), 0) AS total_valuation, COUNT(*) AS total_skus FROM products WHERE is_active = 1'
    ).get() as any;
    const lowStockRow = db.prepare(
      'SELECT COUNT(*) AS low_stock_count FROM products WHERE is_active = 1 AND stock_quantity <= min_stock_level'
    ).get() as any;

    const expLimit = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    const expiringBatchesRow = db.prepare(
      "SELECT COUNT(*) AS expiring_count FROM product_batches WHERE expiry_date <= ? AND status = 'active' AND quantity > 0"
    ).get(expLimit) as any;

    const sevenDaysSales = db.prepare(`
      SELECT SUBSTR(created_at, 1, 10) AS date, SUM(net_amount) AS revenue, COUNT(*) AS orders
      FROM orders
      WHERE created_at >= date('now', '-7 days')
      GROUP BY SUBSTR(created_at, 1, 10)
      ORDER BY date ASC
    `).all();

    const topProducts = db.prepare(`
      SELECT p.name, p.sku, SUM(oi.quantity) AS total_units_sold, SUM(oi.subtotal) AS total_revenue
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      GROUP BY oi.product_id
      ORDER BY total_revenue DESC
      LIMIT 5
    `).all();

    res.json({
      success: true,
      data: {
        total_revenue: totalRevRow.total_revenue,
        total_orders: totalRevRow.total_orders,
        inventory_valuation: inventoryValRow.total_valuation,
        total_skus: inventoryValRow.total_skus,
        low_stock_count: lowStockRow.low_stock_count,
        expiring_batches_count: expiringBatchesRow.expiring_count,
        sales_trend: sevenDaysSales,
        top_products: topProducts
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Demand Forecasting
 *
 * DemandForecastChart expects:
 *   { historical: [{ date, units }],
 *     forecast:   [{ date, predicted, upper, lower }] }
 * ------------------------------------------------------------------ */

analyticsRouter.get('/forecast', (req: Request, res: Response) => {
  try {
    const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;

    const params: any[] = [];
    let sql = `
      SELECT oi.product_id, SUBSTR(o.created_at, 1, 10) AS date, SUM(oi.quantity) AS qty
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'completed'
    `;
    if (productId) {
      sql += ' AND oi.product_id = ?';
      params.push(productId);
    }
    sql += ' GROUP BY oi.product_id, SUBSTR(o.created_at, 1, 10) ORDER BY date ASC';

    const rows = db.prepare(sql).all(...params) as any[];

    // Collapse to one series: a single product, or the whole catalogue.
    const series = new Map<string, number>();
    for (const r of rows) {
      series.set(r.date, (series.get(r.date) || 0) + Number(r.qty || 0));
    }
    const historicalSales = [...series.entries()]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([date, quantity]) => ({ date, quantity }));

    const points = generateDemandForecast(historicalSales, {
      forecastDays: 14,
      seasonLength: 7
    });

    res.json({
      success: true,
      data: {
        // Fitted line spans history + projection so the chart stays continuous.
        forecast: points.map(p => ({
          date: p.date,
          predicted: p.forecastedSales,
          upper: p.confidenceUpper,
          lower: p.confidenceLower
        })),
        historical: points
          .filter(p => !p.isProjected)
          .map(p => ({ date: p.date, units: p.actualSales ?? 0 }))
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * ABC-XYZ Classification
 *
 * AbcXyzMatrix groups on `category` and renders `name` + `revenue`,
 * whereas the engine returns `matrixCategory` + `productName` +
 * `annualRevenue`.  We keep the engine fields and add the display aliases.
 * ------------------------------------------------------------------ */

analyticsRouter.get('/abc-xyz', (req: Request, res: Response) => {
  try {
    const products = loadProducts().map(toProduct);
    const orders = loadOrdersWithItems();

    const matrix = computeABCXYZMatrix(products, orders, 60);

    res.json({
      success: true,
      data: matrix.map(item => ({
        ...item,
        category: item.matrixCategory,
        name: item.productName,
        revenue: item.annualRevenue
      }))
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Smart Reorder Optimizer
 *
 * PurchasingView renders snake_case fields and also needs `unit` +
 * `cost_price`, which the engine does not emit - so we enrich from the
 * product row we already loaded.
 * ------------------------------------------------------------------ */

analyticsRouter.get('/smart-reorder', (req: Request, res: Response) => {
  try {
    const productRows = loadProducts();
    const orders = loadOrdersWithItems();
    const suppliers = loadSuppliers();
    const profile = loadProfile();
    const onOrder = loadOnOrderQuantities();

    const plan = computeSmartReorderPlan(productRows.map(toProduct), orders, suppliers, profile!, 30, onOrder);

    const byId = new Map(productRows.map(p => [p.id, p]));

    res.json({
      success: true,
      // Only surface items that actually warrant a purchase.  Once a PO has
      // been issued for a product, `recommendedOrderQuantity` drops to 0 and
      // the item disappears from the suggestions instead of lingering as a
      // "+0" card.  The NLP assistant reads the full, unfiltered plan straight
      // from computeSmartReorderPlan, so it is unaffected by this.
      data: plan.filter(item => item.recommendedOrderQuantity > 0).map(item => {
        const p = byId.get(item.productId);
        return {
          product_id: item.productId,
          product_name: item.productName,
          sku: item.sku,
          unit: p?.unit || 'pcs',
          cost_price: Number(p?.cost_price) || 0,
          current_stock: item.currentStock,
          on_order: item.onOrderQuantity,
          min_stock_level: item.minStockLevel,
          avg_daily_demand: item.avgDailyDemand,
          demand_std_dev: item.demandStdDev,
          lead_time_days: item.leadTimeDays,
          safety_stock: item.safetyStock,
          reorder_point: item.reorderPoint,
          economic_order_quantity: item.economicOrderQuantity,
          suggested_order_qty: item.recommendedOrderQuantity,
          stockout_risk: item.stockoutRisk,
          days_of_inventory_left: item.daysOfInventoryLeft,
          supplier_id: item.supplierId,
          supplier_name: item.supplierName,
          estimated_cost: item.estimatedCost
        };
      })
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Market Basket Association Rules
 *
 * MarketBasketRules renders `itemA`/`itemB` and prints support and
 * confidence with a literal "%", so both are scaled to percentages here.
 * ------------------------------------------------------------------ */

analyticsRouter.get('/market-basket', (req: Request, res: Response) => {
  try {
    const orders = loadOrdersWithItems();
    const rules = computeMarketBasketRules(orders, 0.02, 0.25);

    res.json({
      success: true,
      data: rules.map(r => ({
        itemA: r.antecedents[0],
        itemB: r.consequents[0],
        support: Math.round(r.support * 1000) / 10,
        confidence: Math.round(r.confidence * 1000) / 10,
        lift: r.lift,
        recommendation: r.recommendationText
      }))
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Anomaly & Expiry Center
 *
 * Signature is (products, orders, batches) - the previous version passed
 * batches second and a last-sale map third, which silently misclassified
 * every alert.
 * ------------------------------------------------------------------ */

analyticsRouter.get('/anomalies', (req: Request, res: Response) => {
  try {
    const products = loadProducts().map(toProduct);
    const orders = loadOrdersWithItems();
    const batches = loadActiveBatches();
    const profile = loadProfile();

    const anomalies = detectInventoryAnomalies(products, orders, batches, profile?.currency_symbol || '₱');
    res.json({ success: true, data: anomalies });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Offline Market Price Benchmarks
 *
 * Pre-seeded reference data - the system never reaches the network, so these
 * are dated benchmark figures rather than live scraped quotes.  `source` and
 * `captured_at` are returned so the UI can label them honestly.
 * ------------------------------------------------------------------ */

analyticsRouter.get('/market-prices', (req: Request, res: Response) => {
  try {
    const data = loadMarketPrices();
    res.json({
      success: true,
      data,
      meta: {
        // Surfaced so the UI can stamp the whole panel with one honest date.
        source: data[0]?.source ?? null,
        capturedAt: data[0]?.capturedAt ?? null,
        isLive: false
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * Offline Natural Language Query Assistant
 *
 * The engine derives its answer from the same analytics the dashboard
 * uses, so we compute those first and hand them over as context.
 * ------------------------------------------------------------------ */

analyticsRouter.post('/nlp-query', (req: Request, res: Response) => {
  try {
    const { query, history } = req.body;
    if (!query) {
      return res.status(400).json({ success: false, error: 'Query string is required' });
    }

    const productRows = loadProducts();
    const products = productRows.map(toProduct);
    const orders = loadOrdersWithItems();
    const suppliers = loadSuppliers();
    const profile = loadProfile();

    const reorderPlan = computeSmartReorderPlan(products, orders, suppliers, profile!, 30, loadOnOrderQuantities());
    const abcMatrix = computeABCXYZMatrix(products, orders, 60);
    const anomalies = detectInventoryAnomalies(products, orders, loadActiveBatches(), profile?.currency_symbol || '₱');

    // Only the recent turns matter for resolving "yung pangalawa?" style
    // follow-ups, so cap what we accept to keep the payload bounded.
    const safeHistory = Array.isArray(history) ? history.slice(-6) : [];

    const response = processOfflineNLQuery(query, {
      products,
      orders,
      suppliers,
      reorderPlan,
      abcMatrix,
      anomalies,
      currencySymbol: profile?.currency_symbol || '₱',
      marketPrices: loadMarketPrices(),
      history: safeHistory
    });

    res.json({ success: true, data: response });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});
