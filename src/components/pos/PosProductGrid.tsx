import React, { useState } from 'react';
import { Search, Scan, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  products: any[];
  categories: any[];
  onSelectProduct: (product: any) => void;
}

export const PosProductGrid: React.FC<Props> = ({ products, categories, onSelectProduct }) => {
  const { formatCurrency, showToast } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCat, setSelectedCat] = useState<string | 'all'>('all');
  const [barcodeInput, setBarcodeInput] = useState('');

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    const match = products.find(p => p.sku.toLowerCase() === barcodeInput.trim().toLowerCase() || p.barcode === barcodeInput.trim());
    if (match) {
      onSelectProduct(match);
      setBarcodeInput('');
      showToast(`Scanned: ${match.name}`, 'info');
    } else {
      showToast(`No item found matching "${barcodeInput}"`, 'error');
    }
  };

  const filtered = products.filter(p => {
    const matchCat = selectedCat === 'all' || p.category_id === selectedCat;
    const matchSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase());
    return matchCat && matchSearch && p.is_active === 1;
  });

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search products by SKU or name..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <form onSubmit={handleBarcodeSubmit} className="relative">
          <Scan className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" />
          <input
            type="text"
            placeholder="Scan barcode / SKU..."
            value={barcodeInput}
            onChange={e => setBarcodeInput(e.target.value)}
            className="w-full bg-slate-900 border border-indigo-500/30 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
          />
        </form>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
        <button
          onClick={() => setSelectedCat('all')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
            selectedCat === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          All Items ({products.length})
        </button>
        {categories.map(c => (
          <button
            key={c.id}
            onClick={() => setSelectedCat(c.id)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
              selectedCat === c.id ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {filtered.map(product => {
          const isOut = product.stock_quantity <= 0 && product.tracking_type !== 'bom';
          return (
            <div
              key={product.id}
              onClick={() => !isOut && onSelectProduct(product)}
              className={`p-3 rounded-xl border transition-all text-left flex flex-col justify-between cursor-pointer ${
                isOut ? 'bg-slate-900/40 border-slate-800/40 opacity-50 cursor-not-allowed' : 'bg-slate-900 border-slate-800 hover:border-indigo-500/50 hover:bg-slate-850'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-1 mb-1">
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1 py-0.5 rounded">{product.sku}</span>
                  {product.tracking_type === 'bom' && <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-amber-500/10 text-amber-400">BOM</span>}
                </div>
                <h4 className="text-xs font-bold text-white line-clamp-2">{product.name}</h4>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white font-mono">{formatCurrency(product.selling_price)}</p>
                  <p className={`text-[10px] ${isOut ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>{isOut ? 'Out' : `${product.stock_quantity} ${product.unit}`}</p>
                </div>
                <button disabled={isOut} className="w-6 h-6 rounded bg-indigo-600/20 text-indigo-300 flex items-center justify-center">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
