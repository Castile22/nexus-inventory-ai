import React, { useState, useRef } from 'react';
import { DollarSign, CreditCard, QrCode, X, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  /** Order breakdown, rendered above the tender controls. */
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  netTotal: number;
  customers: any[];
  onClose: () => void;
  onSubmit: (payload: { paymentMethod: string; amountTendered: number; customerId?: string; notes?: string }) => Promise<void>;
}

export const PosPaymentModal: React.FC<Props> = ({ subtotal, discountAmount, taxAmount, netTotal, customers, onClose, onSubmit }) => {
  const { formatCurrency } = useApp();
  const [method, setMethod] = useState<'cash' | 'card' | 'transfer'>('cash');
  const [tendered, setTendered] = useState<number>(Math.ceil(netTotal));
  // Customer ids are TEXT in SQLite (e.g. 'cust_1'), so they stay strings all
  // the way through - coercing them with Number() produced NaN -> JSON null.
  const [selectedCustomer, setSelectedCustomer] = useState<string | undefined>();
  const [notes, setNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  // A ref closes the double-click window that state alone cannot: two rapid
  // clicks could both fire before React re-rendered the disabled button.
  const processingRef = useRef(false);

  const change = Math.max(0, (tendered || 0) - netTotal);

  const handlePay = async () => {
    if (processingRef.current) return;
    if (method === 'cash' && tendered < netTotal) {
      alert('Tendered amount is less than total.');
      return;
    }
    processingRef.current = true;
    try {
      setIsProcessing(true);
      await onSubmit({
        paymentMethod: method,
        amountTendered: method === 'cash' ? Number(tendered) : netTotal,
        customerId: selectedCustomer,
        notes: notes || undefined
      });
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div><h3 className="text-sm font-bold text-white">Complete Transaction</h3><p className="text-xs text-slate-400">Payment & Tender Collection</p></div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 space-y-3.5">
          <div className="bg-indigo-950/40 border border-indigo-500/20 rounded-xl p-3 flex items-center justify-between">
            <span className="text-xs text-slate-300">Total Payable</span>
            <span className="text-xl font-bold text-white">{formatCurrency(netTotal)}</span>
          </div>

          <div className="space-y-1 text-xs font-mono px-1 pb-1 text-slate-400">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-400"><span>Discount</span><span>-{formatCurrency(discountAmount)}</span></div>
            )}
            <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(taxAmount)}</span></div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['cash', 'card', 'transfer'] as const).map(m => (
              <button key={m} onClick={() => setMethod(m)} className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-semibold uppercase ${method === m ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'bg-slate-800/60 border-slate-700 text-slate-400'}`}>
                {m === 'cash' ? <DollarSign className="w-4 h-4" /> : m === 'card' ? <CreditCard className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
                <span>{m}</span>
              </button>
            ))}
          </div>

          {method === 'cash' && (
            <div className="space-y-2 bg-slate-800/40 p-3 rounded-xl border border-slate-800">
              <label className="text-xs text-slate-400">Amount Tendered</label>
              <input type="number" step="0.01" value={tendered} onChange={e => setTendered(parseFloat(e.target.value) || 0)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono text-base font-bold focus:outline-none focus:border-indigo-500" />
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setTendered(netTotal)} className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[10px] border border-slate-700">Exact</button>
                {[10, 20, 50, 100].map(amt => (
                  <button key={amt} type="button" onClick={() => setTendered(amt)} className="px-2 py-1 rounded bg-slate-800 text-indigo-300 text-[10px] border border-slate-700">₱{amt}</button>
                ))}
              </div>
              <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-700/50">
                <span className="text-slate-400">Change Due:</span><span className="font-bold text-emerald-400">{formatCurrency(change)}</span>
              </div>
            </div>
          )}

          <div>
            <label className="text-xs text-slate-400 block mb-1">Customer (Optional)</label>
            <select value={selectedCustomer || ''} onChange={e => setSelectedCustomer(e.target.value || undefined)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
              <option value="">Walk-in Customer</option>
              {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} ({c.phone || c.email || 'Customer'})</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Notes / Reference</label>
            <input type="text" placeholder="Table # / special instructions" value={notes} onChange={e => setNotes(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200" />
          </div>
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
          <button onClick={onClose} className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold">Cancel</button>
          <button onClick={handlePay} disabled={isProcessing} className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30">
            <Check className="w-4 h-4" /><span>{isProcessing ? 'Processing...' : `Pay ${formatCurrency(netTotal)}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
