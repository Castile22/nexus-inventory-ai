import React, { useState } from 'react';
import { X, Check, ArrowRightLeft } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface Props {
  product: any;
  onClose: () => void;
  onSuccess: () => void;
}

export const StockAdjustmentModal: React.FC<Props> = ({ product, onClose, onSuccess }) => {
  const { showToast } = useApp();
  const [type, setType] = useState<'in' | 'out' | 'set'>('in');
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState<string>('Damaged / Spoilage');
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) {
      showToast('Quantity must be greater than zero', 'error');
      return;
    }
    try {
      setLoading(true);
      // The API takes an absolute target level, so convert the +/-/set
      // choice the user made into the resulting stock quantity.
      const current = Number(product.stock_quantity) || 0;
      const amount = Number(quantity);
      const newQuantity =
        type === 'set' ? amount : type === 'in' ? current + amount : Math.max(0, current - amount);

      await api.adjustStock(product.id, {
        new_quantity: newQuantity,
        reason: `${reason}${notes ? ` - ${notes}` : ''}`
      });
      showToast('Stock adjusted successfully', 'success');
      onSuccess();
    } catch (err: any) {
      showToast(err.message || 'Failed to adjust stock', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-400">
            <ArrowRightLeft className="w-5 h-5" />
            <h3 className="text-sm font-bold text-white">Manual Stock Adjustment</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700">
            <p className="text-xs font-bold text-white">{product.name}</p>
            <p className="text-[10px] text-slate-400 font-mono">SKU: {product.sku} • Current Stock: {product.stock_quantity} {product.unit}</p>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Adjustment Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'in', label: '+ Stock In' },
                { id: 'out', label: '- Stock Out' },
                { id: 'set', label: '= Set Level' }
              ].map(t => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setType(t.id as any)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    type === t.id ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Quantity ({product.unit})</label>
            <input
              type="number"
              step="any"
              min="0.01"
              required
              value={quantity}
              onChange={e => setQuantity(parseFloat(e.target.value) || 0)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Reason Code</label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="Damaged / Spoilage">Damaged / Spoilage</option>
              <option value="Stocktake Variance">Stocktake Variance</option>
              <option value="Return to Vendor">Return to Vendor</option>
              <option value="Internal Use / Sampling">Internal Use / Sampling</option>
              <option value="Initial Load">Initial Load</option>
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Audit Notes (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Broken in transit, audit team #2"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg"
            >
              <Check className="w-4 h-4" />
              <span>{loading ? 'Submitting...' : 'Apply Adjustment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
