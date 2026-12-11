import React, { useState } from 'react';
import { X, Check, PackagePlus } from 'lucide-react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';

interface Props {
  product?: any;
  categories: any[];
  suppliers: any[];
  onClose: () => void;
  onSuccess: () => void;
}

export const ProductFormModal: React.FC<Props> = ({ product, categories, onClose, onSuccess }) => {
  const { showToast } = useApp();
  const [name, setName] = useState(product?.name || '');
  const [sku, setSku] = useState(product?.sku || '');
  const [barcode, setBarcode] = useState(product?.barcode || '');
  // Category ids are TEXT in SQLite ('cat_1') - keeping this a string is what
  // makes the select round-trip; Number('cat_1') used to produce NaN.
  const [catId, setCatId] = useState<string>(product?.category_id || categories[0]?.id || 'cat_1');
  const [cost, setCost] = useState<number>(Number(product?.cost_price) || 0);
  const [price, setPrice] = useState<number>(Number(product?.selling_price) || 0);
  const [minStock, setMinStock] = useState<number>(Number(product?.min_stock_level) || 5);
  const [initialStock, setInitialStock] = useState<number>(0);
  const [type, setType] = useState(product?.tracking_type || 'standard');
  const [loading, setLoading] = useState(false);

  /**
   * EAN-13 check digit.  A generated code must be a real scannable symbol: the
   * server's fallback stamps `Date.now()`, which is not a valid retail barcode
   * and cannot be rendered as UPC/EAN on a label.  Prefix `200` is the GS1
   * "restricted distribution" range, reserved for in-store use.
   */
  const generateBarcode = () => {
    let base = '200';
    for (let i = 0; i < 9; i++) base += Math.floor(Math.random() * 10);
    const sum = base
      .split('')
      .reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
    const check = (10 - (sum % 10)) % 10;
    setBarcode(`${base}${check}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      // POST/PUT /api/products read snake_case fields and four boolean flags;
      // the previous camelCase payload was silently dropped, so new products
      // were created with zero prices and edits saved nothing.
      const payload = {
        name,
        sku,
        // null (not '') on purpose: the PUT route uses COALESCE(?, barcode),
        // so an empty string would wipe an existing code while null keeps it.
        barcode: barcode.trim() || null,
        category_id: catId,
        cost_price: Number(cost),
        selling_price: Number(price),
        min_stock_level: Number(minStock),
        unit: product?.unit || 'pcs',
        business_type: product?.business_type || 'retail',
        has_variants: type === 'variant',
        has_batches: type === 'batch',
        has_serials: type === 'serial',
        has_bom: type === 'bom',
        ...(product ? {} : { stock_quantity: Math.max(0, Number(initialStock) || 0) })
      };
      if (product) await api.updateProduct(product.id, payload);
      else await api.createProduct(payload);
      showToast(product ? 'Product updated' : 'Product created', 'success');
      onSuccess();
    } catch (err: any) {
      showToast(err.message || 'Error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-sm rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-indigo-400">
            <PackagePlus className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">{product ? 'Edit' : 'New'} Product</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2 text-xs">
          <div>
            <label className="text-slate-400">Name</label>
            <input required value={name} onChange={e => setName(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white mt-0.5" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-400">SKU</label>
              <input required value={sku} onChange={e => setSku(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white font-mono mt-0.5" />
            </div>
            <div>
              <label className="text-slate-400">Category</label>
              <select value={catId} onChange={e => setCatId(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-slate-200 mt-0.5">
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-slate-400">Barcode</label>
            <div className="flex gap-1 mt-0.5">
              <input
                value={barcode}
                onChange={e => setBarcode(e.target.value)}
                placeholder="Scan, type, or press Generate"
                className="flex-1 min-w-0 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white font-mono placeholder-slate-500"
              />
              <button
                type="button"
                onClick={generateBarcode}
                className="px-2 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-300 font-bold text-[10px] shrink-0"
              >
                Generate
              </button>
            </div>
            <p className="text-[9px] text-slate-500 mt-0.5">
              Kailangan ito para ma-scan sa cashier.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-400">Cost (₱)</label>
              <input type="number" step="0.01" min="0" value={cost} onChange={e => setCost(parseFloat(e.target.value) || 0)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white mt-0.5 font-mono" />
            </div>
            <div>
              <label className="text-slate-400">Price (₱)</label>
              <input type="number" step="0.01" min="0" value={price} onChange={e => setPrice(parseFloat(e.target.value) || 0)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white mt-0.5 font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-400">Min Alert</label>
              <input type="number" min="0" value={minStock} onChange={e => setMinStock(parseFloat(e.target.value) || 0)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white mt-0.5 font-mono" />
            </div>
            <div>
              <label className="text-slate-400">Type</label>
              <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-slate-200 mt-0.5">
                <option value="standard">Standard</option>
                <option value="batch">FEFO Batch</option>
                <option value="serial">Serial</option>
                <option value="bom">BOM</option>
              </select>
            </div>
          </div>
          {!product && (
            <div>
              <label className="text-slate-400">Initial Stock</label>
              <input type="number" min="0" step="any" value={initialStock} onChange={e => setInitialStock(parseFloat(e.target.value) || 0)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white mt-0.5 font-mono" />
            </div>
          )}
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
            <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" disabled={loading} className="px-3 py-1 rounded bg-indigo-600 text-white font-bold flex items-center gap-1">
              <Check className="w-3 h-3" /><span>{loading ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
