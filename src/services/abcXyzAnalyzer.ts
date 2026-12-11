import { Product, Order, ABCXYZItem } from '../types';

export function computeABCXYZMatrix(
  products: Product[],
  orders: Order[],
  daysWindow: number = 60
): ABCXYZItem[] {
  const productStats: Record<string, { totalRevenue: number; qtySold: number }> = {};
  
  products.forEach(p => {
    productStats[p.id] = { totalRevenue: 0, qtySold: 0 };
  });

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysWindow);

  const relevantOrders = orders.filter(o => o.status === 'completed' && new Date(o.createdAt) >= cutoff);
  
  const dailyProductMap: Record<string, Record<string, number>> = {};
  products.forEach(p => { dailyProductMap[p.id] = {}; });

  relevantOrders.forEach(o => {
    const dayKey = o.createdAt.split('T')[0];
    o.items?.forEach(item => {
      if (productStats[item.productId]) {
        const rev = item.subtotal || (item.unitPrice * item.quantity);
        productStats[item.productId].totalRevenue += rev;
        productStats[item.productId].qtySold += item.quantity;
        
        if (!dailyProductMap[item.productId]) dailyProductMap[item.productId] = {};
        dailyProductMap[item.productId][dayKey] = (dailyProductMap[item.productId][dayKey] || 0) + item.quantity;
      }
    });
  });

  const totalCatalogRevenue = Object.values(productStats).reduce((acc, curr) => acc + curr.totalRevenue, 0) || 1;

  const rawItems = products.map(product => {
    const stats = productStats[product.id] || { totalRevenue: 0, qtySold: 0 };
    const rev = stats.totalRevenue;
    const dailyCounts = Object.values(dailyProductMap[product.id] || {});
    
    const fullDays = Math.max(1, daysWindow);
    const zeroesCount = fullDays - dailyCounts.length;
    const allDays = [...dailyCounts, ...Array(Math.max(0, zeroesCount)).fill(0)];

    const mean = allDays.reduce((a, b) => a + b, 0) / (allDays.length || 1);
    const variance = allDays.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (allDays.length || 1);
    const stdDev = Math.sqrt(variance);
    const cv = mean > 0 ? stdDev / mean : 2.0;

    return {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      categoryName: product.categoryName || 'General',
      annualRevenue: Math.round(rev * (365 / daysWindow)),
      revenueShare: rev / totalCatalogRevenue,
      stockQuantity: product.stockQuantity,
      demandVolatilityCV: Math.round(cv * 100) / 100
    };
  });

  rawItems.sort((a, b) => b.annualRevenue - a.annualRevenue);

  let cumulativeRevenue = 0;
  return rawItems.map(item => {
    cumulativeRevenue += item.revenueShare;
    const cumulativeShare = cumulativeRevenue;

    let abcClass: 'A' | 'B' | 'C' = 'C';
    if (cumulativeShare <= 0.80 || (item.revenueShare > 0.05 && cumulativeShare <= 0.85)) {
      abcClass = 'A';
    } else if (cumulativeShare <= 0.95) {
      abcClass = 'B';
    } else {
      abcClass = 'C';
    }

    let xyzClass: 'X' | 'Y' | 'Z' = 'Z';
    if (item.demandVolatilityCV < 0.6) {
      xyzClass = 'X';
    } else if (item.demandVolatilityCV < 1.1) {
      xyzClass = 'Y';
    } else {
      xyzClass = 'Z';
    }

    const matrixCategory = `${abcClass}${xyzClass}` as ABCXYZItem['matrixCategory'];

    const strategies: Record<string, string> = {
      'AX': 'Core High-Value & Stable Demand: Implement Just-In-Time (JIT) replenishment with minimal safety stock.',
      'AY': 'High-Value with Variable Demand: Maintain dynamic safety stock buffer and review weekly.',
      'AZ': 'High-Value & Erratic Demand: Made-to-order or lean buffer with strict management review to prevent cash lock.',
      'BX': 'Moderate Value & Steady Demand: Standard automated reorder points with batch purchasing.',
      'BY': 'Moderate Value & Fluctuating Demand: Monitor seasonality, use buffer stock.',
      'BZ': 'Moderate Value & Sporadic Demand: Keep minimum safety levels, order on trigger.',
      'CX': 'Low-Value & High-Volume Constant Demand: Bulk order to maximize supplier volume discounts.',
      'CY': 'Low-Value & Moderate Fluctuation: Automate periodic reorders, low management overhead.',
      'CZ': 'Low-Value & Irregular Demand: Candidate for phase-out, clearance, or zero-inventory on-demand sourcing.'
    };

    return {
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      categoryName: item.categoryName,
      annualRevenue: item.annualRevenue,
      revenueShare: Math.round(item.revenueShare * 1000) / 10,
      cumulativeShare: Math.round(cumulativeShare * 1000) / 10,
      abcClass,
      demandVolatilityCV: item.demandVolatilityCV,
      xyzClass,
      matrixCategory,
      stockQuantity: item.stockQuantity,
      strategyRecommendation: strategies[matrixCategory] || 'Optimize stock according to demand profile.'
    };
  });
}
