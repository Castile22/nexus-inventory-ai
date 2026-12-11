"""
Smart reorder plan calculator.
Ported from src/services/smartReorder.ts -> computeSmartReorderPlan.
"""
import math
from datetime import datetime, timedelta


def compute_smart_reorder_plan(products, orders, suppliers, profile, days_window=30):
    """
    Compute safety stock, reorder point, EOQ and recommended order quantity.

    Args:
        products: list of dicts with id, name, sku, stock_quantity, min_stock_level,
                  cost_price, supplier_id, supplier_name (optional), unit (optional).
        orders: list of dicts with status, created_at, items (list of dicts with
                product_id, quantity).
        suppliers: list of dicts with id, lead_time_days, name.
        profile: dict with order_cost, holding_cost_rate.
        days_window: lookback window in days (default 30).

    Returns:
        list of reorder plan dicts sorted by stockout risk (Critical first).
    """
    cutoff = datetime.utcnow().replace(tzinfo=None) - timedelta(days=days_window)
    supplier_map = {s['id']: s for s in suppliers}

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

    daily_totals = {p['id']: {} for p in products}
    for o in relevant_orders:
        day_key = (o.get('created_at') or '').split('T')[0]
        for item in (o.get('items') or []):
            pid = item.get('product_id') or item.get('productId')
            if pid in daily_totals:
                daily_totals[pid][day_key] = daily_totals[pid].get(day_key, 0) + item.get('quantity', 0)

    risk_order = {'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3}
    plan = []

    for product in products:
        supplier_id = product.get('supplier_id') or product.get('supplierId')
        supplier = supplier_map.get(supplier_id) if supplier_id else None
        lead_time = (supplier.get('lead_time_days') if supplier else None) or 7

        daily_counts = list(daily_totals.get(product['id'], {}).values())
        full_days = max(1, days_window)
        zeroes = full_days - len(daily_counts)
        all_days = daily_counts + [0] * max(0, zeroes)

        total_sold = sum(all_days)
        avg_daily_demand = total_sold / full_days

        variance = sum((b - avg_daily_demand) ** 2 for b in all_days) / full_days
        demand_std_dev = math.sqrt(variance)

        z_service = 1.65
        safety_stock = math.ceil(z_service * math.sqrt(lead_time) * (demand_std_dev or 0.5))
        reorder_point = math.ceil((avg_daily_demand * lead_time) + safety_stock)

        annual_demand = max(10, avg_daily_demand * 365)
        ordering_cost = (profile.get('order_cost') if profile else None) or 20
        unit_cost = max(1, product.get('cost_price', 0))
        holding_cost = unit_cost * ((profile.get('holding_cost_rate') if profile else None) or 0.20)
        eoq = max(1, round(math.sqrt((2 * annual_demand * ordering_cost) / (holding_cost or 1))))

        current_stock = product.get('stock_quantity', product.get('stockQuantity', 0))
        days_left = round(current_stock / avg_daily_demand) if avg_daily_demand > 0 else (999 if current_stock > 0 else 0)

        stockout_risk = 'Low'
        if current_stock <= 0:
            stockout_risk = 'Critical'
        elif current_stock <= safety_stock or days_left <= lead_time:
            stockout_risk = 'Critical'
        elif current_stock <= reorder_point or days_left <= lead_time * 1.5:
            stockout_risk = 'High'
        elif current_stock <= reorder_point * 1.3:
            stockout_risk = 'Medium'

        recommended_order_quantity = 0
        if current_stock <= reorder_point:
            deficit = (reorder_point + eoq) - current_stock
            recommended_order_quantity = max(eoq, deficit)

        plan.append({
            'productId': product['id'],
            'productName': product['name'],
            'sku': product['sku'],
            'currentStock': current_stock,
            'minStockLevel': product.get('min_stock_level', product.get('minStockLevel', 0)),
            'avgDailyDemand': round(avg_daily_demand * 10) / 10,
            'demandStdDev': round(demand_std_dev * 10) / 10,
            'leadTimeDays': lead_time,
            'safetyStock': safety_stock,
            'reorderPoint': reorder_point,
            'economicOrderQuantity': eoq,
            'recommendedOrderQuantity': recommended_order_quantity,
            'stockoutRisk': stockout_risk,
            'daysOfInventoryLeft': days_left,
            'supplierId': supplier_id,
            'supplierName': (supplier.get('name') if supplier else None) or product.get('supplier_name') or product.get('supplierName') or 'Primary Vendor',
            'estimatedCost': round(recommended_order_quantity * product.get('cost_price', 0) * 100) / 100,
        })

    plan.sort(key=lambda x: risk_order.get(x['stockoutRisk'], 3))
    return plan
