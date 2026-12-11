import React from 'react';
import { Printer, X, CheckCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface Props {
  orderData: any;
  onClose: () => void;
  /** Cashier has no printer - show the receipt only, with no dead Print button. */
  hidePrint?: boolean;
}

export const ThermalReceiptModal: React.FC<Props> = ({ orderData, onClose, hidePrint = false }) => {
  const { profile, formatCurrency } = useApp();
  const order = orderData?.order || orderData;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle className="w-5 h-5" />
            <h3 className="text-sm font-bold text-white">Payment Completed</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 bg-slate-950 flex justify-center">
          <div id="thermal-receipt" className="w-full max-w-[320px] bg-white text-black p-5 rounded-lg font-mono text-xs shadow-lg border border-slate-200">
            <div className="text-center pb-3 border-b border-dashed border-gray-400">
              <h2 className="font-bold text-sm uppercase">{profile?.name || 'NEXUS STORE'}</h2>
              <p className="text-[10px] text-gray-600 whitespace-pre-line mt-1">{profile?.receipt_header || profile?.address}</p>
              <p className="text-[10px] text-gray-600">{profile?.phone}</p>
            </div>

            <div className="py-2.5 border-b border-dashed border-gray-400 text-[11px] space-y-0.5">
              <div className="flex justify-between"><span className="text-gray-600">Invoice:</span><span className="font-bold">{order?.invoice_number}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Date:</span><span>{new Date(order?.created_at || Date.now()).toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Cashier:</span><span>{order?.user_name || 'POS Cashier'}</span></div>
            </div>

            <div className="py-3 border-b border-dashed border-gray-400">
              <div className="flex justify-between font-bold text-[10px] text-gray-600 pb-1 mb-1.5 border-b border-gray-200">
                <span>ITEM</span><span>QTY x PRICE</span><span>TOTAL</span>
              </div>
              <div className="space-y-1.5">
                {order?.items?.map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between items-start text-[11px]">
                    <div className="max-w-[130px] truncate"><p className="font-medium">{item.product_name || item.productName}</p></div>
                    <span className="text-[10px] text-gray-600">{item.quantity} x {formatCurrency(item.unit_price || item.unitPrice || 0)}</span>
                    <span className="font-semibold">{formatCurrency(item.subtotal || 0)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="py-2.5 border-b border-dashed border-gray-400 text-[11px] space-y-1">
              <div className="flex justify-between"><span className="text-gray-600">Subtotal:</span><span>{formatCurrency(order?.total_amount || 0)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Tax ({profile?.tax_rate || 8.5}%):</span><span>{formatCurrency(order?.tax_amount || 0)}</span></div>
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-gray-300">
                <span>TOTAL:</span><span>{formatCurrency(order?.net_amount || 0)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-gray-600">
                <span>Payment ({String(order?.payment_method || 'cash').toUpperCase()}):</span>
                <span>{formatCurrency(order?.amount_tendered || order?.net_amount || 0)}</span>
              </div>
              {order?.payment_method === 'cash' && (
                <div className="flex justify-between text-[10px] text-gray-600">
                  <span>Change Given:</span><span>{formatCurrency(order?.change_amount || 0)}</span>
                </div>
              )}
            </div>

            <div className="text-center pt-3 text-[9px] text-gray-500 whitespace-pre-line">
              {profile?.receipt_footer || 'Thank you for your visit!'}
              <div className="mt-1 text-[8px] text-gray-400">Offline SQLite POS • Nexus AI Engine</div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold">New Sale</button>
          {!hidePrint && (
            <button onClick={handlePrint} className="flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30">
              <Printer className="w-4 h-4" /><span>Print</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
