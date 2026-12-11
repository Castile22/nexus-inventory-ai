import React from 'react';
import { PackageCheck } from 'lucide-react';

interface Props {
  pos: any[];
  formatCurrency: (val: number) => string;
  onReceive: (id: string) => void;
}

export const PurchasingTable: React.FC<Props> = ({ pos, formatCurrency, onReceive }) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-3 border-b border-slate-800 font-bold text-sm text-white">Purchase Orders</div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950 text-[10px] text-slate-400 uppercase border-b border-slate-800">
            <tr>
              <th className="py-2.5 px-3">PO #</th>
              <th className="py-2.5 px-3">Supplier</th>
              <th className="py-2.5 px-3 text-right">Amount</th>
              <th className="py-2.5 px-3 text-center">Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {pos.map(p => (
              <tr key={p.id}>
                <td className="py-2.5 px-3 font-mono font-bold text-white">{p.po_number}</td>
                <td className="py-2.5 px-3 text-slate-300">{p.supplier_name || 'Vendor'}</td>
                <td className="py-2.5 px-3 text-right font-mono font-bold text-white">{formatCurrency(p.total_amount)}</td>
                <td className="py-2.5 px-3 text-center">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${p.status === 'received' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                    {p.status}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  {p.status !== 'received' ? (
                    <button onClick={() => onReceive(p.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold">
                      <PackageCheck className="w-3.5 h-3.5" /><span>Receive</span>
                    </button>
                  ) : <span className="text-slate-500 text-[10px]">Received</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
