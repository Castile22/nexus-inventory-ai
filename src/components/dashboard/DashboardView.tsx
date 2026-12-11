import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { DashboardCards } from './DashboardCards';
import { DashboardCharts } from './DashboardCharts';
import { DashboardActionCenter } from './DashboardActionCenter';
import { Store, BrainCircuit, Sparkles } from 'lucide-react';

export const DashboardView: React.FC = () => {
  const { formatCurrency, setActiveTab, refreshCounter, setIsNlpDrawerOpen } = useApp();
  const [metrics, setMetrics] = useState<any>(null);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [expiring, setExpiring] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const [dash, prods, batches] = await Promise.all([
          api.getDashboardMetrics(),
          api.getProducts(),
          api.getBatches()
        ]);
        setMetrics(dash);
        setLowStock(prods.filter((p: any) => p.stock_quantity <= p.min_stock_level).slice(0, 4));
        const now = Date.now();
        setExpiring(batches.filter((b: any) => b.status === 'active' && b.quantity > 0 && Math.ceil((new Date(b.expiry_date).getTime() - now) / 86400000) <= 30).slice(0, 4));
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      }
    }
    load();
  }, [refreshCounter]);

  const chartData = metrics?.sales_trend?.map((item: any) => ({
    date: item.date.slice(5),
    revenue: Number(item.revenue || 0)
  })) || [{ date: '09-21', revenue: 450 }, { date: '09-22', revenue: 620 }, { date: '09-23', revenue: 890 }, { date: '09-24', revenue: 740 }, { date: '09-25', revenue: 980 }, { date: '09-26', revenue: 1150 }];

  return (
    <div className="space-y-6 pb-12">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-900/60 via-slate-900 to-slate-900 border border-indigo-500/20 p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 text-yellow-300" />
            <span>Autonomous Offline AI Engine</span>
          </div>
          <h1 className="text-xl lg:text-2xl font-bold text-white tracking-tight">Enterprise Overview & Control Center</h1>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">Real-time inventory valuation, FEFO batch expiry countdowns, BOM deduction, and Holt-Winters demand forecasting.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={() => setActiveTab('pos')} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg transition-all">
            <Store className="w-4 h-4" />
            <span>Launch POS</span>
          </button>
          <button onClick={() => setIsNlpDrawerOpen(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-all">
            <BrainCircuit className="w-4 h-4 text-indigo-400" />
            <span>Ask AI</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <DashboardCards metrics={metrics} formatCurrency={formatCurrency} />

      {/* Main Chart + Top Sellers */}
      <DashboardCharts chartData={chartData} metrics={metrics} formatCurrency={formatCurrency} setActiveTab={setActiveTab} />

      {/* Action Center */}
      <DashboardActionCenter lowStock={lowStock} expiring={expiring} setActiveTab={setActiveTab} />
    </div>
  );
};
