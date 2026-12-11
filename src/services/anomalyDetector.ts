import { Product, Order, BatchItem, AnomalyAlert } from '../types';

export function detectInventoryAnomalies(
  products: Product[],
  orders: Order[],
  batches: BatchItem[] = [],
  currencySymbol: string = '₱'
): AnomalyAlert[] {
  const alerts: AnomalyAlert[] = [];
  const now = new Date();

  // 1. Spoilage & Expiry Countdown Detection
  const allBatches = [...batches, ...products.flatMap(p => p.batches || [])];
  allBatches.forEach(b => {
    if (b.status === 'depleted' || b.quantity <= 0) return;
    
    const expDate = new Date(b.expiryDate);
    const diffDays = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const prod = products.find(p => p.id === b.productId);
    const prodName = prod?.name || 'Perishable Item';

    if (diffDays < 0) {
      alerts.push({
        id: `exp-overdue-${b.id}`,
        type: 'expiry_risk',
        severity: 'critical',
        title: `Expired Batch: ${prodName}`,
        description: `Batch #${b.batchNumber} expired ${Math.abs(diffDays)}d ago with ${b.quantity} units left.`,
        productId: b.productId,
        productName: prodName,
        metricValue: `${b.quantity} units`,
        suggestedAction: 'Immediate disposal & quarantine to prevent accidental sale.',
        date: new Date().toISOString()
      });
    } else if (diffDays <= 7) {
      alerts.push({
        id: `exp-urgent-${b.id}`,
        type: 'expiry_risk',
        severity: 'critical',
        title: `Critical Expiry (${diffDays}d): ${prodName}`,
        description: `Batch #${b.batchNumber} has ${b.quantity} units expiring on ${b.expiryDate}.`,
        productId: b.productId,
        productName: prodName,
        metricValue: `${diffDays} days left`,
        suggestedAction: 'Apply clearance markdown (30-50% off) or bundle with popular items.',
        date: new Date().toISOString()
      });
    } else if (diffDays <= 30) {
      alerts.push({
        id: `exp-warning-${b.id}`,
        type: 'expiry_risk',
        severity: 'warning',
        title: `Approaching Expiry: ${prodName}`,
        description: `Batch #${b.batchNumber} has ${b.quantity} units expiring in ${diffDays} days.`,
        productId: b.productId,
        productName: prodName,
        metricValue: `${diffDays} days`,
        suggestedAction: 'Prioritize FEFO dispatching and feature in promotions.',
        date: new Date().toISOString()
      });
    }
  });

  // 2. Dead Stock Detection (Stock > 5, 0 sales in past 45 days)
  const cutoff45 = new Date();
  cutoff45.setDate(cutoff45.getDate() - 45);

  const soldIds = new Set<string>();
  orders
    .filter(o => o.status === 'completed' && new Date(o.createdAt) >= cutoff45)
    .forEach(o => o.items?.forEach(i => soldIds.add(i.productId)));

  products.forEach(p => {
    if (p.stockQuantity > 5 && !soldIds.has(p.id)) {
      const capital = Math.round(p.stockQuantity * p.costPrice);
      if (capital > 50) {
        alerts.push({
          id: `dead-${p.id}`,
          type: 'dead_stock',
          severity: 'warning',
          title: `Dead Stock: ${p.name}`,
          description: `No sales in 45 days. ${p.stockQuantity} ${p.unit} (${currencySymbol}${capital} locked capital).`,
          productId: p.id,
          productName: p.name,
          metricValue: `${currencySymbol}${capital} Capital`,
          suggestedAction: 'Run flash promotion or return to vendor if eligible.',
          date: new Date().toISOString()
        });
      }
    }
  });

  // 3. Margin Anomaly
  products.forEach(p => {
    if (p.sellingPrice <= p.costPrice && p.costPrice > 0) {
      alerts.push({
        id: `margin-${p.id}`,
        type: 'negative_margin',
        severity: 'critical',
        title: `Negative Margin: ${p.name}`,
        description: `Price (${currencySymbol}${p.sellingPrice}) is <= Cost (${currencySymbol}${p.costPrice}).`,
        productId: p.id,
        productName: p.name,
        metricValue: `-${currencySymbol}${(p.costPrice - p.sellingPrice).toFixed(2)}`,
        suggestedAction: 'Review supplier invoice cost or update retail price.',
        date: new Date().toISOString()
      });
    }
  });

  return alerts.slice(0, 20);
}
