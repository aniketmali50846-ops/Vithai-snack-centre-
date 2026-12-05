import { Order, PaymentMethod, PortionType, ShopSettings } from '../types/pos';

export function formatCurrency(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatDateTime(ts: number): string {
  return new Intl.DateTimeFormat('mr-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(ts));
}

export function formatShortDate(ts: number): string {
  return new Intl.DateTimeFormat('mr-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts));
}

export function formatTimeOnly(ts: number): string {
  return new Intl.DateTimeFormat('mr-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(ts));
}

export function getPortionLabel(portion: PortionType): string {
  switch (portion) {
    case 'half':
      return 'हाफ';
    case 'full':
      return 'फुल';
    case 'single':
      return 'नग';
  }
}

export function getPaymentLabel(method: PaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'रोख (Cash)';
    case 'upi':
      return 'UPI / QR';
    case 'card':
      return 'कार्ड (Card)';
    case 'credit':
      return 'उधार / बाकी';
  }
}

export function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatOrderReceiptText(order: Order, shop: ShopSettings): string {
  const lines: string[] = [
    `*${shop.shopName}*`,
    shop.address ? shop.address : '',
    shop.phone ? `संपर्क: ${shop.phone}` : '',
    `बिल क्र.: #${order.billNumber}`,
    `दिनांक: ${formatDateTime(order.createdAt)}`,
    order.customerName ? `ग्राहक: ${order.customerName}` : '',
    '------------------------',
    ...order.items.map(
      (i) => `${i.name} (${getPortionLabel(i.portion)}) x ${i.qty} = ${formatCurrency(i.lineTotal)}`
    ),
    '------------------------',
    order.discount > 0 ? `एकूण: ${formatCurrency(order.subtotal)}` : '',
    order.discount > 0 ? `सूट: -${formatCurrency(order.discount)}` : '',
    `*एकूण देय रक्कम: ${formatCurrency(order.total)}*`,
    `पेमेंट: ${getPaymentLabel(order.paymentMethod)}${order.isPaid ? '' : ' (बाकी)'}`,
    shop.googleMapsUrl ? `लोकेशन: ${shop.googleMapsUrl}` : '',
    shop.receiptFooter,
  ].filter(Boolean);

  return lines.join('\n');
}

export function downloadOrdersCSV(orders: Order[], filename: string): void {
  const headers = [
    'बिल क्र.',
    'दिनांक व वेळ',
    'ग्राहक नाव',
    'मोबाईल',
    'आयटम्स तपशील',
    'एकूण रक्कम (₹)',
    'सूट (₹)',
    'अंतिम बिल (₹)',
    'पेमेंट पद्धत',
    'स्थिती',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = orders.map((o) => {
    const itemsDesc = o.items
      .map((i) => `${i.name} (${getPortionLabel(i.portion)} x${i.qty} = ₹${i.lineTotal})`)
      .join(' | ');
    return [
      `#${o.billNumber}`,
      formatDateTime(o.createdAt),
      o.customerName || '-',
      o.customerPhone || '-',
      itemsDesc,
      o.subtotal,
      o.discount,
      o.total,
      getPaymentLabel(o.paymentMethod),
      o.isPaid ? 'जमा' : 'बाकी',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
