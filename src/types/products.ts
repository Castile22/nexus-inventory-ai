import { BusinessType, ProductVariant, BatchItem, SerialItem, BOMItem, UserRole } from './models';

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  supplierId?: string;
  supplierName?: string;
  businessType: BusinessType;
  costPrice: number;
  sellingPrice: number;
  wholesalePrice?: number;
  stockQuantity: number;
  minStockLevel: number;
  maxStockLevel?: number;
  unit: string;
  locationId: string;
  locationName?: string;
  imageUrl?: string;
  isActive: boolean;
  
  hasVariants?: boolean;
  hasBatches?: boolean;
  hasSerials?: boolean;
  hasBom?: boolean;
  
  variants?: ProductVariant[];
  batches?: BatchItem[];
  serials?: SerialItem[];
  bom?: BOMItem[];
  
  customAttributes?: Record<string, any>;
  
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  loyaltyPoints: number;
  totalSpent: number;
  notes?: string;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId?: string;
  batchId?: string;
  serialNumber?: string;
  productName: string;
  sku: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  subtotal: number;
  discount: number;
  tax: number;
}

export interface Order {
  id: string;
  invoiceNumber: string;
  customerId?: string;
  customerName?: string;
  locationId: string;
  locationName?: string;
  userName: string;
  items: OrderItem[];
  totalAmount: number;
  taxAmount: number;
  discountAmount: number;
  netAmount: number;
  paymentMethod: 'cash' | 'card' | 'transfer' | 'split' | 'credit';
  amountTendered: number;
  changeAmount: number;
  status: 'completed' | 'refunded' | 'held';
  notes?: string;
  createdAt: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  productId: string;
  productName: string;
  sku: string;
  unitCost: number;
  quantityOrdered: number;
  quantityReceived: number;
  subtotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName?: string;
  locationId: string;
  locationName?: string;
  status: 'draft' | 'sent' | 'partial' | 'received' | 'cancelled';
  orderDate: string;
  expectedDeliveryDate?: string;
  items: PurchaseOrderItem[];
  totalAmount: number;
  notes?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName?: string;
  sku?: string;
  locationId: string;
  locationName?: string;
  batchId?: string;
  movementType: 'sale' | 'purchase_receipt' | 'adjustment' | 'transfer_in' | 'transfer_out' | 'waste_spoilage' | 'return';
  quantityDelta: number;
  previousQuantity: number;
  newQuantity: number;
  unitCost: number;
  referenceId?: string;
  reason?: string;
  createdBy: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  username: string;
  pinCode: string;
  role: UserRole;
  isActive: boolean;
}

export interface AuditLog {
  id: string;
  action: string;
  module: string;
  entityId?: string;
  userName: string;
  details?: string;
  createdAt: string;
}
