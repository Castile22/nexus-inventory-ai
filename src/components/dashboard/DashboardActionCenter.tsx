import React from 'react';
import { AlertTriangle, Clock, Truck, ArrowRight } from 'lucide-react';

interface Props {
  lowStock: any[];
  expiring: any[];
  setActiveTab: (tab: string) => void;
}

export const DashboardActionCenter: React.FC<Props> = ({ lowStock, expiring, setActiveTab }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Restock Alerts</h3>
          </div>
          <button onClick={() => setActiveTab('purchasing')} className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
            <span>Auto POs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-2">
          {lowStock.map(p => (
            <div key={p.id} className="flex items-center justify-between p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
              <div>
                <p className="text-xs font-bold text-white">{p.name}</p>
                <p className="text-[10px] text-amber-400">Stock: {p.stock_quantity} {p.unit} (Min: {p.min_stock_level})</p>
              </div>
              <button onClick={() => setActiveTab('purchasing')} className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-semibold flex items-center gap-1">
                <Truck className="w-3 h-3" />
                <span>Reorder</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-white">FEFO Expiration Radar</h3>
          </div>
          <button onClick={() => setActiveTab('inventory')} className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
            <span>Batches</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-2">
          {expiring.map(b => {
            const days = Math.ceil((new Date(b.expiry_date).getTime() - Date.now()) / 86400000);
            return (
              <div key={b.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/60 border border-slate-700">
                <div>
                  <p className="text-xs font-bold text-white">{b.product_name}</p>
                  <p className="text-[10px] text-slate-400 font-mono">Lot: {b.batch_number} • {b.quantity} {b.product_unit}</p>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${days <= 7 ? 'bg-rose-500 text-white animate-pulse' : 'bg-slate-700 text-slate-300'}`}>
                  {days <= 0 ? 'EXPIRED' : `${days}d left`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
