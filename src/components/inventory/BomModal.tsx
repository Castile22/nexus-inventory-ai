import React, { useEffect, useState } from 'react';
import { X, Layers, Cpu } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface Props {
  product: any;
  onClose: () => void;
}

export const BomModal: React.FC<Props> = ({ product, onClose }) => {
  const { formatCurrency } = useApp();
  const [bomItems, setBomItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.getProductBom(product.id);
        setBomItems(res);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [product]);

  const totalCost = bomItems.reduce((s, i) => s + (i.quantity_required * (i.ingredient_cost || 0)), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-amber-400">
              <Cpu className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Bill of Materials (BOM) Recipe</h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{product.name} (Auto-deducted on checkout)</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 space-y-3 flex-1 overflow-y-auto">
          {loading ? (
            <p className="text-xs text-slate-400 text-center py-4">Loading recipe ingredients...</p>
          ) : bomItems.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">No recipe ingredients configured.</p>
          ) : (
            <div className="space-y-2">
              {bomItems.map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-white">{item.ingredient_name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">SKU: {item.ingredient_sku} • Stock: {item.ingredient_stock}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-amber-400">{item.quantity_required} {item.ingredient_unit}</p>
                    <p className="text-[10px] text-slate-400 font-mono">Est. {formatCurrency(item.quantity_required * item.ingredient_cost)}</p>
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-xs">
                <span className="text-slate-400">Total Raw Material Cost:</span>
                <span className="font-bold text-emerald-400 font-mono">{formatCurrency(totalCost)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
