import React from 'react';
import { Layers } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  matrix: any[];
}

export const AbcXyzMatrix: React.FC<Props> = ({ matrix }) => {
  const { formatCurrency } = useApp();

  const getBadgeStyle = (category: string) => {
    switch (category) {
      case 'AX': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'AY': return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
      case 'AZ': return 'bg-sky-500/20 text-sky-300 border-sky-500/30';
      case 'BX': return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
      case 'BY': return 'bg-violet-500/20 text-violet-300 border-violet-500/30';
      case 'BZ': return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'CX': return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'CY': return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
      case 'CZ': return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
      default: return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-indigo-400">
            <Layers className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">ABC-XYZ Pareto Matrix Classification</h3>
          </div>
          <p className="text-xs text-slate-400">Pareto Revenue Class (A=80%, B=15%, C=5%) & Demand Predictability (X=Steady, Y=Moderate, Z=Volatile)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {['AX', 'AY', 'AZ', 'BX', 'BY', 'BZ', 'CX', 'CY', 'CZ'].map(cat => {
          const items = matrix?.filter(m => m.category === cat) || [];
          return (
            <div key={cat} className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-mono font-bold border ${getBadgeStyle(cat)}`}>{cat}</span>
                  <span className="text-[10px] text-slate-400">{items.length} SKUs</span>
                </div>
                <div className="space-y-1.5">
                  {items.slice(0, 3).map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs">
                      <span className="text-slate-200 truncate max-w-[120px] font-medium">{item.name}</span>
                      <span className="text-slate-400 font-mono text-[10px]">{formatCurrency(item.revenue)}</span>
                    </div>
                  ))}
                  {items.length === 0 && <p className="text-[10px] text-slate-500 italic">No products in this quadrant</p>}
                </div>
              </div>
              {items.length > 3 && (
                <p className="text-[10px] text-indigo-400 font-medium mt-2 pt-1 border-t border-slate-700/50">+{items.length - 3} more items</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
