import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Truck, Plus, Sparkles } from 'lucide-react';
import { CreatePoModal } from './CreatePoModal';
import { PurchasingTable } from './PurchasingTable';

export const PurchasingView: React.FC = () => {
  const { formatCurrency, refreshCounter, triggerRefresh, showToast } = useApp();
  const [recs, setRecs] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [supId, setSupId] = useState<string | undefined>();
  const [poItems, setPoItems] = useState<any[] | undefined>();

  useEffect(() => {
    async function load() {
      try {
        const [r, p, s, pr] = await Promise.all([
          api.getReorderRecommendations(),
          api.getPurchaseOrders(),
          api.getSuppliers(),
          api.getProducts()
        ]);
        setRecs(r); setPos(p); setSuppliers(s); setProducts(pr);
      } catch (err) {
        console.error(err);
      }
    }
    load();
  }, [refreshCounter]);

  const handle1Click = (r: any) => {
    setSupId(r.supplier_id || suppliers[0]?.id);
    setPoItems([{ productId: r.product_id, quantity: r.suggested_order_qty, unitCost: r.cost_price }]);
    setIsOpen(true);
  };

  const handleReceive = async (id: string) => {
    if (!confirm('Receive PO and update stock?')) return;
    try {
      await api.updatePurchaseOrderStatus(id, 'received');
      showToast('PO received & stock updated!', 'success');
      triggerRefresh();
    } catch (err: any) {
      showToast(err.message || 'Error', 'error');
    }
  };

  return (
    <div className="space-y-4 pb-12">
      <div className="flex justify-between items-center bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h2 className="text-lg font-bold text-white">Smart Purchasing Engine</h2>
          <p className="text-xs text-slate-400">ROP & EOQ auto-reordering</p>
        </div>
        <button onClick={() => { setSupId(undefined); setPoItems(undefined); setIsOpen(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold">
          <Plus className="w-4 h-4" /><span>New PO</span>
        </button>
      </div>

      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
        <div className="flex items-center gap-2 text-indigo-400">
          <Sparkles className="w-4 h-4 text-yellow-300" /><h3 className="text-sm font-bold text-white">AI Restock Suggestions</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {recs.length === 0 && (
            <div className="md:col-span-3 flex flex-col items-center justify-center gap-1.5 py-8 text-center">
              <Sparkles className="w-5 h-5 text-emerald-400" />
              <p className="text-xs font-bold text-white">Nothing to restock right now</p>
              <p className="text-[11px] text-slate-400">Every low item already has an open purchase order. New suggestions appear as stock sells.</p>
            </div>
          )}
          {recs.map((r, i) => (
            <div key={i} className="p-2.5 rounded-xl bg-slate-800/60 border border-amber-500/20 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-1">
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-1 py-0.5 rounded">{r.sku}</span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400">ROP: {r.reorder_point}</span>
                </div>
                <p className="text-xs font-bold text-white">{r.product_name}</p>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-700/60 flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-emerald-400">+{r.suggested_order_qty} {r.unit}</span>
                  {r.on_order > 0 && (
                    <span className="text-[9px] font-semibold text-sky-300">{r.on_order} {r.unit} already on order</span>
                  )}
                </div>
                <button onClick={() => handle1Click(r)} className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold">
                  <Truck className="w-3 h-3" /><span>Issue PO</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <PurchasingTable pos={pos} formatCurrency={formatCurrency} onReceive={handleReceive} />

      {isOpen && (
        <CreatePoModal suppliers={suppliers} products={products} initialSupplierId={supId} initialItems={poItems} onClose={() => setIsOpen(false)} onSuccess={() => { setIsOpen(false); triggerRefresh(); }} />
      )}
    </div>
  );
};
