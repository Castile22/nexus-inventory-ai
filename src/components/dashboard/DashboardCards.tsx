import React from 'react';
import { DollarSign, Package, Layers, Boxes, AlertTriangle, Clock, TrendingUp } from 'lucide-react';

interface Props {
  metrics: any;
  formatCurrency: (val: number) => string;
}

export const DashboardCards: React.FC<Props> = ({ metrics, formatCurrency }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs">Revenue</span>
          <DollarSign className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="text-lg font-bold text-white">{formatCurrency(metrics?.total_revenue || 0)}</div>
        <p className="text-[10px] text-emerald-400 flex items-center gap-1 mt-1 font-medium">
          <TrendingUp className="w-3 h-3" /> 30d Aggregated
        </p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs">Orders</span>
          <Package className="w-4 h-4 text-sky-400" />
        </div>
        <div className="text-lg font-bold text-white">{metrics?.total_orders || 0}</div>
        <p className="text-[10px] text-slate-400 mt-1">Completed Sales</p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs">Inventory Value</span>
          <Layers className="w-4 h-4 text-indigo-400" />
        </div>
        <div className="text-lg font-bold text-white">{formatCurrency(metrics?.inventory_valuation || 0)}</div>
        <p className="text-[10px] text-slate-400 mt-1">Cost Valuation</p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs">Total SKUs</span>
          <Boxes className="w-4 h-4 text-violet-400" />
        </div>
        <div className="text-lg font-bold text-white">{metrics?.total_skus || 0}</div>
        <p className="text-[10px] text-slate-400 mt-1">In Catalog</p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs">Low Stock</span>
          <AlertTriangle className="w-4 h-4 text-amber-400" />
        </div>
        <div className="text-lg font-bold text-amber-400">{metrics?.low_stock_count || 0}</div>
        <p className="text-[10px] text-amber-400/80 mt-1">Action Required</p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs">Expiring</span>
          <Clock className="w-4 h-4 text-rose-400" />
        </div>
        <div className="text-lg font-bold text-rose-400">{metrics?.expiring_batches_count || 0}</div>
        <p className="text-[10px] text-rose-400/80 mt-1">Within 7 Days</p>
      </div>
    </div>
  );
};
