from math import isfinite

from flask import Blueprint, jsonify, request
from werkzeug.exceptions import BadRequest

from database import get_db
from abcXyzAnalyzer import compute_abc_xyz_matrix
from smartReorder import compute_smart_reorder_plan
from marketBasket import compute_market_basket_rules
from forecasting import generate_demand_forecast
from nlpAssistant import process_nlp_query

analytics_bp = Blueprint('analytics', __name__)


def _request_payload():
    """Read a JSON object, rejecting malformed or non-object request bodies."""
    if not request.data:
        return {}
    if not request.is_json:
        raise ValueError("Request body must be a JSON object.")
    try:
        payload = request.get_json(silent=False)
    except BadRequest as exc:
        raise ValueError("Request body must contain valid JSON.") from exc
    if not isinstance(payload, dict):
        raise ValueError("Request body must be a JSON object.")
    return payload


def parse_int_param(data, key, default=None, min_val=None):
    """Parse an integer parameter; min_val is an exclusive lower bound."""
    if key not in data:
        return default

    raw_value = data[key]
    if isinstance(raw_value, bool) or raw_value is None:
        raise ValueError(f"'{key}' must be an integer.")
    if isinstance(raw_value, float) and not raw_value.is_integer():
        raise ValueError(f"'{key}' must be an integer.")
    if isinstance(raw_value, str) and not raw_value.strip():
        raise ValueError(f"'{key}' must be an integer.")

    try:
        value = int(raw_value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"'{key}' must be an integer.") from exc

    if min_val is not None and value <= min_val:
        raise ValueError(f"'{key}' must be greater than {min_val}.")
    return value


def parse_float_param(data, key, default=None, min_val=None, max_val=None):
    """Parse a finite float parameter with inclusive bounds."""
    if key not in data:
        return default

    raw_value = data[key]
    if isinstance(raw_value, bool) or raw_value is None:
        raise ValueError(f"'{key}' must be a number.")
    if isinstance(raw_value, str) and not raw_value.strip():
        raise ValueError(f"'{key}' must be a number.")

    try:
        value = float(raw_value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"'{key}' must be a number.") from exc

    if not isfinite(value):
        raise ValueError(f"'{key}' must be a finite number.")
    if min_val is not None and value < min_val:
        raise ValueError(f"'{key}' must be between {min_val} and {max_val}.")
    if max_val is not None and value > max_val:
        raise ValueError(f"'{key}' must be between {min_val} and {max_val}.")
    return value


def _bad_request(message):
    return jsonify({"error": "Bad Request", "message": message}), 400


def _load_orders_with_items(db, where_clause="", params=()):
    """Load order rows and attach their SQLite order_items as plain dictionaries."""
    orders = [dict(row) for row in db.execute(
        f"SELECT * FROM orders {where_clause}", params
    ).fetchall()]
    if not orders:
        return []

    order_ids = {order['id'] for order in orders}
    items = [dict(row) for row in db.execute(
        "SELECT * FROM order_items"
    ).fetchall()]
    items_by_order = {order_id: [] for order_id in order_ids}
    for item in items:
        if item.get('order_id') in items_by_order:
            items_by_order[item['order_id']].append(item)

    for order in orders:
        order['items'] = items_by_order.get(order['id'], [])
    return orders

# Endpoint for ABC/XYZ classification
@analytics_bp.route('/abc-xyz', methods=['POST'])
def classify_abc_xyz():
    data = request.get_json()
    db = get_db()
    products = [dict(row) for row in db.execute('SELECT * FROM products WHERE is_active = 1').fetchall()]
    orders = [dict(row) for row in db.execute('SELECT * FROM orders').fetchall()]
    abc_results = compute_abc_xyz_matrix(products, orders)
    return jsonify({'data': abc_results}), 200

# Endpoint for calculating Smart Reorder
@analytics_bp.route('/smart-reorder', methods=['POST'])
def calculate_smart_reorder():
    data = request.get_json()
    db = get_db()
    products = [dict(row) for row in db.execute('SELECT * FROM products WHERE is_active = 1').fetchall()]
    orders = [dict(row) for row in db.execute('SELECT * FROM orders WHERE status = "completed"').fetchall()]
    profile = dict(db.execute('SELECT * FROM business_profile').fetchone()) if db.execute('SELECT * FROM business_profile').fetchone() else {}
    reorder_plan = compute_smart_reorder_plan(products, orders, [], profile)
    return jsonify({'data': reorder_plan}), 200

# Endpoint for mining Market Basket Rules
@analytics_bp.route('/market-basket', methods=['POST'])
def mine_market_basket_rules():
    data = request.get_json()
    db = get_db()
    orders = [dict(row) for row in db.execute('SELECT * FROM orders WHERE status = "completed" LIMIT 300').fetchall()]
    order_items = [dict(row) for row in db.execute('SELECT order_id, product_name FROM order_items').fetchall()]
    
    # Build order dicts with items list
    order_map = {o['id']: {'status': o['status'], 'items': []} for o in orders}
    for item in order_items:
        if item['order_id'] in order_map:
            order_map[item['order_id']]['items'].append({'product_name': item['product_name']})
    
    orders_with_items = list(order_map.values())
    analysis = compute_market_basket_rules(orders_with_items, min_support=0.05, min_confidence=0.3)
    return jsonify({'data': analysis}), 200

# Endpoint for processing NLP Queries
@analytics_bp.route('/nlp-query', methods=['POST'])
def nlp_query():
    data = request.get_json()
    if not data or not 'query' in data:
        return jsonify({'message': 'Query parameter required'}), 400
    db = get_db()
    products = [dict(row) for row in db.execute('SELECT * FROM products WHERE is_active = 1').fetchall()]
    orders = [dict(row) for row in db.execute('SELECT * FROM orders').fetchall()]
    response = process_nlp_query(data['query'], {'products': products, 'orders': orders})
    return jsonify({'data': response}), 200

# Endpoint for Demand Forecasting
@analytics_bp.route('/forecast', methods=['POST'])
def forecast():
    data = request.get_json()
    db = get_db()
    # Query aggregated daily sales from order_items
    daily_sales = db.execute('''
        SELECT DATE(orders.created_at) as date, SUM(order_items.quantity) as quantity
        FROM order_items
        JOIN orders ON orders.id = order_items.order_id
        WHERE orders.status = 'completed'
        GROUP BY DATE(orders.created_at)
        ORDER BY date DESC
        LIMIT 90
    ''').fetchall()
    
    # Convert to list of quantity numbers (not dicts) - forecast_demand_holt_winters expects numbers
    sales_quantities = [int(row['quantity'] or 0) for row in daily_sales]
    
    forecast_data = forecast_demand_holt_winters(sales_quantities)
    return jsonify({'data': forecast_data}), 200