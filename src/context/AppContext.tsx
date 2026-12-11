import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { BusinessProfile } from '../types';
import { api } from '../services/api';

/**
 * A cart line is keyed by (productId, variantId) rather than by array index.
 * The POS components look lines up by product id, and the checkout payload
 * is built straight from these fields, so the shape mirrors what the order
 * API expects.
 */
export interface CartItem {
  productId: string;
  variantId?: string;
  productName: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  /**
   * Stock available for this line when it was added (variant stock when a
   * variant was picked, else the product's own count).  The +/- controls and
   * addToCart stop at this ceiling so the till cannot build a cart the
   * backend will reject as overselling.  BOM items are exempt: they are
   * assembled on demand from components.
   */
  maxStock: number;
  selectedBatchId?: string;
  selectedSerialNumber?: string;
}

export interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

interface AppContextType {
  profile: BusinessProfile | null;
  setProfile: (profile: BusinessProfile | null) => void;
  /** Active industry preset id, e.g. 'retail' | 'fb' | 'hardware'. */
  industry: string;
  setIndustryPreset: (preset: string) => Promise<void>;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isNlpDrawerOpen: boolean;
  setIsNlpDrawerOpen: (open: boolean) => void;
  cart: CartItem[];
  addToCart: (product: any, variant?: any) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  updateCartQuantity: (productId: string, quantity: number, variantId?: string) => void;
  updateCartDiscount: (index: number, discount: number) => void;
  clearCart: () => void;
  /** Order-level discount as a percentage (0-100). */
  discountRate: number;
  setDiscountRate: (rate: number) => void;
  notifications: ToastNotification[];
  notify: (notification: Omit<ToastNotification, 'id'>) => void;
  /** Convenience wrapper over `notify` used by every view. */
  showToast: (message: string, type?: ToastNotification['type']) => void;
  removeNotification: (id: string) => void;
  refreshData: () => void;
  /** Alias for `refreshData`. */
  triggerRefresh: () => void;
  refreshCounter: number;
  formatCurrency: (amount: number) => string;
  loadProfile: () => Promise<void>;
  switchBusinessPreset: (type: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isNlpDrawerOpen, setIsNlpDrawerOpen] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [notifications, setNotifications] = useState<ToastNotification[]>([]);
  const [refreshCounter, setRefreshCounter] = useState<number>(0);
  const [discountRate, setDiscountRate] = useState<number>(0);

  const refreshData = () => {
    setRefreshCounter(prev => prev + 1);
  };

  const loadProfile = async () => {
    try {
      const data = await api.getProfile();
      setProfile(data);
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [refreshCounter]);

  const notify = (notif: Omit<ToastNotification, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random()}`;
    const newNotif = { ...notif, id };
    setNotifications(prev => [...prev, newNotif]);
    setTimeout(() => {
      removeNotification(id);
    }, 4500);
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const showToast = (message: string, type: ToastNotification['type'] = 'info') => {
    notify({
      type,
      title: type === 'error' ? 'Error' : type === 'success' ? 'Success' : 'Notification',
      message
    });
  };

  const triggerRefresh = refreshData;

  const addToCart = (product: any, variant?: any) => {
    const variantId: string | undefined = variant?.id;
    // BOM products are assembled on demand from components, so their own
    // finished-goods counter may be zero while the item stays sellable.
    const isBom = !!product.has_bom || product.tracking_type === 'bom';
    const maxStock = isBom
      ? Number.MAX_SAFE_INTEGER
      : Math.max(0, Number(variant ? variant.stock_quantity : product.stock_quantity) || 0);

    if (maxStock <= 0) {
      notify({ type: 'error', title: 'Out of Stock', message: `${product.name} is out of stock.` });
      return;
    }

    const existing = cart.find(item => item.productId === product.id && item.variantId === variantId);
    if (existing) {
      if (existing.quantity + 1 > existing.maxStock) {
        notify({ type: 'warning', title: 'Stock Limit', message: `Only ${existing.maxStock} in stock for ${product.name}.` });
        return;
      }
      setCart(prev => prev.map(item =>
        item.productId === product.id && item.variantId === variantId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ));
    } else {
      const price =
        variant?.selling_price !== undefined
          ? Number(variant.selling_price)
          : Number(product.selling_price);

      setCart(prev => [
        ...prev,
        {
          productId: product.id,
          variantId,
          productName: product.name,
          variantName: variant?.name,
          quantity: 1,
          unitPrice: price,
          discount: 0,
          maxStock
        }
      ]);
    }
    notify({
      type: 'info',
      title: 'Cart Updated',
      message: `Added ${product.name} to POS cart.`
    });
  };

  /** Looks a line up by (productId, variantId) rather than by array index. */
  const removeFromCart = (productId: string, variantId?: string) => {
    setCart(prev => prev.filter(item => !(item.productId === productId && item.variantId === variantId)));
  };

  const updateCartQuantity = (productId: string, quantity: number, variantId?: string) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    const line = cart.find(item => item.productId === productId && item.variantId === variantId);
    // The +/- controls cannot exceed the stock that was on hand when the
    // line was added; the backend re-validates at checkout anyway.
    const capped = line ? Math.min(quantity, line.maxStock) : quantity;
    if (line && quantity > line.maxStock) {
      notify({ type: 'warning', title: 'Stock Limit', message: `Only ${line.maxStock} in stock for ${line.productName}.` });
    }
    setCart(prev =>
      prev.map(item =>
        item.productId === productId && item.variantId === variantId
          ? { ...item, quantity: capped }
          : item
      )
    );
  };

  const updateCartDiscount = (index: number, discount: number) => {
    setCart(prev =>
      prev.map((item, i) =>
        i === index ? { ...item, discount: Math.max(0, discount) } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
    // A cleared cart starts a new order, so the order-level discount must not carry over.
    setDiscountRate(0);
  };

  const formatCurrency = (amount: number) => {
    // Peso-first: profile carries the symbol, and PH formatting adds
    // thousands separators (e.g. ₱1,234.56) the way receipts show it.
    const symbol = profile?.currency_symbol || '₱';
    return `${symbol}${(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const switchBusinessPreset = async (type: string) => {
    try {
      await api.switchPreset(type);
      await loadProfile();
      refreshData();
      notify({
        type: 'success',
        title: 'Preset Switched',
        message: `Successfully loaded demo dataset for ${type.toUpperCase()} industry.`
      });
    } catch (err: any) {
      notify({
        type: 'error',
        title: 'Error Switching Preset',
        message: err.message
      });
    }
  };

  // Declared after switchBusinessPreset: it forwards straight to that function.
  const setIndustryPreset = switchBusinessPreset;
  const industry = profile?.type || '';

  return (
    <AppContext.Provider
      value={{
        profile,
        setProfile,
        industry,
        setIndustryPreset,
        activeTab,
        setActiveTab,
        isNlpDrawerOpen,
        setIsNlpDrawerOpen,
        cart,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        updateCartDiscount,
        clearCart,
        discountRate,
        setDiscountRate,
        notifications,
        notify,
        showToast,
        removeNotification,
        refreshData,
        triggerRefresh,
        refreshCounter,
        formatCurrency,
        loadProfile,
        switchBusinessPreset
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
