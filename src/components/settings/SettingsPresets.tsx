import React from 'react';
import { Sparkles } from 'lucide-react';

interface Props {
  industry: string;
  onSelect: (preset: any) => void;
}

export const SettingsPresets: React.FC<Props> = ({ industry, onSelect }) => {
  const presets = [
    { id: 'retail', name: 'Retail Superstore', desc: 'Standard SKUs, barcodes, restock' },
    { id: 'fb', name: 'F&B Restaurant', desc: 'BOM recipe ingredient deduction' },
    { id: 'hardware', name: 'Hardware & Tools', desc: 'Serialized tracking & warranties' },
    { id: 'pharma', name: 'Pharmacy & Health', desc: 'FEFO lot batching & expiry' },
    { id: 'apparel', name: 'Apparel & Fashion', desc: 'Color/Size variant matrices' }
  ];

  return (
    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
      <div className="flex items-center gap-2 text-indigo-400">
        <Sparkles className="w-4 h-4 text-yellow-300" />
        <h3 className="text-sm font-bold text-white">Multi-Industry Mode Presets</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {presets.map(p => (
          <button
            key={p.id}
            onClick={() => onSelect(p.id)}
            className={`p-2.5 rounded-xl border text-left ${
              industry === p.id
                ? 'bg-indigo-600/20 border-indigo-500 text-white'
                : 'bg-slate-800/60 border-slate-700 text-slate-400'
            }`}
          >
            <div className="flex justify-between items-center mb-0.5">
              <span className="text-xs font-bold text-white">{p.name}</span>
              {industry === p.id && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>}
            </div>
            <p className="text-[10px] text-slate-400">{p.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};
