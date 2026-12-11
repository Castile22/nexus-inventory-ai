import React, { useEffect, useState } from 'react';
import { X, Layers, Clock, Hash } from 'lucide-react';
import { api } from '../../services/api';

interface Props {
  product: any;
  onClose: () => void;
}

export const BatchSerialModal: React.FC<Props> = ({ product, onClose }) => {
  const [batches, setBatches] = useState<any[]>([]);
  const [serials, setSerials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        if (product.tracking_type === 'batch') {
          const res = await api.getProductBatches(product.id);
          setBatches(res);
        } else if (product.tracking_type === 'serial') {
          const res = await api.getProductSerials(product.id);
          setSerials(res);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [product]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              {product.tracking_type === 'batch' ? <Clock className="w-4 h-4 text-rose-400" /> : <Hash className="w-4 h-4 text-sky-400" />}
              <h3 className="text-sm font-bold text-white">
                {product.tracking_type === 'batch' ? 'FEFO Batch / Expiry Tracker' : 'Unique Serial Numbers'}
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{product.name} (SKU: {product.sku})</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2 flex-1">
          {loading ? (
            <p className="text-xs text-slate-400 text-center py-4">Loading data...</p>
          ) : product.tracking_type === 'batch' ? (
            batches.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No active batches recorded.</p>
            ) : (
              batches.map(b => {
                const days = Math.ceil((new Date(b.expiry_date).getTime() - Date.now()) / 86400000);
                return (
                  <div key={b.id} className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white font-mono">Lot: {b.batch_number}</p>
                      <p className="text-[10px] text-slate-400">Mfg: {b.manufacturing_date || 'N/A'} • Exp: {b.expiry_date}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-white">{b.quantity} {product.unit}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${days <= 7 ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-emerald-500/20 text-emerald-400'}`}>
                        {days <= 0 ? 'EXPIRED' : `${days}d left`}
                      </span>
                    </div>
                  </div>
                );
              })
            )
          ) : serials.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">No serial numbers logged.</p>
          ) : (
            serials.map(s => (
              <div key={s.id} className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono font-bold text-white">{s.serial_number}</p>
                  <p className="text-[10px] text-slate-400">{s.warranty_expiry ? `Warranty until: ${s.warranty_expiry}` : 'No warranty'}</p>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${s.status === 'in_stock' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}>
                  {s.status.toUpperCase()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
