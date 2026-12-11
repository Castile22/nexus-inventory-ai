import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Plus, Search } from 'lucide-react';
import { InventoryTable } from './InventoryTable';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { BatchSerialModal } from './BatchSerialModal';
import { BomModal } from './BomModal';
import { ProductFormModal } from './ProductFormModal';

export const InventoryView: React.FC = () => {
  const { formatCurrency, refreshCounter, triggerRefresh, showToast } = useApp();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string | 'all'>('all');

  const [adjustProduct, setAdjustProduct] = useState<any | null>(null);
  const [batchSerialProduct, setBatchSerialProduct] = useState<any | null>(null);
  const [bomProduct, setBomProduct] = useState<any | null>(null);
  const [formProduct, setFormProduct] = useState<any | null>(null);
  const [isNewOpen, setIsNewOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [prods, cats, sups] = await Promise.all([
          api.getProducts(),
          api.getCategories(),
          api.getSuppliers()
        ]);
        setProducts(prods);
        setCategories(cats);
        setSuppliers(sups);
      } catch (err) {
        console.error(err);
      }
    }
    load();
  }, [refreshCounter]);

  const handleDelete = async (id: string) => {
    if (!confirm('Deactivate product?')) return;
    try {
      await api.deleteProduct(id);
      showToast('Product deactivated', 'info');
      triggerRefresh();
    } catch (err: any) {
      showToast(err.message || 'Error', 'error');
    }
  };

  const filtered = products.filter(p => {
    const matchCat = selectedCat === 'all' || p.category_id === selectedCat;
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="space-y-4 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h2 className="text-lg font-bold text-white">Stock Master Catalog</h2>
          <p className="text-xs text-slate-400">Total Items: {products.length} • Real-time valuation & tracking</p>
        </div>
        <button onClick={() => setIsNewOpen(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg">
          <Plus className="w-4 h-4" /><span>Add Product</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" placeholder="Search by name or SKU..." value={search} onChange={e => setSearch(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white" />
        </div>
        <div>
          <select value={selectedCat} onChange={e => setSelectedCat(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200">
            <option value="all">All Categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <InventoryTable
        filtered={filtered}
        formatCurrency={formatCurrency}
        onAdjust={setAdjustProduct}
        onBatchSerial={setBatchSerialProduct}
        onBom={setBomProduct}
        onEdit={setFormProduct}
        onDelete={handleDelete}
      />

      {adjustProduct && (
        <StockAdjustmentModal product={adjustProduct} onClose={() => setAdjustProduct(null)} onSuccess={() => { setAdjustProduct(null); triggerRefresh(); }} />
      )}
      {batchSerialProduct && (
        <BatchSerialModal product={batchSerialProduct} onClose={() => setBatchSerialProduct(null)} />
      )}
      {bomProduct && (
        <BomModal product={bomProduct} onClose={() => setBomProduct(null)} />
      )}
      {(isNewOpen || formProduct) && (
        <ProductFormModal product={formProduct} categories={categories} suppliers={suppliers} onClose={() => { setIsNewOpen(false); setFormProduct(null); }} onSuccess={() => { setIsNewOpen(false); setFormProduct(null); triggerRefresh(); }} />
      )}
    </div>
  );
};
