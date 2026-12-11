import React from 'react';
import { ArrowRightLeft, Clock, Cpu, Edit, Trash2, AlertTriangle } from 'lucide-react';

interface Props {
  filtered: any[];
  formatCurrency: (val: number) => string;
  onAdjust: (p: any) => void;
  onBatchSerial: (p: any) => void;
  onBom: (p: any) => void;
  onEdit: (p: any) => void;
  onDelete: (id: string) => void;
}

export const InventoryTable: React.FC<Props> = ({
  filtered,
  formatCurrency,
  onAdjust,
  onBatchSerial,
  onBom,
  onEdit,
  onDelete
}) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950/80 text-[11px] text-slate-400 uppercase tracking-wider border-b border-slate-800 font-semibold">
            <tr>
              <th className="py-3 px-4">Item & SKU</th>
              <th className="py-3 px-3">Category</th>
              <th className="py-3 px-3">Tracking</th>
              <th className="py-3 px-3 text-right">Cost</th>
              <th className="py-3 px-3 text-right">Price</th>
              <th className="py-3 px-3 text-right">vs Market</th>
              <th className="py-3 px-3 text-center">Stock</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.map(p => {
              const isLow = p.stock_quantity <= p.min_stock_level;
              const isOut = p.stock_quantity <= 0;
              return (
                <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-bold text-white">{p.name}</p>
                    <span className="font-mono text-[10px] text-slate-400 bg-slate-800 px-1 py-0.5 rounded">{p.sku}</span>
                  </td>
                  <td className="py-3 px-3 text-slate-300">{p.category_name}</td>
                  <td className="py-3 px-3">
                    {p.tracking_type === 'batch' && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">FEFO Batch</span>}
                    {p.tracking_type === 'serial' && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20">Serialized</span>}
                    {p.tracking_type === 'bom' && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">BOM Recipe</span>}
                    {p.tracking_type === 'variant' && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">Variants</span>}
                    {p.tracking_type === 'standard' && <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-400">Standard</span>}
                  </td>
                  <td className="py-3 px-3 text-right font-mono">{formatCurrency(p.cost_price)}</td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-white">{formatCurrency(p.selling_price)}</td>
                  {/* Price position vs the offline market benchmark.
                      Positive = above benchmark (red), negative = below (green). */}
                  <td className="py-3 px-3 text-right font-mono text-[11px]">
                    {p.price_delta_pct == null ? (
                      <span className="text-slate-600">—</span>
                    ) : (
                      <span
                        title={`Benchmark: ${formatCurrency(p.market_avg)} (${p.market_source || 'offline reference'}, ${p.market_captured_at ? new Date(p.market_captured_at).toLocaleDateString() : 'n/a'})`}
                        className={p.price_delta_pct > 3 ? 'text-rose-400' : p.price_delta_pct < -3 ? 'text-emerald-400' : 'text-slate-300'}
                      >
                        {p.price_delta_pct >= 0 ? '+' : ''}{p.price_delta_pct.toFixed(1)}%
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-center font-bold font-mono">
                    <span className={`inline-flex items-center gap-1 ${isOut ? 'text-rose-400' : isLow ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {p.stock_quantity} {p.unit}
                      {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => onAdjust(p)} title="Stock Adjustment" className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"><ArrowRightLeft className="w-3.5 h-3.5" /></button>
                      {(p.tracking_type === 'batch' || p.tracking_type === 'serial') && (
                        <button onClick={() => onBatchSerial(p)} title="Lots / Serials" className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400"><Clock className="w-3.5 h-3.5" /></button>
                      )}
                      {p.tracking_type === 'bom' && (
                        <button onClick={() => onBom(p)} title="BOM Ingredients" className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400"><Cpu className="w-3.5 h-3.5" /></button>
                      )}
                      <button onClick={() => onEdit(p)} title="Edit" className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"><Edit className="w-3.5 h-3.5" /></button>
                      <button onClick={() => onDelete(p.id)} title="Delete" className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/30 text-slate-400 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
