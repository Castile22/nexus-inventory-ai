export type BusinessType = 'retail' | 'food_beverage' | 'hardware' | 'pharmacy' | 'apparel' | 'custom';

export type UserRole = 'admin' | 'manager' | 'cashier' | 'inventory_clerk';

export interface BusinessProfile {
  id: string;
  name: string;
  type: BusinessType;
  currency: string;
  currency_symbol: string;
  tax_rate: number;
  tax_inclusive: boolean;
  low_stock_threshold: number;
  address: string;
  phone: string;
  email: string;
  receipt_header: string;
  receipt_footer: string;
  theme: 'dark' | 'light';
  holding_cost_rate: number;
  order_cost: number;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  businessType?: BusinessType;
  icon?: string;
  color?: string;
  itemCount?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  leadTimeDays: number;
  paymentTerms?: string;
  rating: number;
  notes?: string;
  productCount?: number;
}

export interface Location {
  id: string;
  name: string;
  type: 'store' | 'warehouse' | 'backroom' | 'kitchen';
  address?: string;
  isDefault: boolean;
}

export interface BatchItem {
  id: string;
  productId: string;
  batchNumber: string;
  expiryDate: string;
  manufacturedDate?: string;
  costPrice: number;
  quantity: number;
  initialQuantity: number;
  status: 'active' | 'expired' | 'depleted';
}

export interface SerialItem {
  id: string;
  productId: string;
  serialNumber: string;
  status: 'in_stock' | 'sold' | 'returned' | 'defective' | 'in_repair';
  warrantyEndDate?: string;
  notes?: string;
}

export interface BOMItem {
  id: string;
  parentProductId: string;
  ingredientProductId: string;
  ingredientName?: string;
  ingredientSku?: string;
  quantityRequired: number;
  unit: string;
  costContribution?: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  barcode: string;
  name: string;
  costPrice: number;
  sellingPrice: number;
  stockQuantity: number;
  attributes: Record<string, string>;
}
