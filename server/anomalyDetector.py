"""
Inventory anomaly & expiry detector.
Ported from src/services/anomalyDetector.ts -> detectInventoryAnomalies.
"""
from datetime import datetime, timedelta


def detect_inventory_anomalies(products, orders, batches=None):
    """
    Detect spoilage/expiry risks, dead stock, and negative margin anomalies.

    Args:
        products: list of dicts with id, name, stock_quantity, cost_price,
                  selling_price, unit, batches (optional).
        orders: list of dicts with status, created_at, items (list of dicts
                with product_id).
        batches: list of dicts with id, product_id, batch_number, expiry_date,
                 quantity, status.

    Returns:
        list of anomaly alert dicts (capped at 20).
    """
    batches = batches or []
    alerts = []
    now = datetime.utcnow().replace(tzinfo=None)

    # 1. Spoilage & Expiry Countdown Detection
    all_batches = list(batches)
    for p in products:
        all_batches.extend(p.get('batches') or [])

    for b in all_batches:
        if b.get('status') == 'depleted' or (b.get('quantity') or 0) <= 0:
            continue

        try:
            exp_date = datetime.fromisoformat((b.get('expiry_date') or b.get('expiryDate', '')).replace('Z', '+00:00')).replace(tzinfo=None)
        except Exception:
            continue

        diff_days = (exp_date - now).days
        prod = next((p for p in products if p['id'] == b.get('product_id')), None)
        prod_name = (prod.get('name') if prod else None) or 'Perishable Item'
        batch_number = b.get('batch_number') or b.get('batchNumber', '')
        quantity = b.get('quantity', 0)

        if diff_days < 0:
            alerts.append({
                'id': f"exp-overdue-{b.get('id')}",
                'type': 'expiry_risk',
                'severity': 'critical',
                'title': f"Expired Batch: {prod_name}",
                'description': f"Batch #{batch_number} expired {abs(diff_days)}d ago with {quantity} units left.",
                'productId': b.get('product_id'),
                'productName': prod_name,
                'metricValue': f"{quantity} units",
                'suggestedAction': 'Immediate disposal & quarantine to prevent accidental sale.',
                'date': now.isoformat(),
            })
        elif diff_days <= 7:
            alerts.append({
                'id': f"exp-urgent-{b.get('id')}",
                'type': 'expiry_risk',
                'severity': 'critical',
                'title': f"Critical Expiry ({diff_days}d): {prod_name}",
                'description': f"Batch #{batch_number} has {quantity} units expiring on {b.get('expiry_date') or b.get('expiryDate')}.",
                'productId': b.get('product_id'),
                'productName': prod_name,
                'metricValue': f"{diff_days} days left",
                'suggestedAction': 'Apply clearance markdown (30-50% off) or bundle with popular items.',
                'date': now.isoformat(),
            })
        elif diff_days <= 30:
            alerts.append({
                'id': f"exp-warning-{b.get('id')}",
                'type': 'expiry_risk',
                'severity': 'warning',
                'title': f"Approaching Expiry: {prod_name}",
                'description': f"Batch #{batch_number} has {quantity} units expiring in {diff_days} days.",
                'productId': b.get('product_id'),
                'productName': prod_name,
                'metricValue': f"{diff_days} days",
                'suggestedAction': 'Prioritize FEFO dispatching and feature in promotions.',
                'date': now.isoformat(),
            })

    # 2. Dead Stock Detection (Stock > 5, 0 sales in past 45 days)
    cutoff45 = now - timedelta(days=45)

    def parse_date(s):
        try:
            dt = datetime.fromisoformat(s.replace('Z', '+00:00'))
            return dt.replace(tzinfo=None)
        except Exception:
            return datetime.min

    sold_ids = set()
    for o in orders:
        if o.get('status') == 'completed' and parse_date(o.get('created_at', '')) >= cutoff45:
            for i in (o.get('items') or []):
                sold_ids.add(i.get('product_id') or i.get('productId'))

    for p in products:
        stock = p.get('stock_quantity', p.get('stockQuantity', 0))
        if stock > 5 and p['id'] not in sold_ids:
            capital = round(stock * p.get('cost_price', 0))
            if capital > 50:
                alerts.append({
                    'id': f"dead-{p['id']}",
                    'type': 'dead_stock',
                    'severity': 'warning',
                    'title': f"Dead Stock: {p['name']}",
                    'description': f"No sales in 45 days. {stock} {p.get('unit', 'pcs')} (₱{capital} locked capital).",
                    'productId': p['id'],
                    'productName': p['name'],
                    'metricValue': f"₱{capital} Capital",
                    'suggestedAction': 'Run flash promotion or return to vendor if eligible.',
                    'date': now.isoformat(),
                })

    # 3. Margin Anomaly
    for p in products:
        selling = p.get('selling_price', 0)
        cost = p.get('cost_price', 0)
        if selling <= cost and cost > 0:
            alerts.append({
                'id': f"margin-{p['id']}",
                'type': 'negative_margin',
                'severity': 'critical',
                'title': f"Negative Margin: {p['name']}",
                'description': f"Price (₱{selling}) is <= Cost (₱{cost}).",
                'productId': p['id'],
                'productName': p['name'],
                'metricValue': f"-₱{round(cost - selling, 2)}",
                'suggestedAction': 'Review supplier invoice cost or update retail price.',
                'date': now.isoformat(),
            })

    return alerts[:20]
