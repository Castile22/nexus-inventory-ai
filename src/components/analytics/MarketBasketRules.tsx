import React from 'react';
import { ShoppingBag, ArrowRight, Sparkles } from 'lucide-react';

interface Props {
  rules: any[];
}

export const MarketBasketRules: React.FC<Props> = ({ rules }) => {
  return (
    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-indigo-400">
            <ShoppingBag className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">Apriori Market Basket Association Rules</h3>
          </div>
          <p className="text-xs text-slate-400">Offline unsupervised machine learning discovering co-purchased product pairs</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rules.map((rule, idx) => (
          <div key={idx} className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold text-xs border border-indigo-500/30 truncate max-w-[130px]">
                {rule.itemA}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-xs border border-emerald-500/30 truncate max-w-[130px]">
                {rule.itemB}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/60 text-center font-mono">
              <div className="bg-slate-900/60 p-1.5 rounded-lg border border-slate-800">
                <p className="text-[10px] text-slate-400">Support</p>
                <p className="text-xs font-bold text-white">{rule.support}%</p>
              </div>
              <div className="bg-slate-900/60 p-1.5 rounded-lg border border-slate-800">
                <p className="text-[10px] text-slate-400">Confidence</p>
                <p className="text-xs font-bold text-indigo-400">{rule.confidence}%</p>
              </div>
              <div className="bg-slate-900/60 p-1.5 rounded-lg border border-slate-800">
                <p className="text-[10px] text-slate-400">Lift</p>
                <p className="text-xs font-bold text-emerald-400">{rule.lift}x</p>
              </div>
            </div>

            <div className="mt-2 text-[10px] text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-yellow-400 shrink-0" />
              <span>Recommendation: Cross-bundle or place on adjacent shelves.</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
