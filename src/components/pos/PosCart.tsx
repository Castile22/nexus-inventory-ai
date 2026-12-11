import React from 'react';
import { ShoppingCart, Trash2, Plus, Minus, CreditCard, Tag } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  onOpenPayment: () => void;
}

export const PosCart: React.FC<Props> = ({ onOpenPayment }) => {
  const { cart, removeFromCart, updateCartQuantity, clearCart, formatCurrency, discountRate, setDiscountRate, profile } = useApp();

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discountAmount = (subtotal * discountRate) / 100;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const taxRate = profile?.tax_rate || 8.5;
  const taxAmount = (taxableSubtotal * taxRate) / 100;
  const netTotal = taxableSubtotal + taxAmount;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-[calc(100vh-8.5rem)] sticky top-20 shadow-xl overflow-hidden">
      <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-bold text-white">Current Order</h2>
          <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono text-[10px] font-bold">
            {cart.reduce((s, i) => s + i.quantity, 0)} items
          </span>
        </div>
        {cart.length > 0 && (
          <button onClick={clearCart} className="text-slate-400 hover:text-rose-400 text-xs flex items-center gap-1">
            <Trash2 className="w-3.5 h-3.5" /><span>Clear</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 p-4 text-center">
            <ShoppingCart className="w-8 h-8 mb-2 text-slate-600" />
            <p className="text-xs font-semibold text-slate-400">Cart is empty</p>
            <p className="text-[10px] text-slate-500">Scan or select items</p>
          </div>
        ) : (
          cart.map(item => (
            <div key={`${item.productId}-${item.variantId || 'v0'}`} className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">{item.productName}</p>
                {item.variantName && <p className="text-[10px] text-indigo-400 font-medium">{item.variantName}</p>}
                <p className="text-[10px] text-slate-400 font-mono">{formatCurrency(item.unitPrice)} ea</p>
              </div>
              <div className="flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-lg p-1">
                <button onClick={() => item.quantity > 1 ? updateCartQuantity(item.productId, item.quantity - 1, item.variantId) : removeFromCart(item.productId, item.variantId)} className="w-5 h-5 flex items-center justify-center rounded bg-slate-800 text-slate-300"><Minus className="w-3 h-3" /></button>
                <span className="w-6 text-center font-mono font-bold text-xs text-white">{item.quantity}</span>
                <button onClick={() => updateCartQuantity(item.productId, item.quantity + 1, item.variantId)} disabled={item.quantity >= item.maxStock} className="w-5 h-5 flex items-center justify-center rounded bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed"><Plus className="w-3 h-3" /></button>
              </div>
              <div className="text-right shrink-0 min-w-[45px]">
                <p className="text-xs font-bold text-white">{formatCurrency(item.unitPrice * item.quantity)}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-3 bg-slate-950/70 border-t border-slate-800 space-y-2">
        <div className="flex items-center gap-1">
          <Tag className="w-3 h-3 text-slate-400 shrink-0" /><span className="text-[10px] text-slate-400">Disc:</span>
          {[0, 5, 10, 15, 20].map(rate => (
            <button key={rate} onClick={() => setDiscountRate(rate)} className={`px-2 py-0.5 rounded text-[10px] font-bold border ${discountRate === rate ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>{rate}%</button>
          ))}
        </div>
        <div className="space-y-0.5 text-xs text-slate-400">
          <div className="flex justify-between"><span>Subtotal:</span><span className="text-slate-200">{formatCurrency(subtotal)}</span></div>
          {discountAmount > 0 && <div className="flex justify-between text-emerald-400"><span>Discount:</span><span>-{formatCurrency(discountAmount)}</span></div>}
          <div className="flex justify-between"><span>Tax ({taxRate}%):</span><span className="text-slate-200">{formatCurrency(taxAmount)}</span></div>
          <div className="flex justify-between font-bold text-sm text-white pt-1 border-t border-slate-800">
            <span>Total:</span><span className="text-indigo-400 font-mono text-base">{formatCurrency(netTotal)}</span>
          </div>
        </div>
        <button disabled={cart.length === 0} onClick={onOpenPayment} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg">
          <CreditCard className="w-4 h-4" /><span>Checkout ({formatCurrency(netTotal)})</span>
        </button>
      </div>
    </div>
  );
};
