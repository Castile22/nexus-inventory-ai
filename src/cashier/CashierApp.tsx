import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { NotificationToast } from '../components/layout/NotificationToast';
import { PosPaymentModal } from '../components/pos/PosPaymentModal';
import { ThermalReceiptModal } from '../components/pos/ThermalReceiptModal';
import { VariantSelectModal } from '../components/pos/VariantSelectModal';
import { BarcodeScannerModal } from '../components/pos/BarcodeScannerModal';
import { CrossSellStrip } from '../components/pos/CrossSellStrip';
import { CashierHeader } from './CashierHeader';
import { CashierScanBar } from './CashierScanBar';
import { CashierProductGrid } from './CashierProductGrid';
import { CashierCart } from './CashierCart';
import { CashierExitModal } from './CashierExitModal';
import { LabelSheetModal } from './LabelSheetModal';
import { ChevronUp, ShoppingCart } from 'lucide-react';

interface ConnState {
  phones: number;
  cashiers: number;
  total: number;
}

/**
 * Cashier shell.
 *
 * Responsive by breakpoint, not by device sniffing:
 *  - >= 1024px (landscape tablet / laptop): catalogue + docked order panel.
 *  - < 1024px (portrait tablet, phone): catalogue full width, order panel is a
 *    bottom sheet with a persistent total bar, so the grid never gets squashed.
 *
 * Touch mode is decided by `pointer: coarse`, which is what actually matters:
 * no autofocus (no forced keyboard), 44px+ targets, no hover dependency.
 */
