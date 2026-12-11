export interface ForecastDataPoint {
  date: string;
  actualSales?: number;
  forecastedSales: number;
  confidenceLower: number;
  confidenceUpper: number;
  isProjected: boolean;
}

export interface ABCXYZItem {
  productId: string;
  productName: string;
  sku: string;
  categoryName: string;
  annualRevenue: number;
  revenueShare: number;
  cumulativeShare: number;
  abcClass: 'A' | 'B' | 'C';
  demandVolatilityCV: number;
  xyzClass: 'X' | 'Y' | 'Z';
  matrixCategory: 'AX' | 'AY' | 'AZ' | 'BX' | 'BY' | 'BZ' | 'CX' | 'CY' | 'CZ';
  stockQuantity: number;
  strategyRecommendation: string;
}

export interface SmartReorderItem {
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  /** Quantity already covered by an open (not-yet-received) purchase order. */
  onOrderQuantity: number;
  minStockLevel: number;
  avgDailyDemand: number;
  demandStdDev: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  economicOrderQuantity: number;
  recommendedOrderQuantity: number;
  stockoutRisk: 'Critical' | 'High' | 'Medium' | 'Low';
  daysOfInventoryLeft: number;
  supplierId?: string;
  supplierName?: string;
  estimatedCost: number;
}

/**
 * Offline market benchmark for a single product.
 *
 * These are pre-seeded reference figures, NOT live scraped quotes - the whole
 * system runs with zero internet by design.  `source` and `capturedAt` travel
 * with every row so the UI can label the number as a dated benchmark instead
 * of implying it is a live market price.
 */
export interface MarketPrice {
  productId: string;
  productName: string;
  sku: string;
  categoryName?: string;
  /** Lowest observed comparable price in the market. */
  marketLow: number;
  /** Highest observed comparable price in the market. */
  marketHigh: number;
  /** Reference midpoint used to judge whether the store is over/under priced. */
  marketAvg: number;
  /** Store's own current selling price, for comparison. */
  sellingPrice: number;
  costPrice: number;
  /**
   * Percentage difference of sellingPrice vs marketAvg.
   * Positive = store is above market, negative = below.
   */
  priceDeltaPct: number;
  source?: string;
  /** ISO timestamp of when the benchmark was captured. */
  capturedAt: string;
}

export interface MarketBasketRule {
  antecedents: string[];
  consequents: string[];
  support: number;
  confidence: number;
  lift: number;
  recommendationText: string;
}

export interface AnomalyAlert {
  id: string;
  type: 'sales_spike' | 'sales_drop' | 'expiry_risk' | 'dead_stock' | 'negative_margin' | 'shrinkage_discrepancy';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  description: string;
  productId?: string;
  productName?: string;
  metricValue?: string | number;
  suggestedAction: string;
  date: string;
}

export interface DashboardMetrics {
  totalInventoryValue: number;
  totalCostValue: number;
  potentialProfit: number;
  totalProductsCount: number;
  lowStockItemsCount: number;
  outOfStockItemsCount: number;
  expiringItemsCount: number;
  todaySalesRevenue: number;
  todaySalesOrdersCount: number;
  todayGrossProfit: number;
  averageOrderValue: number;
  inventoryTurnoverRate: number;
  deadStockValue: number;
}
