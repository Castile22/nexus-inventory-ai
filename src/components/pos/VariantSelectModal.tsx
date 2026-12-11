import React from 'react';
import { X, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  product: any;
  variants: any[];
  onClose: () => void;
  onSelectVariant: (variant: any) => void;
}

export const VariantSelectModal: React.FC<Props> = ({ product, variants, onClose, onSelectVariant }) => {
  const { formatCurrency } = useApp();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Select Variant</h3>
            <p className="text-xs text-slate-400">{product.name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
          {variants.map(v => (
            <button
              key={v.id}
              onClick={() => onSelectVariant(v)}
              className="w-full p-3 rounded-xl bg-slate-800/80 hover:bg-slate-750 border border-slate-700 hover:border-indigo-500/50 flex items-center justify-between text-left transition-all"
            >
              <div>
                <p className="text-xs font-bold text-white">{v.name}</p>
                <p className="text-[10px] text-slate-400 font-mono">SKU: {v.sku} • Stock: {v.stock_quantity}</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-emerald-400 font-mono">
                  {formatCurrency(v.selling_price || product.selling_price)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
