"""Offline NLP intent processor.
Ported from src/services/nlpAssistant.ts.
"""

import re


def process_offline_nlp_query(query_text, ctx):
    q = (query_text or '').lower().strip()
    products = ctx.get('products') or []
    orders = ctx.get('orders') or []
    reorder_plan = ctx.get('reorderPlan') or ctx.get('reorder_plan') or []
    anomalies = ctx.get('anomalies') or []
    c = ctx.get('currencySymbol') or ctx.get('currency_symbol') or '₱'

    def fmt_currency(v):
        try:
            v = float(v)
            return f"{int(v):,}" if v.is_integer() else f"{v:,.2f}"
        except Exception:
            return str(v)

process_nlp_query = process_offline_nlp_query
