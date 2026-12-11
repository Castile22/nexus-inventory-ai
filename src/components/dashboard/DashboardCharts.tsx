import React from 'react';
import { ArrowRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface Props {
  chartData: any[];
  metrics: any;
  formatCurrency: (val: number) => string;
  setActiveTab: (tab: string) => void;
}

export const DashboardCharts: React.FC<Props> = ({ chartData, metrics, formatCurrency, setActiveTab }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white">Revenue & Velocity Trend</h3>
            <p className="text-xs text-slate-400">Offline aggregated transactional sales</p>
          </div>
          <button onClick={() => setActiveTab('analytics')} className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
            <span>Deep Forecast</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={v => formatCurrency(v)} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', color: '#fff', fontSize: '12px' }}
                formatter={(val: any) => [formatCurrency(Number(val)), 'Revenue']}
              />
              <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2.5} fill="#6366f1" fillOpacity={0.2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white">Top Contributors</h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Class A</span>
          </div>
          <div className="space-y-2.5">
            {metrics?.top_products?.map((prod: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-800/60 border border-slate-700/50">
                <div className="min-w-0 flex-1 mr-2">
                  <p className="text-xs font-semibold text-white truncate">{prod.name}</p>
                  <p className="text-[10px] text-slate-400 font-mono">{prod.total_units_sold} units sold</p>
                </div>
                <span className="text-xs font-bold text-emerald-400 shrink-0">{formatCurrency(prod.total_revenue)}</span>
              </div>
            ))}
          </div>
        </div>
        <button onClick={() => setActiveTab('analytics')} className="w-full mt-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-semibold transition-colors flex items-center justify-center gap-1">
          <span>ABC-XYZ Matrix</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
