import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { DemandForecastChart } from './DemandForecastChart';
import { AbcXyzMatrix } from './AbcXyzMatrix';
import { MarketBasketRules } from './MarketBasketRules';
import { Sparkles, BrainCircuit, RefreshCw } from 'lucide-react';

export const AnalyticsView: React.FC = () => {
  const { refreshCounter, showToast } = useApp();
  const [products, setProducts] = useState<any[]>([]);
  const [abcMatrix, setAbcMatrix] = useState<any[]>([]);
  const [basketRules, setBasketRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const [prods, matrix, rules] = await Promise.all([
          api.getProducts(),
          api.getAbcXyzMatrix(),
          api.getMarketBasketRules()
        ]);
        setProducts(prods);
        setAbcMatrix(matrix);
        setBasketRules(rules);
      } catch (err) {
        console.error('Analytics load error:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [refreshCounter]);

  return (
    <div className="space-y-6 pb-12">
      {/* Analytics Header */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 border border-indigo-500/20 p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs uppercase tracking-wider mb-1">
            <BrainCircuit className="w-4 h-4 text-indigo-400" />
            <span>Mathematical Intelligence Suite</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">Predictive Analytics & Inventory Optimization</h1>
          <p className="text-xs text-slate-400 mt-0.5">Statistical forecasting, Pareto revenue segmentation, and co-purchase rule mining running 100% locally in SQLite.</p>
        </div>
      </div>

      {/* Demand Forecasting Chart */}
      <DemandForecastChart products={products} />

      {/* ABC-XYZ Classification */}
      <AbcXyzMatrix matrix={abcMatrix} />

      {/* Market Basket Association Rules */}
      <MarketBasketRules rules={basketRules} />
    </div>
  );
};
