import { Product, Order, SmartReorderItem, Supplier, BusinessProfile } from '../types';

export function computeSmartReorderPlan(
  products: Product[],
  orders: Order[],
  suppliers: Supplier[],
  profile: BusinessProfile,
  daysWindow: number = 30,
  // productId -> quantity already covered by an OPEN purchase order
  // (draft/confirmed/ordered/shipped, i.e. not yet received).  Netting this
  // out is what makes a suggestion shrink the instant a PO is issued instead
  // of repeating the same number until the goods are physically received.
  onOrderQuantities: Record<string, number> = {}
): SmartReorderItem[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysWindow);

  const supplierMap = new Map(suppliers.map(s => [s.id, s]));

  const relevantOrders = orders.filter(o => o.status === 'completed' && new Date(o.createdAt) >= cutoff);
  const dailyTotals: Record<string, Record<string, number>> = {};
  products.forEach(p => { dailyTotals[p.id] = {}; });

  relevantOrders.forEach(o => {
    const dayKey = o.createdAt.split('T')[0];
    o.items?.forEach(item => {
      if (dailyTotals[item.productId]) {
        dailyTotals[item.productId][dayKey] = (dailyTotals[item.productId][dayKey] || 0) + item.quantity;
      }
    });
  });

  return products.map(product => {
    const supplier = product.supplierId ? supplierMap.get(product.supplierId) : undefined;
    const leadTime = supplier?.leadTimeDays || 7;

    const dailyCounts = Object.values(dailyTotals[product.id] || {});
    const fullDays = Math.max(1, daysWindow);
    const zeroes = fullDays - dailyCounts.length;
    const allDays = [...dailyCounts, ...Array(Math.max(0, zeroes)).fill(0)];

    const totalSold = allDays.reduce((a, b) => a + b, 0);
    const avgDailyDemand = totalSold / fullDays;

    const variance = allDays.reduce((a, b) => a + Math.pow(b - avgDailyDemand, 2), 0) / fullDays;
    const demandStdDev = Math.sqrt(variance);

    const zService = 1.65;
    const safetyStock = Math.ceil(zService * Math.sqrt(leadTime) * (demandStdDev || 0.5));
    const reorderPoint = Math.ceil((avgDailyDemand * leadTime) + safetyStock);

    const annualDemand = Math.max(10, avgDailyDemand * 365);
    const orderingCost = profile?.order_cost || 20;
    const unitCost = Math.max(1, product.costPrice);
    const holdingCost = unitCost * (profile?.holding_cost_rate || 0.20);
    const eoq = Math.max(1, Math.round(Math.sqrt((2 * annualDemand * orderingCost) / (holdingCost || 1))));

    // Physical on-hand stock is what the UI shows as "current_stock".  The
    // planning decisions below use `availableStock` = on-hand + already on
    // order, so issuing a PO immediately lowers the recommendation instead of
    // waiting for the goods to be received.
    const currentStock = product.stockQuantity;
    const onOrder = Math.max(0, Number(onOrderQuantities[product.id]) || 0);
    const availableStock = currentStock + onOrder;

    const daysLeft = avgDailyDemand > 0 ? Math.round(availableStock / avgDailyDemand) : (availableStock > 0 ? 999 : 0);

    let stockoutRisk: SmartReorderItem['stockoutRisk'] = 'Low';
    if (availableStock <= 0) {
      stockoutRisk = 'Critical';
    } else if (availableStock <= safetyStock || daysLeft <= leadTime) {
      stockoutRisk = 'Critical';
    } else if (availableStock <= reorderPoint || daysLeft <= leadTime * 1.5) {
      stockoutRisk = 'High';
    } else if (availableStock <= reorderPoint * 1.3) {
      stockoutRisk = 'Medium';
    }

    let recommendedOrderQuantity = 0;
    if (availableStock <= reorderPoint) {
      const deficit = (reorderPoint + eoq) - availableStock;
      recommendedOrderQuantity = Math.max(eoq, deficit);
    }

    return {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      currentStock,
      onOrderQuantity: onOrder,
      minStockLevel: product.minStockLevel,
      avgDailyDemand: Math.round(avgDailyDemand * 10) / 10,
      demandStdDev: Math.round(demandStdDev * 10) / 10,
      leadTimeDays: leadTime,
      safetyStock,
      reorderPoint,
      economicOrderQuantity: eoq,
      recommendedOrderQuantity,
      stockoutRisk,
      daysOfInventoryLeft: daysLeft,
      supplierId: product.supplierId,
      supplierName: supplier?.name || product.supplierName || 'Primary Vendor',
      estimatedCost: Math.round(recommendedOrderQuantity * product.costPrice * 100) / 100
    };
  }).sort((a, b) => {
    const riskOrder = { 'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3 };
    return riskOrder[a.stockoutRisk] - riskOrder[b.stockoutRisk];
  });
}
