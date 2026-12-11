"""
Market basket association rule miner (Apriori-style pair mining).
Ported from src/services/marketBasket.ts -> computeMarketBasketRules.
"""


def compute_market_basket_rules(orders, min_support=0.02, min_confidence=0.25):
    """
    Mine co-purchase association rules from completed orders.

    Args:
        orders: list of dicts with status, items (list of dicts with product_name).
        min_support: minimum pair support threshold (default 0.02).
        min_confidence: minimum rule confidence threshold (default 0.25).

    Returns:
        list of rule dicts (antecedents, consequents, support, confidence, lift,
        recommendationText), sorted by lift desc, capped at 15.
    """
    completed_orders = [
        o for o in orders
        if o.get('status') == 'completed' and (o.get('items') or []) and len(o.get('items') or []) > 1
    ]
    total_baskets = len(completed_orders)

    if total_baskets < 3:
        return []

    item_counts = {}
    pair_counts = {}

    for order in completed_orders:
        unique_items = list({(i.get('product_name') or '').strip() for i in order.get('items') or []})

        for item in unique_items:
            item_counts[item] = item_counts.get(item, 0) + 1

        for i in range(len(unique_items)):
            for j in range(i + 1, len(unique_items)):
                item_a = unique_items[i]
                item_b = unique_items[j]
                key = f"{item_a}::{item_b}" if item_a < item_b else f"{item_b}::{item_a}"
                if key not in pair_counts:
                    a, b = (item_a, item_b) if item_a < item_b else (item_b, item_a)
                    pair_counts[key] = {'count': 0, 'itemA': a, 'itemB': b}
                pair_counts[key]['count'] += 1

    rules = []

    for pair in pair_counts.values():
        pair_support = pair['count'] / total_baskets
        if pair_support < min_support:
            continue

        count_a = item_counts.get(pair['itemA'], 1)
        count_b = item_counts.get(pair['itemB'], 1)

        # Rule 1: A -> B
        confidence_a_to_b = pair['count'] / count_a
        support_b = count_b / total_baskets
        lift_a_to_b = confidence_a_to_b / (support_b or 0.001)

        if confidence_a_to_b >= min_confidence and lift_a_to_b > 1.1:
            rules.append({
                'antecedents': [pair['itemA']],
                'consequents': [pair['itemB']],
                'support': round(pair_support * 1000) / 1000,
                'confidence': round(confidence_a_to_b * 100) / 100,
                'lift': round(lift_a_to_b * 100) / 100,
                'recommendationText': f'Customers buying "{pair["itemA"]}" have a {round(confidence_a_to_b * 100)}% chance of purchasing "{pair["itemB"]}". Consider cross-merchandising or bundle discounts.',
            })

        # Rule 2: B -> A
        confidence_b_to_a = pair['count'] / count_b
        support_a = count_a / total_baskets
        lift_b_to_a = confidence_b_to_a / (support_a or 0.001)

        if confidence_b_to_a >= min_confidence and lift_b_to_a > 1.1:
            rules.append({
                'antecedents': [pair['itemB']],
                'consequents': [pair['itemA']],
                'support': round(pair_support * 1000) / 1000,
                'confidence': round(confidence_b_to_a * 100) / 100,
                'lift': round(lift_b_to_a * 100) / 100,
                'recommendationText': f'Customers buying "{pair["itemB"]}" have a {round(confidence_b_to_a * 100)}% chance of purchasing "{pair["itemA"]}". Place near checkout or suggest combo deal.',
            })

    rules.sort(key=lambda r: r['lift'], reverse=True)
    return rules[:15]
