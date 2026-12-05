import React, { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { VITHAI_LOGO_URL } from '../data/initialMenu';
import { Order, ShopSettings } from '../types/pos';
import {
  formatCurrency,
  formatDateTime,
  formatOrderReceiptText,
  getPaymentLabel,
  getPortionLabel,
} from '../utils/formatters';

interface ReceiptModalProps {
  order: Order | null;
  shop: ShopSettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  order,
  shop,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatOrderReceiptText(order, shop));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:static print:block print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="बिल पावती"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white shadow-xl print:max-w-none print:rounded-none print:border-none print:shadow-none">
        {/* Modal Header - hidden during print */}
        <div className="no-print flex items-center justify-between border-b border-[#E6E2DA] px-5 py-3.5">
          <h3 className="font-display text-base font-semibold text-[#1C1917]">
            बिल पावती · #{order.billNumber}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4] hover:text-[#1C1917]"
            aria-label="बंद करा"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable Receipt Area */}
        <div className="print-only-container thermal-receipt max-h-[65vh] overflow-y-auto px-6 py-5 font-mono text-sm text-[#1C1917] print:max-h-none print:overflow-visible print:px-2 print:py-2">
          <div className="border-b border-dashed border-[#A8A29E] pb-3 text-center">
            <img
              src={VITHAI_LOGO_URL}
              alt={shop.shopName}
              className="mx-auto mb-2 h-14 w-14 rounded-full border border-[#E6E2DA] object-cover"
            />
            <div className="font-display text-xl font-bold tracking-tight text-[#1C1917]">
              {shop.shopName}
            </div>
            {shop.subtitle && (
              <div className="mt-0.5 text-xs text-[#57534E]">{shop.subtitle}</div>
            )}
            {shop.address && (
              <div className="mt-0.5 text-xs text-[#57534E]">{shop.address}</div>
            )}
            {shop.phone && (
              <div className="mt-0.5 text-xs text-[#57534E]">संपर्क: {shop.phone}</div>
            )}
          </div>

          <div className="my-3 space-y-1 border-b border-dashed border-[#A8A29E] pb-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[#57534E]">बिल क्र.:</span>
              <span className="font-semibold tabular-nums">#{order.billNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#57534E]">दिनांक:</span>
              <span className="tabular-nums">{formatDateTime(order.createdAt)}</span>
            </div>
            {order.customerName && (
              <div className="flex justify-between">
                <span className="text-[#57534E]">ग्राहक:</span>
                <span className="font-medium">{order.customerName}</span>
              </div>
            )}
            {order.customerPhone && (
              <div className="flex justify-between">
                <span className="text-[#57534E]">मोबाईल:</span>
                <span className="tabular-nums">{order.customerPhone}</span>
              </div>
            )}
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E6E2DA] text-left text-[#57534E]">
                <th className="py-1.5 font-medium">आयटम</th>
                <th className="py-1.5 text-center font-medium">नग</th>
                <th className="py-1.5 text-right font-medium">रक्कम</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#E6E2DA]">
              {order.items.map((item, idx) => (
                <tr key={`${item.menuItemId}-${item.portion}-${idx}`}>
                  <td className="py-2 pr-2">
                    <div className="font-medium text-[#1C1917]">{item.name}</div>
                    <div className="text-[11px] text-[#57534E]">
                      {getPortionLabel(item.portion)} · {formatCurrency(item.unitPrice)}
                    </div>
                  </td>
                  <td className="py-2 text-center tabular-nums">{item.qty}</td>
                  <td className="py-2 text-right font-medium tabular-nums">
                    {formatCurrency(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 space-y-1.5 border-t border-dashed border-[#A8A29E] pt-3 text-xs">
            <div className="flex justify-between text-[#57534E]">
              <span>उप-एकूण</span>
              <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span>सूट</span>
                <span className="tabular-nums">-{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#E6E2DA] pt-2 text-base font-bold text-[#1C1917]">
              <span>एकूण बिल</span>
              <span className="tabular-nums">{formatCurrency(order.total)}</span>
            </div>
            <div className="flex justify-between pt-1 text-xs text-[#57534E]">
              <span>पेमेंट पद्धत:</span>
              <span className="font-medium text-[#1C1917]">
                {getPaymentLabel(order.paymentMethod)}
                {!order.isPaid ? ' (बाकी)' : ''}
              </span>
            </div>
          </div>

          <div className="mt-4 border-t border-dashed border-[#A8A29E] pt-3 text-center text-xs text-[#57534E]">
            <div>{shop.receiptFooter}</div>
            {shop.googleMapsUrl && (
              <div className="mt-1 text-[11px] text-[#57534E]">
                <a
                  href={shop.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline print:no-underline"
                >
                  Google Maps वर आमचे लोकेशन पहा
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions - hidden during print */}
        <div className="no-print flex flex-wrap items-center gap-2.5 border-t border-[#E6E2DA] bg-[#F8F7F4] px-5 py-3.5">
          <button
            type="button"
            onClick={handlePrint}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#D95D1E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B8470E] active:scale-[0.99]"
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>बिल प्रिंट करा</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F1EFEA]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-[#15803D]" />
                <span>कॉपी झाले</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" />
                <span>कॉपी</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
