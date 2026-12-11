import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { PosProductGrid } from './PosProductGrid';
import { PosCart } from './PosCart';
import { PosPaymentModal } from './PosPaymentModal';
import { ThermalReceiptModal } from './ThermalReceiptModal';
import { VariantSelectModal } from './VariantSelectModal';

export const POSView: React.FC = () => {
  const { cart, addToCart, clearCart, discountRate, profile, refreshCounter, triggerRefresh, showToast } = useApp();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedProductForVariant, setSelectedProductForVariant] = useState<any | null>(null);
  const [productVariants, setProductVariants] = useState<any[]>([]);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<any | null>(null);

  useEffect(() => {
    async function loadData() {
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
        console.error('Failed to load POS data:', err);
      }
    }
    loadData();
    // refreshCounter lets a completed checkout (or an inventory change made
    // in another view) reload the grid so stock numbers never go stale.
  }, [refreshCounter]);

  const handleSelectProduct = async (product: any) => {
    try {
      const variants = await api.getProductVariants(product.id);
      if (variants && variants.length > 0) {
        setSelectedProductForVariant(product);
        setProductVariants(variants);
      } else {
        addToCart(product);
        showToast(`Added ${product.name} to order`, 'info');
      }
    } catch {
      addToCart(product);
      showToast(`Added ${product.name} to order`, 'info');
    }
  };

  const handleSelectVariant = (variant: any) => {
    if (!selectedProductForVariant) return;
    addToCart(selectedProductForVariant, variant);
    showToast(`Added ${selectedProductForVariant.name} (${variant.name})`, 'info');
    setSelectedProductForVariant(null);
  };

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discountAmount = (subtotal * discountRate) / 100;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const taxRate = profile?.tax_rate || 8.5;
  const taxAmount = (taxableSubtotal * taxRate) / 100;
  const netTotal = taxableSubtotal + taxAmount;

  const handleCheckoutSubmit = async (payload: {
    paymentMethod: string;
    amountTendered: number;
    customerId?: string;
    notes?: string;
  }) => {
    try {
      // POST /api/orders reads snake_case fields, and processOrderDeduction
      // looks each line up by `product_id` - sending camelCase here made
      // every checkout fail with "Product not found: undefined".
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
      clearCart();
      triggerRefresh();
      setCompletedOrder(result.order);
      showToast('Order completed and stock reconciled!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Transaction failed', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-12">
      {/* Product Catalog Column */}
      <div className="lg:col-span-8">
        <PosProductGrid
          products={products}
          categories={categories}
          onSelectProduct={handleSelectProduct}
        />
      </div>

      {/* POS Cart Summary Column */}
      <div className="lg:col-span-4">
        <PosCart onOpenPayment={() => setIsPaymentOpen(true)} />
      </div>

      {/* Variant Selector Modal */}
      {selectedProductForVariant && (
        <VariantSelectModal
          product={selectedProductForVariant}
          variants={productVariants}
          onClose={() => setSelectedProductForVariant(null)}
          onSelectVariant={handleSelectVariant}
        />
      )}

      {/* Payment Tender Modal */}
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

      {/* Thermal Receipt Print Modal */}
      {completedOrder && (
        <ThermalReceiptModal
          orderData={completedOrder}
          onClose={() => setCompletedOrder(null)}
        />
      )}
    </div>
  );
};
