/**
 * Relative on purpose: Vite's dev proxy forwards `/api` to the Express server
 * on 3001, so the app works from `localhost`, a LAN IP, or a packaged build
 * without hardcoding a host or port.
 */
export const API_BASE = '/api';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers
    },
    ...options
  });

  const json = await response.json();
  if (!response.ok || json.success === false) {
    throw new Error(json.error || `HTTP error! status: ${response.status}`);
  }

  return json.data !== undefined ? json.data : json;
}

export const api = {
  // Business Profile
  getProfile: () => request<any>('/profile'),
  updateProfile: (data: any) => request<any>('/profile', { method: 'PUT', body: JSON.stringify(data) }),
  switchPreset: (presetType: string) => request<any>('/profile/preset', { method: 'POST', body: JSON.stringify({ presetType }) }),
  /** Empty the catalogue but keep store configuration (reversible via switchPreset). */
  clearInventory: () => request<{ removedProducts: number }>('/profile/clear-inventory', { method: 'POST' }),

  // Categories & Suppliers & Locations & Customers
  getCategories: () => request<any[]>('/categories'),
  createCategory: (data: any) => request<any>('/categories', { method: 'POST', body: JSON.stringify(data) }),
  getSuppliers: () => request<any[]>('/suppliers'),
  createSupplier: (data: any) => request<any>('/suppliers', { method: 'POST', body: JSON.stringify(data) }),
  getLocations: () => request<any[]>('/locations'),
  getCustomers: () => request<any[]>('/customers'),
  createCustomer: (data: any) => request<any>('/customers', { method: 'POST', body: JSON.stringify(data) }),

  // Products
  getProducts: () => request<any[]>('/products'),
  getProduct: (id: string) => request<any>(`/products/${id}`),
  createProduct: (data: any) => request<any>('/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: string, data: any) => request<any>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  adjustStock: (id: string, data: { new_quantity: number; reason: string; unit_cost?: number }) =>
    request<any>(`/products/${id}/adjust-stock`, { method: 'POST', body: JSON.stringify(data) }),
  // Soft delete - keeps sales history and stock movements intact
  deleteProduct: (id: string) => request<any>(`/products/${id}`, { method: 'DELETE' }),

  // Per-product sub-resources (POS variant picker, FEFO tracker, serials, BOM)
  getProductVariants: (id: string) => request<any[]>(`/products/${id}/variants`),
  getProductBatches: (id: string) => request<any[]>(`/products/${id}/batches`),
  getProductSerials: (id: string) => request<any[]>(`/products/${id}/serials`),
  getProductBom: (id: string) => request<any[]>(`/products/${id}/bom`),

  // Batches, Serials, Movements
  getBatches: () => request<any[]>('/products/meta/batches'),
  getSerials: () => request<any[]>('/products/meta/serials'),
  getMovements: () => request<any[]>('/products/meta/movements'),

  // Orders / POS Checkout
  getOrders: () => request<any[]>('/orders'),
  createOrder: (data: any) => request<any>('/orders', { method: 'POST', body: JSON.stringify(data) }),

  // Purchase Orders
  getPurchaseOrders: () => request<any[]>('/purchase-orders'),
  createPurchaseOrder: (data: any) => request<any>('/purchase-orders', { method: 'POST', body: JSON.stringify(data) }),
  receivePurchaseOrder: (id: string) => request<any>(`/purchase-orders/${id}/receive`, { method: 'POST' }),
  updatePurchaseOrderStatus: (id: string, status: string) =>
    request<any>(`/purchase-orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),

  // Analytics & AI
  getDashboardMetrics: () => request<any>('/analytics/dashboard'),
  // Returns { historical: [{date, units}], forecast: [{date, predicted, upper, lower}] }.
  // Product ids are TEXT in SQLite, so they are passed through untouched.
  getForecast: (productId?: string) =>
    request<any>(`/analytics/forecast${productId ? `?productId=${encodeURIComponent(productId)}` : ''}`),
  getAbcXyzMatrix: () => request<any[]>('/analytics/abc-xyz'),
  getReorderRecommendations: () => request<any[]>('/analytics/smart-reorder'),
  getMarketBasketRules: () => request<any[]>('/analytics/market-basket'),
  getAnomalies: () => request<any[]>('/analytics/anomalies'),
  // Offline market benchmarks.  Returns MarketPrice[]; each row carries its
  // `source` + `capturedAt` so callers can label figures as a dated benchmark.
  getMarketPrices: () => request<any[]>('/analytics/market-prices'),
  // `history` is the recent chat transcript, sent so the engine can resolve
  // follow-ups like "yung pangalawa?" against the table it just showed.
  askNlp: (query: string, history?: { sender: 'user' | 'assistant'; text: string; nlp?: any }[]) =>
    request<any>('/analytics/nlp-query', { method: 'POST', body: JSON.stringify({ query, history: history || [] }) }),

  /* ------------------------------------------------------------------ *
   * Barcode relay (cashier <-> phone)
   * ------------------------------------------------------------------ */
  /** Resolve a barcode/SKU against the live DB without adding anything. */
  lookupBarcode: (code: string) => request<any>(`/scan/resolve?code=${encodeURIComponent(code)}`),
  /** Phone scanner posts here; source='phone' enables the 1.5s duplicate guard. */
  submitScan: (code: string, source: string = 'phone') =>
    request<any>('/scan', { method: 'POST', body: JSON.stringify({ code, source }) }),
  getScanStatus: () => request<{ phones: number; cashiers: number; total: number }>('/scan/status'),
  /**
   * Subscribe to the relay.  Returns an unsubscribe function.
   * EventSource auto-reconnects, which is what keeps the badge green after a
   * phone briefly drops off the Wi-Fi.
   */
  subscribeScans: (
    onScan: (payload: any) => void,
    onStatus?: (status: { phones: number; cashiers: number; total: number }) => void,
    onError?: () => void
  ) => {
    const es = new EventSource(`${API_BASE}/scan/stream?role=cashier`);
    es.addEventListener('scan', (e: MessageEvent) => {
      try {
        onScan(JSON.parse(e.data));
      } catch {
        /* ignore malformed frame */
      }
    });
    if (onStatus) {
      es.addEventListener('status', (e: MessageEvent) => {
        try {
          onStatus(JSON.parse(e.data));
        } catch {
          /* ignore */
        }
      });
    }
    if (onError) es.onerror = () => onError();
    return () => es.close();
  }
};
