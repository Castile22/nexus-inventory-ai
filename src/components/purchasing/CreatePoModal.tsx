import React, { useState } from 'react';
import { X, Check, Truck } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface PoLine {
  /** Product ids are TEXT in SQLite (e.g. 'prod_1') - never coerced to Number. */
  productId: string;
  quantity: number;
  unitCost: number;
}

interface Props {
  suppliers: any[];
  products: any[];
  initialSupplierId?: string;
  initialItems?: PoLine[];
  onClose: () => void;
  onSuccess: () => void;
}

export const CreatePoModal: React.FC<Props> = ({ suppliers, products, initialSupplierId, initialItems, onClose, onSuccess }) => {
  const { showToast, formatCurrency } = useApp();
  const [supplierId, setSupplierId] = useState<string>(initialSupplierId || suppliers[0]?.id || '');
  const [items, setItems] = useState<PoLine[]>(
    initialItems && initialItems.length > 0
      ? initialItems
      : [{ productId: products[0]?.id || '', quantity: 10, unitCost: Number(products[0]?.cost_price) || 5 }]
  );
  const [loading, setLoading] = useState(false);

  const addItem = () => {
    const first = products[0];
    setItems([...items, { productId: first?.id || '', quantity: 10, unitCost: Number(first?.cost_price) || 5 }]);
  };

  const removeItem = (idx: number) => setItems(items.filter((_, i) => i !== idx));

  const updateItem = (idx: number, field: keyof PoLine, val: any) => {
    const next = [...items];
    (next[idx] as any)[field] = val;
    if (field === 'productId') {
      // The select hands back a string id - match against the TEXT id directly.
      const prod = products.find(p => p.id === val);
      if (prod) next[idx].unitCost = Number(prod.cost_price) || 0;
    }
    setItems(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      showToast('Select a supplier first', 'error');
      return;
    }
    if (items.length === 0 || items.some(i => !i.productId || i.quantity <= 0)) {
      showToast('Every line needs a product and a positive quantity', 'error');
      return;
    }
    try {
      setLoading(true);
      // POST /purchase-orders reads snake_case fields and derives
      // product_name/SKU server-side from the product row.
      await api.createPurchaseOrder({
        supplier_id: supplierId,
        items: items.map(i => ({
          product_id: i.productId,
          unit_cost: Number(i.unitCost),
          quantity_ordered: Number(i.quantity)
        }))
      });
      showToast('Purchase Order generated', 'success');
      onSuccess();
    } catch (err: any) {
      showToast(err.message || 'Error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const totalPo = items.reduce((s, i) => s + (i.quantity * i.unitCost), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl p-4 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-indigo-400">
            <Truck className="w-5 h-5" /><h3 className="text-sm font-bold text-white">Create Purchase Order</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 py-2">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Supplier</label>
            <select value={supplierId} onChange={e => setSupplierId(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200">
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-white">Line Items</span>
              <button type="button" onClick={addItem} className="text-indigo-400 font-bold">+ Line</button>
            </div>
            {items.map((item, idx) => (
              <div key={idx} className="p-2 bg-slate-800/60 border border-slate-700 rounded-xl flex items-center gap-2">
                <select value={item.productId} onChange={e => updateItem(idx, 'productId', e.target.value)} className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input type="number" min="1" placeholder="Qty" value={item.quantity} onChange={e => updateItem(idx, 'quantity', parseFloat(e.target.value) || 1)} className="w-14 bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-1 text-xs text-white font-mono text-center" />
                <input type="number" step="0.01" min="0" placeholder="Cost" value={item.unitCost} onChange={e => updateItem(idx, 'unitCost', parseFloat(e.target.value) || 0)} className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-1 text-xs text-white font-mono text-right" />
                <button type="button" onClick={() => removeItem(idx)} className="text-slate-500 hover:text-rose-400"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-between items-center text-xs font-bold text-white border-t border-slate-800">
            <span>Est Total:</span><span className="text-emerald-400 font-mono text-sm">{formatCurrency(totalPo)}</span>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs">Cancel</button>
            <button type="submit" disabled={loading} className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /><span>{loading ? 'Submitting...' : 'Issue PO'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