export const CashierApp: React.FC = () => {
  const {
    cart,
    addToCart,
    clearCart,
    discountRate,
    profile,
    formatCurrency,
    showToast,
    refreshCounter,
    triggerRefresh
  } = useApp();

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);

  const [flash, setFlash] = useState<'idle' | 'ok' | 'err'>('idle');
  const [conn, setConn] = useState<ConnState>({ phones: 0, cashiers: 0, total: 0 });

  const [isWide, setIsWide] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  const [isTouch, setIsTouch] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches : false
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [showExit, setShowExit] = useState(false);

  const [selectedProductForVariant, setSelectedProductForVariant] = useState<any | null>(null);
  const [productVariants, setProductVariants] = useState<any[]>([]);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<any | null>(null);

  const productsRef = useRef<any[]>([]);
  productsRef.current = products;

  useEffect(() => {
    const previous = document.title;
    document.title = `${profile?.name || 'Nexus Store'} · Cashier`;
    return () => {
      document.title = previous;
    };
  }, [profile?.name]);

  /* ------------------------------ data ---------------------------------- */
  const loadData = useCallback(async () => {
    try {
      const [prods, cats, custs] = await Promise.all([
        api.getProducts(),
        api.getCategories(),
        api.getCustomers()
      ]);
      setProducts(prods);
      setCategories(cats);
      setCustomers(custs);
    } catch (err) {
      console.error('[cashier] failed to load catalogue:', err);
    }
  }, []);

  const loadRules = useCallback(async () => {
    try {
      const rows = await api.getMarketBasketRules();
      setRules(Array.isArray(rows) ? rows : []);
    } catch {
      // Analytics is optional at the till; no rules just means no AI strip.
      setRules([]);
    }
  }, []);

  useEffect(() => {
    loadData();
    loadRules();
  }, [loadData, loadRules, refreshCounter]);

  // The cashier usually runs in its own tab, so context refreshes do not reach
  // it.  Poll gently while visible: products added in Inventory show up without
  // a reload, and stock numbers never go stale mid-demo.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') loadData();
    }, 5000);
    return () => clearInterval(id);
  }, [loadData]);

  // Breakpoint + pointer-mode listeners.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const touch = window.matchMedia('(pointer: coarse)');
    const onWide = () => setIsWide(wide.matches);
    const onTouch = () => setIsTouch(touch.matches);
    wide.addEventListener('change', onWide);
    touch.addEventListener('change', onTouch);
    return () => {
      wide.removeEventListener('change', onWide);
      touch.removeEventListener('change', onTouch);
    };
  }, []);

  // Close the bottom sheet once the screen is wide enough to dock the cart.
  useEffect(() => {
    if (isWide) setCartOpen(false);
  }, [isWide]);

  /* --------------------------- scan handling ---------------------------- */
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useCallback((kind: 'ok' | 'err') => {
    setFlash(kind);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash('idle'), 900);
  }, []);

  const handleSelectProduct = useCallback(
    async (product: any) => {
      if (!product) return;
      try {
        const variants = await api.getProductVariants(product.id);
        if (variants && variants.length > 0) {
          setSelectedProductForVariant(product);
          setProductVariants(variants);
        } else {
          addToCart(product);
        }
      } catch {
        addToCart(product);
      }
    },
    [addToCart]
  );

  /** Apply a server-resolved scan.  Refetches once if the product is new. */
  const applyScan = useCallback(
    async (payload: any) => {
      const find = () => productsRef.current.find(p => p.id === payload.productId);
      let product = find();

      if (!product) {
        await loadData();
        product = productsRef.current.find(p => p.id === payload.productId);
      }

      if (!product) {
        pulse('err');
        showToast(`Na-scan ang "${payload.code}" pero wala na sa inventory.`, 'error');
        return;
      }

      if (payload.variantId) {
        // The scanned code belonged to a variant, so add that exact variant
        // instead of opening the picker again.
        addToCart(product, {
          id: payload.variantId,
          name: payload.variantName,
          selling_price: payload.price,
          stock_quantity: payload.stock
        });
        return;
      }

      await handleSelectProduct(product);
    },
    [addToCart, handleSelectProduct, loadData, pulse, showToast]
  );

  /** Manual / keyboard-wedge entry: resolve locally first, then ask the server. */
  const handleBarcode = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code) return;

      const lower = code.toLowerCase();
      const local = productsRef.current.find(
        p =>
          String(p.barcode || '').trim() === code ||
          String(p.sku || '').trim().toLowerCase() === lower
      );

      if (local) {
        pulse('ok');
        await handleSelectProduct(local);
        return;
      }

      try {
        const payload = await api.lookupBarcode(code);
        if (payload?.found) {
          pulse('ok');
          await applyScan(payload);
        } else {
          pulse('err');
          showToast(`Walang produkto para sa "${code}".`, 'error');
        }
      } catch (err: any) {
        pulse('err');
        showToast(err?.message || 'Scan lookup failed.', 'error');
      }
    },
    [applyScan, handleSelectProduct, pulse, showToast]
  );

  // SSE subscription.  Kept alive for the whole session; EventSource
  // reconnects itself, so a dropped phone does not need a page refresh.
  const liveRef = useRef({ applyScan, pulse, showToast });
  liveRef.current = { applyScan, pulse, showToast };

  useEffect(() => {
    const unsubscribe = api.subscribeScans(
      payload => {
        if (!payload?.found) {
          liveRef.current.pulse('err');
          liveRef.current.showToast(`Phone scanned "${payload?.code}" - no match.`, 'error');
          return;
        }
        liveRef.current
          .applyScan(payload)
          .then(() => liveRef.current.pulse('ok'))
          .catch(() => liveRef.current.pulse('err'));
      },
      status => setConn(status),
      () => setConn({ phones: 0, cashiers: 1, total: 1 })
    );
    return unsubscribe;
  }, []);

  /* ----------------------------- checkout -------------------------------- */
  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discountAmount = (subtotal * discountRate) / 100;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const taxRate = profile?.tax_rate || 8.5;
  const taxAmount = (taxableSubtotal * taxRate) / 100;
  const netTotal = taxableSubtotal + taxAmount;
  const itemCount = cart.reduce((s, i) => s + i.quantity, 0);

  const handleCheckoutSubmit = async (payload: {
    paymentMethod: string;
    amountTendered: number;
    customerId?: string;
    notes?: string;
  }) => {
    try {
      const orderPayload = {
        customer_id: payload.customerId,
        payment_method: payload.paymentMethod,
        discount_amount: discountAmount,
        notes: payload.notes,
        amount_tendered: payload.amountTendered,
        items: cart.map(i => ({
          product_id: i.productId,
          variant_id: i.variantId,
          batch_id: i.selectedBatchId,
          serial_number: i.selectedSerialNumber,
          variant_name: i.variantName,
          quantity: i.quantity,
          unit_price: i.unitPrice,
          discount: i.discount
        }))
      };

      const result = await api.createOrder(orderPayload);
      setIsPaymentOpen(false);
      setCartOpen(false);
      clearCart();
      triggerRefresh();
      await loadData();
      await loadRules();
      setCompletedOrder(result.order);
      showToast('Order completed and stock reconciled!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Transaction failed', 'error');
    }
  };

  const openPayment = () => {
    if (cart.length === 0) return;
    setIsPaymentOpen(true);
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-slate-950 text-slate-100 overflow-hidden select-none">
      <CashierHeader
        phoneOnline={conn.phones > 0}
        scanners={conn.phones}
        onExit={() => setShowExit(true)}
      />

      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <CashierScanBar
            onScanBarcode={handleBarcode}
            onOpenCamera={() => setShowCamera(true)}
            onOpenLabels={() => setShowLabels(true)}
            flash={flash}
            touchMode={isTouch}
          />

          <div className="flex-1 min-h-0">
            <CashierProductGrid
              products={products}
              categories={categories}
              onSelectProduct={handleSelectProduct}
            />
          </div>

          <CrossSellStrip products={products} rules={rules} cart={cart} onAdd={handleSelectProduct} />
        </div>

        {/* Docked order panel - landscape tablet / laptop */}
        {isWide && (
          <aside className="w-[340px] xl:w-[400px] shrink-0 min-h-0">
            <CashierCart onOpenPayment={openPayment} touchMode={isTouch} />
          </aside>
        )}
      </div>

      {/* Persistent total bar - portrait tablet / phone */}
      {!isWide && (
        <button
          onClick={() => setCartOpen(true)}
          className="shrink-0 mx-3 mb-3 mt-1 h-16 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white flex items-center gap-3 px-4 shadow-lg shadow-indigo-600/25 transition"
        >
          <div className="relative">
            <ShoppingCart className="w-6 h-6" />
            {itemCount > 0 && (
              <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-indigo-700 text-[10px] font-bold flex items-center justify-center">
                {itemCount}
              </span>
            )}
          </div>
          <div className="text-left leading-tight">
            <p className="text-sm font-bold">
              {itemCount === 0 ? 'Walang laman ang order' : `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
            </p>
            <p className="text-[11px] text-indigo-200">I-tap para tingnan ang order</p>
          </div>
          <span className="ml-auto font-mono text-lg font-bold">{formatCurrency(netTotal)}</span>
          <ChevronUp className="w-5 h-5 opacity-80" />
        </button>
      )}

      {/* Order sheet - portrait tablet / phone */}
      {!isWide && cartOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="h-[86dvh] rounded-t-3xl overflow-hidden bg-slate-900 border-t border-slate-700 shadow-2xl animate-sheet-up"
            onClick={e => e.stopPropagation()}
          >
            <CashierCart
              onOpenPayment={openPayment}
              onClose={() => setCartOpen(false)}
              touchMode
            />
          </div>
        </div>
      )}

      {/* Modals */}
      {selectedProductForVariant && (
        <VariantSelectModal
          product={selectedProductForVariant}
          variants={productVariants}
          onClose={() => setSelectedProductForVariant(null)}
          onSelectVariant={variant => {
            addToCart(selectedProductForVariant, variant);
            setSelectedProductForVariant(null);
          }}
        />
      )}

      {isPaymentOpen && (
        <PosPaymentModal
          subtotal={subtotal}
          taxAmount={taxAmount}
          discountAmount={discountAmount}
          netTotal={netTotal}
          customers={customers}
          onClose={() => setIsPaymentOpen(false)}
          onSubmit={handleCheckoutSubmit}
        />
      )}

      {completedOrder && (
        <ThermalReceiptModal
          orderData={completedOrder}
          onClose={() => setCompletedOrder(null)}
          hidePrint
        />
      )}

      {showCamera && (
        <BarcodeScannerModal onScan={handleBarcode} onClose={() => setShowCamera(false)} />
      )}

      {showLabels && <LabelSheetModal products={products} onClose={() => setShowLabels(false)} />}

      {showExit && (
        <CashierExitModal
          onClose={() => setShowExit(false)}
          onSuccess={() => {
            window.location.href = '/';
          }}
        />
      )}

      <NotificationToast />
    </div>
  );
};
