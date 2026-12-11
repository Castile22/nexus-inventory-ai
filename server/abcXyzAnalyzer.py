"""
ABC/XYZ inventory classification analyzer.
Ported from src/services/abcXyzAnalyzer.ts -> computeABCXYZMatrix.
"""
import math
from datetime import datetime, timedelta


def compute_abc_xyz_matrix(products, orders, days_window=60):
    """
    Classify products into ABC (revenue Pareto) and XYZ (demand volatility) classes.

    Args:
        products: list of dicts with keys id, name, sku, stock_quantity,
                 cost_price, selling_price, category_name (optional).
        orders: list of dicts with keys status, created_at, items
                (items: list of dicts with product_id, subtotal, unit_price, quantity).
        days_window: lookback window in days (default 60).

    Returns:
        list of classification dicts (sorted by annual_revenue desc).
    """
    product_stats = {p['id']: {'total_revenue': 0.0, 'qty_sold': 0.0} for p in products}

    cutoff = datetime.utcnow().replace(tzinfo=None) - timedelta(days=days_window)

    def parse_date(s):
        try:
            dt = datetime.fromisoformat(s.replace('Z', '+00:00'))
            return dt.replace(tzinfo=None)
        except Exception:
            return datetime.min

    relevant_orders = [
        o for o in orders
        if o.get('status') == 'completed' and parse_date(o.get('created_at', '')) >= cutoff
    ]

    daily_product_map = {p['id']: {} for p in products}

    for o in relevant_orders:
        day_key = (o.get('created_at') or '').split('T')[0]
        for item in (o.get('items') or []):
            pid = item.get('product_id') or item.get('productId')
            if pid in product_stats:
                rev = item.get('subtotal') or (item.get('unit_price', 0) * item.get('quantity', 0))
                product_stats[pid]['total_revenue'] += rev
                product_stats[pid]['qty_sold'] += item.get('quantity', 0)
                daily_product_map.setdefault(pid, {})
                daily_product_map[pid][day_key] = daily_product_map[pid].get(day_key, 0) + item.get('quantity', 0)

    total_catalog_revenue = sum(s['total_revenue'] for s in product_stats.values()) or 1.0

    raw_items = []
    for product in products:
        stats = product_stats.get(product['id'], {'total_revenue': 0.0, 'qty_sold': 0.0})
        rev = stats['total_revenue']
        daily_counts = list(daily_product_map.get(product['id'], {}).values())

        full_days = max(1, days_window)
        zeroes_count = full_days - len(daily_counts)
        all_days = daily_counts + [0] * max(0, zeroes_count)

        mean = sum(all_days) / (len(all_days) or 1)
        variance = sum((b - mean) ** 2 for b in all_days) / (len(all_days) or 1)
        std_dev = math.sqrt(variance)
        cv = std_dev / mean if mean > 0 else 2.0

        raw_items.append({
            'productId': product['id'],
            'productName': product['name'],
            'sku': product['sku'],
            'categoryName': product.get('category_name') or product.get('categoryName') or 'General',
            'annualRevenue': round(rev * (365 / days_window)),
            'revenueShare': rev / total_catalog_revenue,
            'stockQuantity': product.get('stock_quantity', product.get('stockQuantity', 0)),
            'demandVolatilityCV': round(cv * 100) / 100,
        })

    raw_items.sort(key=lambda x: x['annualRevenue'], reverse=True)

    strategies = {
        'AX': 'Core High-Value & Stable Demand: Implement Just-In-Time (JIT) replenishment with minimal safety stock.',
        'AY': 'High-Value with Variable Demand: Maintain dynamic safety stock buffer and review weekly.',
        'AZ': 'High-Value & Erratic Demand: Made-to-order or lean buffer with strict management review to prevent cash lock.',
        'BX': 'Moderate Value & Steady Demand: Standard automated reorder points with batch purchasing.',
        'BY': 'Moderate Value & Fluctuating Demand: Monitor seasonality, use buffer stock.',
        'BZ': 'Moderate Value & Sporadic Demand: Keep minimum safety levels, order on trigger.',
        'CX': 'Low-Value & High-Volume Constant Demand: Bulk order to maximize supplier volume discounts.',
        'CY': 'Low-Value & Moderate Fluctuation: Automate periodic reorders, low management overhead.',
        'CZ': 'Low-Value & Irregular Demand: Candidate for phase-out, clearance, or zero-inventory on-demand sourcing.',
    }

    cumulative_revenue = 0.0
    result = []
    for item in raw_items:
        cumulative_revenue += item['revenueShare']
        cumulative_share = cumulative_revenue

        if cumulative_share <= 0.80 or (item['revenueShare'] > 0.05 and cumulative_share <= 0.85):
            abc_class = 'A'
        elif cumulative_share <= 0.95:
            abc_class = 'B'
        else:
            abc_class = 'C'

        if item['demandVolatilityCV'] < 0.6:
            xyz_class = 'X'
        elif item['demandVolatilityCV'] < 1.1:
            xyz_class = 'Y'
        else:
            xyz_class = 'Z'

        matrix_category = f"{abc_class}{xyz_class}"

        result.append({
            'productId': item['productId'],
            'productName': item['productName'],
            'sku': item['sku'],
            'categoryName': item['categoryName'],
            'annualRevenue': item['annualRevenue'],
            'revenueShare': round(item['revenueShare'] * 1000) / 10,
            'cumulativeShare': round(cumulative_share * 1000) / 10,
            'abcClass': abc_class,
            'demandVolatilityCV': item['demandVolatilityCV'],
            'xyzClass': xyz_class,
            'matrixCategory': matrix_category,
            'stockQuantity': item['stockQuantity'],
            'strategyRecommendation': strategies.get(matrix_category, 'Optimize stock according to demand profile.'),
        })

    return result
