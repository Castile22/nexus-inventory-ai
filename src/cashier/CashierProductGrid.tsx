import React, { useMemo, useState } from 'react';
import { Search, PackageX, LayoutGrid, Package } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface Props {
  products: any[];
  categories: any[];
  onSelectProduct: (product: any) => void;
}

/**
 * Cashier product grid.
 *
 * A cashier taps, they do not scroll-and-hunt. Cards are large, the whole
 * catalogue is searchable by name/SKU, and categories are chips rather than a
 * sidebar. When the catalogue is empty (the user adds their own products) this
 * explains what happened instead of showing a blank panel.
 */
export const CashierProductGrid: React.FC<Props> = ({ products, categories, onSelectProduct }) => {
  const { formatCurrency } = useApp();
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string>('all');

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter(p => {
      if (activeCat !== 'all' && p.category_id !== activeCat) return false;
      if (!term) return true;
      return (
        String(p.name || '').toLowerCase().includes(term) ||
        String(p.sku || '').toLowerCase().includes(term) ||
        String(p.barcode || '').includes(term)
      );
    });
  }, [products, activeCat, search]);

  const catsWithCounts = useMemo(() => {
    return categories
      .map(c => ({
        ...c,
        count: products.filter(p => p.category_id === c.id).length
      }))
      .filter(c => c.count > 0 || activeCat === 'all');
  }, [categories, products]);

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Search + category chips */}
      <div className="shrink-0 px-4 pt-4 pb-3 space-y-3">
        <div className="flex items-center gap-2.5 h-12 px-3.5 rounded-2xl bg-slate-900 border border-slate-700 focus-within:border-indigo-500 transition-colors">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Hanapin ang produkto o SKU…"
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder-slate-500 outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-[11px] font-bold text-slate-400 hover:text-white px-2 py-1 rounded-md hover:bg-slate-800"
            >
              Clear
            </button>
          )}
        </div>

        {products.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            <button
              onClick={() => setActiveCat('all')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                activeCat === 'all'
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              All ({products.length})
            </button>
            {catsWithCounts.map(c => (
              <button
                key={c.id}
                onClick={() => setActiveCat(c.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                  activeCat === c.id
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
                }`}
              >
                {c.name} ({c.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4">
        {products.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-8">
            <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4">
              <PackageX className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-base font-bold text-white">Walang produkto sa inventory</h3>
            <p className="text-sm text-slate-400 mt-1.5 max-w-sm">
              Mag-insert muna ng products sa <span className="text-indigo-400 font-semibold">Inventory &amp; Catalog</span>.
              Hindi kailangang i-refresh ang cashier — automatic itong mag-a-update.
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              Tip: lagyan ng barcode ang bawat produkto para ma-scan ito.
            </p>
          </div>
        ) : visible.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
            <Package className="w-10 h-10 mb-2 text-slate-700" />
            <p className="text-sm font-semibold text-slate-400">Walang tugmang produkto</p>
            <p className="text-xs mt-1">Subukang tanggalin ang filter o ibang term.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
            {visible.map(p => {
              const stock = Number(p.stock_quantity) || 0;
              const out = stock <= 0 && !p.has_bom && p.tracking_type !== 'bom';
              const cat = categories.find(c => c.id === p.category_id);
              return (
                <button
                  key={p.id}
                  onClick={() => onSelectProduct(p)}
                  disabled={out}
                  className={`text-left p-3.5 rounded-2xl border transition-all min-h-[124px] flex flex-col justify-between active:scale-[0.98] ${
                    out
                      ? 'bg-slate-900/40 border-slate-800 opacity-50 cursor-not-allowed'
                      : 'bg-slate-900 border-slate-700 hover:border-indigo-500 hover:bg-slate-800/80'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-400 truncate">
                      {cat?.name || p.business_type || 'Item'}
                    </p>
                    <p className="text-sm font-bold text-white leading-tight mt-1 line-clamp-2">
                      {p.name}
                    </p>
                    <p className="text-[10px] font-mono text-slate-500 truncate mt-1">
                      {p.barcode || p.sku}
                    </p>
                  </div>
                  <div className="flex items-end justify-between gap-2 mt-2">
                    <span className="text-base font-bold text-emerald-400 font-mono">
                      {formatCurrency(Number(p.selling_price) || 0)}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        out
                          ? 'bg-rose-500/15 text-rose-400'
                          : stock <= (Number(p.min_stock_level) || 0)
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {out ? 'Out' : `${stock} ${p.unit || 'pcs'}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
