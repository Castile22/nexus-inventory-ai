import React from 'react';
import { ShoppingCart, Trash2, Plus, Minus, CreditCard, Tag, ScanLine, ChevronDown } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface Props {
  onOpenPayment: () => void;
  /** Present when the cart is shown as a bottom sheet on a portrait tablet. */
  onClose?: () => void;
  /** Bigger hit targets for finger input. */
  touchMode?: boolean;
}

/**
 * Cashier cart panel.
 *
 * Bigger hit targets than the admin PosCart - this is the surface the cashier
 * touches hundreds of times a shift, and it owns the full column height rather
 * than floating inside a scrolling page.
 */
export const CashierCart: React.FC<Props> = ({ onOpenPayment, onClose, touchMode = false }) => {
  const {
    cart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    formatCurrency,
    discountRate,
    setDiscountRate,
    profile
  } = useApp();

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discountAmount = (subtotal * discountRate) / 100;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const taxRate = profile?.tax_rate || 8.5;
  const taxAmount = (taxableSubtotal * taxRate) / 100;
  const netTotal = taxableSubtotal + taxAmount;
  const itemCount = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="h-full flex flex-col bg-slate-900 border-l border-slate-800">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-indigo-400" />
          <h2 className="text-base font-bold text-white">Order</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono text-xs font-bold">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
        </div>
        {cart.length > 0 && (
          <button
            onClick={clearCart}
            className="text-slate-400 hover:text-rose-400 text-xs flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-rose-500/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
        {onClose && (
          <button
            onClick={onClose}
            className="ml-1 w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
            aria-label="Hide order"
            title="Hide order"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Lines */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 p-6 text-center">
            <ScanLine className="w-12 h-12 mb-3 text-slate-700" />
            <p className="text-sm font-semibold text-slate-400">Walang laman ang cart</p>
            <p className="text-xs text-slate-500 mt-1">
              I-scan ang barcode o i-tap ang produkto
            </p>
          </div>
        ) : (
          cart.map(item => (
            <div
              key={`${item.productId}-${item.variantId || 'v0'}`}
              className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white leading-tight">{item.productName}</p>
                  {item.variantName && (
                    <p className="text-[11px] text-indigo-400 font-medium">{item.variantName}</p>
                  )}
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {formatCurrency(item.unitPrice)} each
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-white font-mono">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </p>
                </div>
              </div>

              {/* Quantity stepper - 36px targets for touch */}
              <div className="flex items-center justify-between mt-2.5">
                <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-xl p-1">
                  <button
                    onClick={() =>
                      item.quantity > 1
                        ? updateCartQuantity(item.productId, item.quantity - 1, item.variantId)
                        : removeFromCart(item.productId, item.variantId)
                    }
                    className={`flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 active:scale-95 transition ${
                      touchMode ? 'w-11 h-11' : 'w-9 h-9'
                    }`}
                    aria-label="Bawasan"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-9 text-center font-mono font-bold text-sm text-white">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateCartQuantity(item.productId, item.quantity + 1, item.variantId)}
                    disabled={item.quantity >= item.maxStock}
                    className={`flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition ${
                      touchMode ? 'w-11 h-11' : 'w-9 h-9'
                    }`}
                    aria-label="Dagdagan"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => removeFromCart(item.productId, item.variantId)}
                  className="p-2.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  aria-label="Remove line"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Totals + checkout */}
      <div className="p-3 bg-slate-950/70 border-t border-slate-800 space-y-2.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-[11px] text-slate-400 mr-1">Discount:</span>
          {[0, 5, 10, 15, 20].map(rate => (
            <button
              key={rate}
              onClick={() => setDiscountRate(rate)}
              className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                discountRate === rate
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {rate}%
            </button>
          ))}
        </div>

        <div className="space-y-1 text-sm text-slate-400">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="text-slate-200 font-mono">{formatCurrency(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>Discount</span>
              <span className="font-mono">-{formatCurrency(discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Tax ({taxRate}%)</span>
            <span className="text-slate-200 font-mono">{formatCurrency(taxAmount)}</span>
          </div>
          <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-800">
            <span className="font-bold text-white text-base">TOTAL</span>
            <span className="text-indigo-400 font-mono text-2xl font-bold">
              {formatCurrency(netTotal)}
            </span>
          </div>
        </div>

        <button
          disabled={cart.length === 0}
          onClick={onOpenPayment}
          className={`w-full rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition ${
            touchMode ? 'py-5 text-lg' : 'py-4 text-base'
          }`}
        >
          <CreditCard className="w-5 h-5" />
          <span>CHECKOUT</span>
          <span className="font-mono text-sm opacity-80">{formatCurrency(netTotal)}</span>
        </button>
      </div>
    </div>
  );
};
