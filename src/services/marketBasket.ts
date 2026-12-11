import { Order, MarketBasketRule } from '../types';

export function computeMarketBasketRules(
  orders: Order[],
  minSupport: number = 0.02,
  minConfidence: number = 0.25
): MarketBasketRule[] {
  const completedOrders = orders.filter(o => o.status === 'completed' && o.items && o.items.length > 1);
  const totalBaskets = completedOrders.length;

  if (totalBaskets < 3) {
    return [];
  }

  // Count individual item frequency
  const itemCounts: Record<string, number> = {};
  // Count pair frequency
  const pairCounts: Record<string, { count: number; itemA: string; itemB: string }> = {};

  completedOrders.forEach(order => {
    // Unique item names in this order basket
    const uniqueItems = Array.from(new Set(order.items.map(i => i.productName.trim())));

    // Single item counts
    uniqueItems.forEach(item => {
      itemCounts[item] = (itemCounts[item] || 0) + 1;
    });

    // Pair counts
    for (let i = 0; i < uniqueItems.length; i++) {
      for (let j = i + 1; j < uniqueItems.length; j++) {
        const itemA = uniqueItems[i];
        const itemB = uniqueItems[j];
        
        // Key alphabetically to group bidirectional co-occurrence
        const key = itemA < itemB ? `${itemA}::${itemB}` : `${itemB}::${itemA}`;
        if (!pairCounts[key]) {
          pairCounts[key] = {
            count: 0,
            itemA: itemA < itemB ? itemA : itemB,
            itemB: itemA < itemB ? itemB : itemA
          };
        }
        pairCounts[key].count += 1;
      }
    }
  });

  const rules: MarketBasketRule[] = [];

  Object.values(pairCounts).forEach(pair => {
    const pairSupport = pair.count / totalBaskets;
    if (pairSupport < minSupport) return;

    // Rule 1: A -> B
    const supportA = (itemCounts[pair.itemA] || 1) / totalBaskets;
    const confidenceAtoB = pair.count / (itemCounts[pair.itemA] || 1);
    const supportB = (itemCounts[pair.itemB] || 1) / totalBaskets;
    const liftAtoB = confidenceAtoB / (supportB || 0.001);

    if (confidenceAtoB >= minConfidence && liftAtoB > 1.1) {
      rules.push({
        antecedents: [pair.itemA],
        consequents: [pair.itemB],
        support: Math.round(pairSupport * 1000) / 1000,
        confidence: Math.round(confidenceAtoB * 100) / 100,
        lift: Math.round(liftAtoB * 100) / 100,
        recommendationText: `Customers buying "${pair.itemA}" have a ${Math.round(confidenceAtoB * 100)}% chance of purchasing "${pair.itemB}". Consider cross-merchandising or bundle discounts.`
      });
    }

    // Rule 2: B -> A
    const confidenceBtoA = pair.count / (itemCounts[pair.itemB] || 1);
    const liftBtoA = confidenceBtoA / (supportA || 0.001);

    if (confidenceBtoA >= minConfidence && liftBtoA > 1.1) {
      rules.push({
        antecedents: [pair.itemB],
        consequents: [pair.itemA],
        support: Math.round(pairSupport * 1000) / 1000,
        confidence: Math.round(confidenceBtoA * 100) / 100,
        lift: Math.round(liftBtoA * 100) / 100,
        recommendationText: `Customers buying "${pair.itemB}" have a ${Math.round(confidenceBtoA * 100)}% chance of purchasing "${pair.itemA}". Place near checkout or suggest combo deals.`
      });
    }
  });

  return rules.sort((a, b) => b.lift - a.lift).slice(0, 15);
}
