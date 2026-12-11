import React, { useMemo } from 'react';
import { Sparkles, Plus, TrendingUp, Link2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  products: any[];
  /** Rows from GET /api/analytics/market-basket: { itemA, itemB, lift, confidence, ... } */
  rules: any[];
  cart: { productId: string; productName: string }[];
  onAdd: (product: any) => void;
}

interface Suggestion {
  product: any;
  reason: string;
  detail?: string;
  ai: boolean;
}

/**
 * Cross-sell strip.
 *
 * Primary source is the market-basket association rules the analytics engine
 * already computes from sales history - no new model, no network call, and the
 * rule text matches what the admin sees in the AI Analytics Hub.
 *
 * Rules need order history, and a freshly emptied catalogue has none, so when
 * no rule fires we fall back to same-category items and label the card
 * "Related item" rather than pretending it is AI.  A cashier should never see a
 * dead panel just because the store is new.
 */
export const CrossSellStrip: React.FC<Props> = ({ products, rules, cart, onAdd }) => {
  const { formatCurrency } = useApp();

  const suggestions = useMemo<Suggestion[]>(() => {
    if (cart.length === 0) return [];

    const inCart = new Set(cart.map(c => c.productId));
    const byName = new Map(products.map(p => [String(p.name).toLowerCase(), p]));
    const byId = new Map(products.map(p => [p.id, p]));

    // ---- 1. Market-basket rules -------------------------------------------
    const ruleHits: (Suggestion & { score: number })[] = [];
    const seen = new Set<string>();

    for (const rule of rules) {
      const list = cart.map(c => c.productName.toLowerCase());
      if (!list.includes(String(rule.itemA || '').toLowerCase())) continue;

      const target = byName.get(String(rule.itemB || '').toLowerCase());
      if (!target || inCart.has(target.id) || seen.has(target.id)) continue;

      seen.add(target.id);
      ruleHits.push({
        product: target,
        reason: 'Madalas sabay bilhin',
        detail:
          typeof rule.lift === 'number'
            ? `${rule.lift.toFixed(1)}× lift${typeof rule.confidence === 'number' ? ` · ${rule.confidence}% confidence` : ''}`
            : undefined,
        ai: true,
        score: Number(rule.lift) || 0
      });
    }

    ruleHits.sort((a, b) => b.score - a.score);
    if (ruleHits.length > 0) return ruleHits.slice(0, 4);

    // ---- 2. Category fallback (clearly not labelled as AI) ----------------
    const cartIds = new Set(cart.map(c => c.productId));
    const anchor = cart
      .map(c => byId.get(c.productId))
      .filter(Boolean)
      .find((p: any) => p.category_id);
    if (!anchor) return [];

    const sameCat = products
      .filter(
        p =>
          p.category_id === (anchor as any).category_id &&
          !cartIds.has(p.id) &&
          Number(p.stock_quantity) > 0
      )
      .slice(0, 3);

    return sameCat.map(p => ({
      product: p,
      reason: 'Related item',
      detail: 'Kaparehong category',
      ai: false
    }));
  }, [products, rules, cart]);

  if (suggestions.length === 0) return null;

  const anyAi = suggestions.some(s => s.ai);

  return (
    <div className="shrink-0 border-t border-slate-800 bg-slate-900/70 px-4 py-3">
      <div className="flex items-center gap-2 mb-2">
        {anyAi ? (
          <Sparkles className="w-4 h-4 text-amber-400" />
        ) : (
          <Link2 className="w-4 h-4 text-slate-400" />
        )}
        <h3 className="text-xs font-bold text-white">
          {anyAi ? 'Cross-sell suggestion' : 'You might also need'}
        </h3>
        {anyAi && (
          <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
            Market basket
          </span>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {suggestions.map(s => (
          <button
            key={s.product.id}
            onClick={() => onAdd(s.product)}
            className="group flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 hover:border-indigo-500 hover:bg-slate-800 transition-colors shrink-0 min-w-[190px] text-left"
            title={`Add ${s.product.name}`}
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:border-indigo-500 transition-colors">
              <Plus className="w-4 h-4 text-indigo-400 group-hover:text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{s.product.name}</p>
              <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                {s.detail && <TrendingUp className="w-2.5 h-2.5 text-emerald-400 shrink-0" />}
                <span className="truncate">{s.detail || s.reason}</span>
              </p>
            </div>
            <span className="ml-auto text-[11px] font-mono font-bold text-emerald-400 shrink-0">
              {formatCurrency(Number(s.product.selling_price) || 0)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
