import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { Order, PaymentMethod, ShopSettings } from '../types/pos';
import {
  downloadOrdersCSV,
  formatCurrency,
  formatShortDate,
  getPaymentLabel,
  toDateInputValue,
} from '../utils/formatters';

interface ReportsViewProps {
  orders: Order[];
  shopSettings: ShopSettings;
}

type RangePreset = 'today' | '7days' | 'month' | 'custom';

interface ItemReportRow {
  name: string;
  halfQty: number;
  fullQty: number;
  singleQty: number;
  totalQty: number;
  revenue: number;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  orders,
  shopSettings,
}) => {
  const todayStr = toDateInputValue(new Date());
  const [preset, setPreset] = useState<RangePreset>('today');
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const { startTs, endTs, rangeLabel } = useMemo(() => {
    const now = new Date();
    const endOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999
    ).getTime();

    if (preset === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      return {
        startTs: start,
        endTs: endOfToday,
        rangeLabel: `आज (${formatShortDate(start)})`,
      };
    }
    if (preset === '7days') {
      const start =
        new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
        6 * 24 * 60 * 60 * 1000;
      return {
        startTs: start,
        endTs: endOfToday,
        rangeLabel: `गेले ७ दिवस (${formatShortDate(start)} ते ${formatShortDate(endOfToday)})`,
      };
    }
    if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      return {
        startTs: start,
        endTs: endOfToday,
        rangeLabel: `हा महिना (${formatShortDate(start)} ते ${formatShortDate(endOfToday)})`,
      };
    }

    const parsedFrom = new Date(`${fromDate}T00:00:00`).getTime();
    const parsedTo = new Date(`${toDate}T23:59:59.999`).getTime();
    const safeStart = Number.isNaN(parsedFrom) ? 0 : parsedFrom;
    const safeEnd = Number.isNaN(parsedTo) ? endOfToday : parsedTo;
    return {
      startTs: safeStart,
      endTs: Math.max(safeStart, safeEnd),
      rangeLabel: `${formatShortDate(safeStart)} ते ${formatShortDate(Math.max(safeStart, safeEnd))}`,
    };
  }, [preset, fromDate, toDate]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => o.createdAt >= startTs && o.createdAt <= endTs),
    [orders, startTs, endTs]
  );

  const analytics = useMemo(() => {
    let totalRevenue = 0;
    let totalDiscount = 0;
    let totalItemsSold = 0;
    const byPayment: Record<PaymentMethod, number> = {
      cash: 0,
      upi: 0,
      card: 0,
      credit: 0,
    };
    const itemMap = new Map<string, ItemReportRow>();
    const dayMap = new Map<string, { label: string; revenue: number; count: number }>();

    for (const order of filteredOrders) {
      totalRevenue += order.total;
      totalDiscount += order.discount;
      byPayment[order.paymentMethod] += order.total;

      const d = new Date(order.createdAt);
      const dayKey = toDateInputValue(d);
      const dayLabel = new Intl.DateTimeFormat('mr-IN', {
        day: '2-digit',
        month: 'short',
      }).format(d);
      const dayEntry = dayMap.get(dayKey) || { label: dayLabel, revenue: 0, count: 0 };
      dayEntry.revenue += order.total;
      dayEntry.count += 1;
      dayMap.set(dayKey, dayEntry);

      for (const item of order.items) {
        totalItemsSold += item.qty;
        const row = itemMap.get(item.name) || {
          name: item.name,
          halfQty: 0,
          fullQty: 0,
          singleQty: 0,
          totalQty: 0,
          revenue: 0,
        };
        if (item.portion === 'half') row.halfQty += item.qty;
        else if (item.portion === 'full') row.fullQty += item.qty;
        else row.singleQty += item.qty;
        row.totalQty += item.qty;
        row.revenue += item.lineTotal;
        itemMap.set(item.name, row);
      }
    }

    const itemRows = Array.from(itemMap.values()).sort((a, b) => b.revenue - a.revenue);
    const dailyBars = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);

    return {
      totalRevenue,
      totalDiscount,
      totalItemsSold,
      orderCount: filteredOrders.length,
      avgOrder: filteredOrders.length > 0 ? totalRevenue / filteredOrders.length : 0,
      byPayment,
      itemRows,
      dailyBars,
    };
  }, [filteredOrders]);

  const handlePrintReport = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const slug = preset === 'custom' ? `${fromDate}_to_${toDate}` : preset;
    downloadOrdersCSV(filteredOrders, `vithai-sales-report-${slug}.csv`);
  };

  const handleCopySummary = async () => {
    const lines = [
      `*${shopSettings.shopName} — विक्री अहवाल*`,
      `कालावधी: ${rangeLabel}`,
      `एकूण ऑर्डर्स: ${analytics.orderCount}`,
      `एकूण विक्री: ${formatCurrency(analytics.totalRevenue)}`,
      `रोख (Cash): ${formatCurrency(analytics.byPayment.cash)}`,
      `UPI / QR: ${formatCurrency(analytics.byPayment.upi)}`,
      `कार्ड: ${formatCurrency(analytics.byPayment.card)}`,
      analytics.byPayment.credit > 0
        ? `उधार / बाकी: ${formatCurrency(analytics.byPayment.credit)}`
        : '',
      analytics.itemRows.length > 0 ? '--- सर्वाधिक विकलेले पदार्थ ---' : '',
      ...analytics.itemRows
        .slice(0, 5)
        .map(
          (r) =>
            `${r.name}: ${r.totalQty} नग (हाफ ${r.halfQty}, फुल ${r.fullQty}) = ${formatCurrency(r.revenue)}`
        ),
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const maxDayRevenue = Math.max(1, ...analytics.dailyBars.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      {/* Header & Report Generation Actions */}
      <div className="no-print flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C1917]">
            विक्री अहवाल व रिपोर्ट जनरेशन
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {rangeLabel} · प्रिंट रिपोर्ट, Excel CSV डाउनलोड आणि दैनिक सारांश
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintReport}
            className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#D95D1E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B8470E]"
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>रिपोर्ट प्रिंट / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredOrders.length === 0}
            className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F1EFEA] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#15803D]" />
            <span>CSV / Excel डाउनलोड</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F1EFEA]"
          >
            {copiedSummary ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-[#15803D]" />
                <span>सारांश कॉपी झाला</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" />
                <span>WhatsApp सारांश</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Date Range Controls */}
      <div className="no-print flex flex-col gap-3 rounded-2xl border border-[#E6E2DA] bg-white p-4 md:flex-row md:items-center md:justify-between">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] p-1">
          {(
            [
              { id: 'today', label: 'आज' },
              { id: '7days', label: 'गेले ७ दिवस' },
              { id: 'month', label: 'हा महिना' },
              { id: 'custom', label: 'कस्टम तारीख' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPreset(tab.id)}
              className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                preset === tab.id
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="text-[#57534E]">पासून:</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 font-mono text-xs text-[#1C1917]"
            />
            <label className="text-[#57534E]">पर्यंत:</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 font-mono text-xs text-[#1C1917]"
            />
          </div>
        )}
      </div>

      {/* Printable Report Section */}
      <div className="print-only-container space-y-6">
        {/* Print-only Formal Report Header */}
        <div className="hidden border-b border-[#1C1917] pb-4 print:block">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#1C1917]">
                {shopSettings.shopName} — विक्री अहवाल
              </h2>
              <p className="text-sm text-[#57534E]">कालावधी: {rangeLabel}</p>
            </div>
            <div className="text-right text-xs text-[#57534E]">
              तयार केले: {formatShortDate(Date.now())}
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
            <div className="text-xs font-medium text-[#57534E]">एकूण विक्री</div>
            <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
              {formatCurrency(analytics.totalRevenue)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
            <div className="text-xs font-medium text-[#57534E]">एकूण बिले</div>
            <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
              {analytics.orderCount}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
            <div className="text-xs font-medium text-[#57534E]">विकलेले एकूण नग</div>
            <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
              {analytics.totalItemsSold}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-4">
            <div className="text-xs font-medium text-[#57534E]">सरासरी बिल रक्कम</div>
            <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1C1917]">
              {formatCurrency(analytics.avgOrder)}
            </div>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8F7F4] text-[#78716C]">
              <BarChart3 className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1C1917]">
              निवडलेल्या कालावधीत कोणतीही विक्री नोंद नाही.
            </p>
            <p className="mt-1 text-xs text-[#57534E]">
              बिलिंग केल्यानंतर येथे पेमेंट आणि आयटमनुसार सविस्तर अहवाल दिसेल.
            </p>
          </div>
        ) : (
          <>
            {/* Payment Breakdown & Daily Trend */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E6E2DA] bg-white p-5">
                <h3 className="font-display text-base font-semibold text-[#1C1917]">
                  पेमेंट पद्धतीनुसार विक्री
                </h3>
                <div className="mt-4 space-y-3.5">
                  {(['cash', 'upi', 'card', 'credit'] as PaymentMethod[]).map((method) => {
                    const amt = analytics.byPayment[method];
                    const pct =
                      analytics.totalRevenue > 0
                        ? Math.round((amt / analytics.totalRevenue) * 100)
                        : 0;
                    return (
                      <div key={method} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#1C1917]">
                            {getPaymentLabel(method)}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-[#1C1917]">
                            {formatCurrency(amt)} · {pct}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1EFEA]">
                          <div
                            className={`h-full rounded-full ${
                              method === 'credit' ? 'bg-amber-600' : 'bg-[#D95D1E]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E6E2DA] bg-white p-5">
                <h3 className="font-display text-base font-semibold text-[#1C1917]">
                  दिवसनिहाय विक्री
                </h3>
                <div className="no-scrollbar mt-4 overflow-x-auto border-b border-[#EFECE6] pb-2">
                  <div className="flex h-44 min-w-full items-end gap-2">
                    {analytics.dailyBars.map((bar) => {
                      const heightPct = Math.max(8, Math.round((bar.revenue / maxDayRevenue) * 100));
                      return (
                        <div
                          key={bar.label}
                          className="flex min-w-[52px] flex-1 flex-col items-center justify-end gap-1"
                        >
                          <span className="truncate font-mono text-[10px] font-semibold tabular-nums text-[#57534E]">
                            {formatCurrency(bar.revenue)}
                          </span>
                          <div
                            className="w-full max-w-[40px] rounded-t-lg bg-[#D95D1E]"
                            style={{ height: `${heightPct}%` }}
                            title={`${bar.label}: ${formatCurrency(bar.revenue)} (${bar.count} बिले)`}
                          />
                          <span className="truncate text-[11px] text-[#57534E]">
                            {bar.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Item-Wise Sales Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white">
              <div className="border-b border-[#E6E2DA] px-5 py-4">
                <h3 className="font-display text-base font-semibold text-[#1C1917]">
                  पदार्थानुसार विक्री तक्ता (हाफ व फुल तपशील)
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E6E2DA] bg-[#FAF9F6] text-xs text-[#57534E]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">पदार्थाचे नाव</th>
                      <th className="px-4 py-3 text-right font-semibold">हाफ</th>
                      <th className="px-4 py-3 text-right font-semibold">फुल</th>
                      <th className="px-4 py-3 text-right font-semibold">सिंगल नग</th>
                      <th className="px-4 py-3 text-right font-semibold">एकूण नग</th>
                      <th className="px-5 py-3 text-right font-semibold">एकूण विक्री</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {analytics.itemRows.map((row) => (
                      <tr key={row.name} className="hover:bg-[#FAF9F6]">
                        <td className="px-5 py-3 font-medium text-[#1C1917]">
                          {row.name}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#57534E]">
                          {row.halfQty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#57534E]">
                          {row.fullQty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#57534E]">
                          {row.singleQty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#1C1917]">
                          {row.totalQty}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-[#1C1917]">
                          {formatCurrency(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-[#E6E2DA] bg-[#FAF9F6] font-semibold">
                    <tr>
                      <td className="px-5 py-3 text-[#1C1917]">एकूण बेरीज</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {analytics.itemRows.reduce((s, r) => s + r.halfQty, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {analytics.itemRows.reduce((s, r) => s + r.fullQty, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {analytics.itemRows.reduce((s, r) => s + r.singleQty, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {analytics.totalItemsSold}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-base font-bold tabular-nums text-[#D95D1E]">
                        {formatCurrency(analytics.totalRevenue)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
