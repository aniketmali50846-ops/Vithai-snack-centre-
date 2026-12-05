export type PortionType = 'half' | 'full' | 'single';

export type PricingMode = 'half_full' | 'single';

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'credit';

export type MenuCategory = 'चाट' | 'दाबेली' | 'स्पेशल' | 'इतर';

export type DocumentCategory =
  | 'परवाना (License)'
  | 'ओळखपत्र (ID)'
  | 'करार / बिल'
  | 'इतर दस्तऐवज';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  pricingMode: PricingMode;
  singlePrice: number;
  halfPrice: number;
  fullPrice: number;
  imageUrl: string;
  available: boolean;
  createdAt: number;
}

export interface CartItem {
  cartKey: string;
  menuItemId: string;
  name: string;
  portion: PortionType;
  unitPrice: number;
  qty: number;
  imageUrl: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  portion: PortionType;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  billNumber: number;
  createdAt: number;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
  isPaid: boolean;
}

export interface BusinessDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  docNumber: string;
  expiryDate: string;
  notes: string;
  fileName: string;
  mimeType: string;
  fileDataUrl: string;
  createdAt: number;
}

export interface ShopSettings {
  shopName: string;
  subtitle: string;
  phone: string;
  address: string;
  upiId: string;
  receiptFooter: string;
  googleMapsUrl: string;
  latitude: number;
  longitude: number;
}

export type ActiveTab = 'billing' | 'menu' | 'orders' | 'reports' | 'documents';
