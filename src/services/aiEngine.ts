import { Product, Order, DashboardMetrics } from '../types';

export * from './forecasting';
export * from './abcXyzAnalyzer';
export * from './smartReorder';
export * from './marketBasket';
export * from './anomalyDetector';
export * from './nlpAssistant';

export function computeDashboardMetrics(
  products: Product[],
  orders: Order[],
  profileHoldingCostRate: number = 0.20
): DashboardMetrics {
  const totalProductsCount = products.length;
  
  let totalCostValue = 0;
  let totalInventoryValue = 0;
  let lowStockItemsCount = 0;
  let outOfStockItemsCount = 0;
  let expiringItemsCount = 0;

  const now = new Date();
  const thirtyDaysAhead = new Date();
  thirtyDaysAhead.setDate(thirtyDaysAhead.getDate() + 30);

  products.forEach(p => {
    const qty = Math.max(0, p.stockQuantity);
    totalCostValue += qty * p.costPrice;
    totalInventoryValue += qty * p.sellingPrice;

    if (qty <= 0) {
      outOfStockItemsCount++;
    } else if (qty <= p.minStockLevel) {
      lowStockItemsCount++;
    }

    if (p.batches) {
      p.batches.forEach(b => {
        if (b.status !== 'depleted' && b.quantity > 0) {
          const exp = new Date(b.expiryDate);
          if (exp <= thirtyDaysAhead) {
            expiringItemsCount++;
          }
        }
      });
    }
  });

  const potentialProfit = Math.max(0, totalInventoryValue - totalCostValue);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayOrders = orders.filter(o => o.status === 'completed' && o.createdAt.startsWith(todayStr));
  
  const todaySalesRevenue = todayOrders.reduce((acc, o) => acc + o.totalAmount, 0);
  const todaySalesOrdersCount = todayOrders.length;
  
  let todayCost = 0;
  todayOrders.forEach(o => {
    o.items?.forEach(i => {
      todayCost += (i.costPrice || 0) * i.quantity;
    });
  });

  const todayGrossProfit = Math.max(0, todaySalesRevenue - todayCost);
  const averageOrderValue = todaySalesOrdersCount > 0 ? todaySalesRevenue / todaySalesOrdersCount : 0;

  const completedOrders = orders.filter(o => o.status === 'completed');
  let totalCogs = 0;
  completedOrders.forEach(o => {
    o.items?.forEach(i => {
      totalCogs += (i.costPrice || 0) * i.quantity;
    });
  });

  const inventoryTurnoverRate = totalCostValue > 0 ? Math.round((totalCogs / totalCostValue) * 10) / 10 : 0;

  return {
    totalInventoryValue: Math.round(totalInventoryValue * 100) / 100,
    totalCostValue: Math.round(totalCostValue * 100) / 100,
    potentialProfit: Math.round(potentialProfit * 100) / 100,
    totalProductsCount,
    lowStockItemsCount,
    outOfStockItemsCount,
    expiringItemsCount,
    todaySalesRevenue: Math.round(todaySalesRevenue * 100) / 100,
    todaySalesOrdersCount,
    todayGrossProfit: Math.round(todayGrossProfit * 100) / 100,
    averageOrderValue: Math.round(averageOrderValue * 100) / 100,
    inventoryTurnoverRate,
    deadStockValue: 0
  };
}
