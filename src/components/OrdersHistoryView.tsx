import React, { useMemo, useState } from 'react';
import {
  Check,
  Printer,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { Order, PaymentMethod } from '../types/pos';
import {
  formatCurrency,
  formatDateTime,
  getPaymentLabel,
  getPortionLabel,
} from '../utils/formatters';

interface OrdersHistoryViewProps {
  orders: Order[];
  onViewReceipt: (order: Order) => void;
  onMarkCreditPaid: (orderId: string, method: PaymentMethod) => void;
  onDeleteOrder: (orderId: string) => void;
  onGoToBilling: () => void;
}

type DateFilter = 'today' | 'yesterday' | 'week' | 'all';

export const OrdersHistoryView: React.FC<OrdersHistoryViewProps> = ({
  orders,
  onViewReceipt,
  onMarkCreditPaid,
  onDeleteOrder,
  onGoToBilling,
}) => {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayStats = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayStartTs = startOfToday.getTime();

    const todays = orders.filter((o) => o.createdAt >= todayStartTs);
    const todayRevenue = todays.reduce((s, o) => s + o.total, 0);
    const avgBill = todays.length > 0 ? todayRevenue / todays.length : 0;
    const pendingCredit = orders
      .filter((o) => !o.isPaid)
      .reduce((s, o) => s + o.total, 0);

    return {
      todayRevenue,
      todayCount: todays.length,
      avgBill,
      pendingCredit,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
    const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const q = search.trim().toLowerCase();

    return orders.filter((o) => {
      if (dateFilter === 'today' && o.createdAt < startOfToday) return false;
      if (
        dateFilter === 'yesterday' &&
        (o.createdAt < startOfYesterday || o.createdAt >= startOfToday)
      ) {
        return false;
      }
      if (dateFilter === 'week' && o.createdAt < startOfWeek) return false;

      if (paymentFilter !== 'all' && o.paymentMethod !== paymentFilter) return false;

      if (q) {
        const billMatch = String(o.billNumber).includes(q);
        const custMatch = (o.customerName || '').toLowerCase().includes(q);
        const phoneMatch = (o.customerPhone || '').toLowerCase().includes(q);
        const itemMatch = o.items.some((i) => i.name.toLowerCase().includes(q));
        if (!billMatch && !custMatch && !phoneMatch && !itemMatch) return false;
      }
      return true;
    });
  }, [orders, dateFilter, paymentFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C1917]">
          ग्राहक ऑर्डर इतिहास
        </h1>
        <p className="mt-0.5 text-sm text-[#57534E]">
          सर्व बिलांची नोंद, पेमेंट स्थिती आणि पुन्हा बिल प्रिंट करण्याची सुविधा
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
          <div className="text-xs font-medium text-[#57534E]">आजची एकूण विक्री</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
            {formatCurrency(todayStats.todayRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
          <div className="text-xs font-medium text-[#57534E]">आजच्या ऑर्डर्स</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
            {todayStats.todayCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
          <div className="text-xs font-medium text-[#57534E]">सरासरी बिल</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
            {formatCurrency(todayStats.avgBill)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
          <div className="text-xs font-medium text-[#57534E]">उधार येणे बाकी</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#B8470E]">
            {formatCurrency(todayStats.pendingCredit)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E2DA] bg-white p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="बिल क्र., ग्राहक नाव, मोबाईल किंवा पदार्थ शोधा..."
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] pr-4 pl-10 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] p-1">
              {(
                [
                  { id: 'today', label: 'आज' },
                  { id: 'yesterday', label: 'काल' },
                  { id: 'week', label: '७ दिवस' },
                  { id: 'all', label: 'सर्व' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDateFilter(d.id)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    dateFilter === d.id
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
              aria-label="पेमेंट प्रकार फिल्टर"
              className="min-h-[44px] rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 text-xs font-semibold text-[#1C1917] focus:border-[#D95D1E] focus:outline-none"
            >
              <option value="all">सर्व पेमेंट</option>
              <option value="cash">रोख (Cash)</option>
              <option value="upi">UPI / QR</option>
              <option value="card">कार्ड (Card)</option>
              <option value="credit">उधार / बाकी</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8F7F4] text-[#78716C]">
            <Receipt className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-base font-semibold text-[#1C1917]">
            अद्याप कोणतीही ऑर्डर नोंदवलेली नाही
          </h3>
          <p className="mt-1 text-sm text-[#57534E]">
            बिलिंग स्क्रीनवर जाऊन ग्राहकाचे पहिले बिल तयार करा.
          </p>
          <button
            type="button"
            onClick={onGoToBilling}
            className="mt-4 min-h-[44px] rounded-xl bg-[#D95D1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B8470E]"
          >
            नवीन बिल बनवा
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-8 text-center text-sm text-[#57534E]">
          निवडलेल्या फिल्टरनुसार कोणतीही ऑर्डर आढळली नाही.
        </div>
      ) : (
        <div className="divide-y divide-[#EFECE6] overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col gap-3 p-4 transition-colors hover:bg-[#FAF9F6] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#57534E]">
                  <span className="font-mono text-sm font-bold tabular-nums text-[#1C1917]">
                    बिल #{order.billNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatDateTime(order.createdAt)}</span>
                  {order.customerName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#1C1917]">
                        {order.customerName}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      order.isPaid ? 'text-[#15803D]' : 'text-[#B8470E]'
                    }`}
                  >
                    {getPaymentLabel(order.paymentMethod)}
                    {!order.isPaid ? ' (येणे बाकी)' : ''}
                  </span>
                </div>

                <p className="text-sm text-[#1C1917]">
                  {order.items
                    .map(
                      (i) =>
                        `${i.name} (${getPortionLabel(i.portion)} x${i.qty})`
                    )
                    .join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                <div className="text-left sm:text-right">
                  <div className="font-display text-lg font-bold tabular-nums text-[#1C1917]">
                    {formatCurrency(order.total)}
                  </div>
                  {order.discount > 0 && (
                    <div className="text-[11px] text-[#57534E] tabular-nums">
                      सूट: {formatCurrency(order.discount)}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!order.isPaid && (
                    <button
                      type="button"
                      onClick={() => onMarkCreditPaid(order.id, 'cash')}
                      className="flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#15803D]/30 bg-[#15803D]/10 px-3 text-xs font-semibold text-[#15803D] hover:bg-[#15803D]/15"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span>जमा करा</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onViewReceipt(order)}
                    className="flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-white px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#F1EFEA]"
                  >
                    <Printer className="h-3.5 w-3.5 shrink-0" />
                    <span>बिल / प्रिंट</span>
                  </button>

                  {confirmDeleteId === order.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteOrder(order.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[44px] whitespace-nowrap rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
                      >
                        हटवा
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#E6E2DA] px-2.5 text-xs text-[#57534E]"
                      >
                        नको
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(order.id)}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6E2DA] text-[#78716C] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      aria-label={`बिल #${order.billNumber} हटवा`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
