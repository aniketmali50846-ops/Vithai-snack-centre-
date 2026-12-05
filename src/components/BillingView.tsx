import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Edit2,
  MapPin,
  Minus,
  Phone,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { VITHAI_LOGO_URL } from '../data/initialMenu';
import {
  CartItem,
  MenuCategory,
  MenuItem,
  Order,
  PaymentMethod,
  PortionType,
  ShopSettings,
} from '../types/pos';
import { formatCurrency, getPortionLabel } from '../utils/formatters';
import { ItemThumbnail } from './ItemThumbnail';

interface BillingViewProps {
  menuItems: MenuItem[];
  cart: CartItem[];
  shopSettings: ShopSettings;
  nextBillNumber: number;
  mobileCartOpen: boolean;
  onSetMobileCartOpen: (open: boolean) => void;
  onAddToCart: (
    item: MenuItem,
    portion: PortionType,
    qty?: number,
    customUnitPrice?: number
  ) => void;
  onUpdateCartQty: (cartKey: string, delta: number) => void;
  onUpdateCartUnitPrice: (cartKey: string, unitPrice: number) => void;
  onUpdateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  onRemoveFromCart: (cartKey: string) => void;
  onClearCart: () => void;
  onCompleteOrder: (params: {
    paymentMethod: PaymentMethod;
    customerName?: string;
    customerPhone?: string;
    discount?: number;
  }) => Promise<Order | null>;
  onOrderCompleted: (order: Order, autoPrint: boolean) => void;
}

const CATEGORIES: ('सर्व' | MenuCategory)[] = ['सर्व', 'चाट', 'दाबेली', 'स्पेशल', 'इतर'];

export const BillingView: React.FC<BillingViewProps> = ({
  menuItems,
  cart,
  shopSettings,
  nextBillNumber,
  mobileCartOpen,
  onSetMobileCartOpen,
  onAddToCart,
  onUpdateCartQty,
  onUpdateCartUnitPrice,
  onUpdateMenuItem,
  onRemoveFromCart,
  onClearCart,
  onCompleteOrder,
  onOrderCompleted,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'सर्व' | MenuCategory>('सर्व');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountInput, setDiscountInput] = useState('');

  // Custom Qty & Rate Modal state
  const [customQtyItem, setCustomQtyItem] = useState<MenuItem | null>(null);
  const [customPortion, setCustomPortion] = useState<PortionType>('full');
  const [customQtyVal, setCustomQtyVal] = useState('1');
  const [customRateVal, setCustomRateVal] = useState('0');
  const [saveRateToMenu, setSaveRateToMenu] = useState(false);

  // Inline Cart Unit Price editor
  const [editingCartKey, setEditingCartKey] = useState<string | null>(null);
  const [editingCartRate, setEditingCartRate] = useState('');

  const availableItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (!item.available) return false;
      if (category !== 'सर्व' && item.category !== category) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menuItems, category, search]);

  const cartMap = useMemo(() => {
    const map = new Map<string, CartItem>();
    for (const c of cart) {
      map.set(c.cartKey, c);
    }
    return map;
  }, [cart]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [cart]
  );
  const totalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );
  const discountNum = Math.max(0, Math.min(subtotal, Number(discountInput) || 0));
  const grandTotal = Math.max(0, subtotal - discountNum);

  const openCustomModal = (item: MenuItem, preferredPortion?: PortionType) => {
    const initialPortion: PortionType =
      item.pricingMode === 'single'
        ? 'single'
        : preferredPortion && preferredPortion !== 'single'
        ? preferredPortion
        : 'full';
    const initialRate =
      initialPortion === 'single'
        ? item.singlePrice
        : initialPortion === 'half'
        ? item.halfPrice
        : item.fullPrice;

    setCustomQtyItem(item);
    setCustomPortion(initialPortion);
    setCustomQtyVal('1');
    setCustomRateVal(String(initialRate));
    setSaveRateToMenu(false);
  };

  const handlePortionSwitchInModal = (portion: PortionType) => {
    if (!customQtyItem) return;
    setCustomPortion(portion);
    const rate =
      portion === 'single'
        ? customQtyItem.singlePrice
        : portion === 'half'
        ? customQtyItem.halfPrice
        : customQtyItem.fullPrice;
    setCustomRateVal(String(rate));
  };

  const handleCustomQtySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQtyItem) return;
    const qty = Math.max(1, Math.min(200, Math.floor(Number(customQtyVal) || 1)));
    const rate = Math.max(0, Number(customRateVal) || 0);

    if (saveRateToMenu) {
      if (customPortion === 'single') {
        onUpdateMenuItem(customQtyItem.id, { singlePrice: rate });
      } else if (customPortion === 'half') {
        onUpdateMenuItem(customQtyItem.id, { halfPrice: rate });
      } else {
        onUpdateMenuItem(customQtyItem.id, { fullPrice: rate });
      }
    }

    onAddToCart(customQtyItem, customPortion, qty, rate);
    setCustomQtyItem(null);
  };

  const handleCheckout = async (autoPrint: boolean) => {
    const order = await onCompleteOrder({
      paymentMethod,
      customerName,
      customerPhone,
      discount: discountNum,
    });
    if (!order) return;
    setCustomerName('');
    setCustomerPhone('');
    setDiscountInput('');
    onSetMobileCartOpen(false);
    onOrderCompleted(order, autoPrint);
  };

  const renderCartContent = () => (
    <div className="flex h-full flex-col">
      {/* Cart Header with Vithai Logo */}
      <div className="flex items-center justify-between border-b border-[#E6E2DA] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <img
            src={VITHAI_LOGO_URL}
            alt={shopSettings.shopName}
            className="h-10 w-10 shrink-0 rounded-full border border-[#E6E2DA] object-cover"
          />
          <div>
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              सध्याचे बिल · #{nextBillNumber}
            </h2>
            <p className="text-xs text-[#57534E]">
              {totalCount > 0 ? `${totalCount} नग निवडले आहेत` : shopSettings.shopName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>रिकामे</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSetMobileCartOpen(false)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4] lg:hidden"
            aria-label="बिल बंद करा"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto px-5 py-3">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8F7F4] text-[#78716C]">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1C1917]">
              बिलात कोणताही आयटम नाही
            </p>
            <p className="mt-1 max-w-[230px] text-xs text-[#57534E]">
              डावीकडील मेनूमधून आयटम निवडा. प्रत्येक आयटमचा दर तुम्ही कधीही बदलू शकता.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EFECE6]">
            {cart.map((item) => {
              const isEditingThisPrice = editingCartKey === item.cartKey;
              return (
                <li key={item.cartKey} className="flex items-center justify-between gap-2.5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-[#1C1917]">
                      {item.name}
                    </div>
                    {isEditingThisPrice ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          value={editingCartRate}
                          onChange={(e) => setEditingCartRate(e.target.value)}
                          className="min-h-[34px] w-20 rounded-lg border border-[#D95D1E] bg-[#FAF9F6] px-2 py-1 font-mono text-xs font-bold tabular-nums focus:bg-white focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCartUnitPrice(
                              item.cartKey,
                              Math.max(0, Number(editingCartRate) || 0)
                            );
                            setEditingCartKey(null);
                          }}
                          className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg bg-[#15803D] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          ठीक
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCartKey(item.cartKey);
                          setEditingCartRate(String(item.unitPrice));
                        }}
                        className="mt-0.5 inline-flex min-h-[30px] items-center gap-1 text-left text-xs text-[#57534E] tabular-nums hover:text-[#D95D1E]"
                        title="दर बदलण्यासाठी टॅप करा"
                      >
                        <span>
                          {getPortionLabel(item.portion)} · {formatCurrency(item.unitPrice)}
                        </span>
                        <Edit2 className="h-3 w-3 shrink-0" />
                      </button>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateCartQty(item.cartKey, -1)}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] text-[#1C1917] hover:bg-[#EFECE6]"
                      aria-label={`${item.name} कमी करा`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-sm font-bold tabular-nums text-[#1C1917]">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateCartQty(item.cartKey, 1)}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] text-[#1C1917] hover:bg-[#EFECE6]"
                      aria-label={`${item.name} वाढवा`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-[68px] shrink-0 text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                      {formatCurrency(item.unitPrice * item.qty)}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFromCart(item.cartKey)}
                      className="mt-0.5 min-h-[28px] whitespace-nowrap px-1.5 text-[11px] font-medium text-[#78716C] hover:text-red-700"
                    >
                      काढा
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Customer & Discount */}
        {cart.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-[#E6E2DA] pt-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="ग्राहक नाव (पर्यायी)"
                className="min-h-[44px] rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="मोबाईल क्र. (पर्यायी)"
                className="min-h-[44px] rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="bill-discount"
                className="text-xs font-medium text-[#57534E]"
              >
                सूट / डिस्काउंट (₹)
              </label>
              <input
                id="bill-discount"
                type="number"
                min="0"
                max={subtotal}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0"
                className="min-h-[40px] w-28 rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 text-right font-mono text-sm tabular-nums text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Payment Options */}
            <div>
              <div className="mb-2 text-xs font-medium text-[#57534E]">
                पेमेंट पर्याय निवडा
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'cash', label: 'रोख (Cash)', icon: Banknote },
                    { id: 'upi', label: 'UPI / QR', icon: QrCode },
                    { id: 'card', label: 'कार्ड (Card)', icon: CreditCard },
                    { id: 'credit', label: 'उधार / बाकी', icon: UserCheck },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#D95D1E] bg-[#D95D1E]/10 text-[#B8470E]'
                          : 'border-[#E6E2DA] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
              {paymentMethod === 'upi' && shopSettings.upiId && (
                <p className="mt-2 text-xs text-[#57534E]">
                  UPI ID:{' '}
                  <span className="font-mono font-medium text-[#1C1917]">
                    {shopSettings.upiId}
                  </span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cart Checkout Footer */}
      {cart.length > 0 && (
        <div className="border-t border-[#E6E2DA] bg-[#FAF9F6] px-5 py-4">
          <div className="mb-3 space-y-1 text-sm">
            {discountNum > 0 && (
              <div className="flex justify-between text-xs text-[#57534E]">
                <span>उप-एकूण</span>
                <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="font-medium text-[#57534E]">एकूण रक्कम</span>
              <span className="font-display text-2xl font-bold tabular-nums text-[#1C1917]">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleCheckout(false)}
              className="flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1C1917] bg-[#1C1917] px-3 py-2.5 text-sm font-semibold text-white transition-transform hover:bg-[#292524] active:scale-[0.98]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>बिल सेव्ह</span>
            </button>
            <button
              type="button"
              onClick={() => handleCheckout(true)}
              className="flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D95D1E] px-3 py-2.5 text-sm font-semibold text-white transition-transform hover:bg-[#B8470E] active:scale-[0.98]"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span>सेव्ह व प्रिंट</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Left: Menu Selection */}
      <div className="min-w-0 flex-1 space-y-4">
        {/* Billing Brand Banner with Vithai Logo, Address, Phone & Google Location */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E2DA] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <img
              src={VITHAI_LOGO_URL}
              alt={shopSettings.shopName}
              className="h-14 w-14 shrink-0 rounded-full border border-[#E6E2DA] object-cover shadow-xs"
            />
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold tracking-tight text-[#1C1917] sm:text-xl">
                {shopSettings.shopName}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#57534E]">
                {shopSettings.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-[#D95D1E]" />
                    <span>{shopSettings.address}</span>
                  </span>
                )}
                {shopSettings.phone && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Phone className="h-3 w-3 shrink-0 text-[#D95D1E]" />
                    <span>{shopSettings.phone}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#EFECE6] pt-2 sm:border-t-0 sm:pt-0 sm:text-right">
            {shopSettings.googleMapsUrl && (
              <a
                href={shopSettings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D95D1E]" />
                <span>Google लोकेशन</span>
              </a>
            )}
            <div className="shrink-0">
              <div className="text-[11px] font-medium text-[#78716C]">पुढील बिल</div>
              <div className="font-mono text-base font-bold tabular-nums text-[#D95D1E]">
                #{nextBillNumber}
              </div>
            </div>
          </div>
        </div>

        {/* Search & Category Controls */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="पदार्थ शोधा (उदा. भेळ, दाबेली, पाणीपुरी)..."
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-white pr-4 pl-10 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D95D1E] focus:outline-none"
            />
          </div>

          <div
            className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-[#E6E2DA] bg-white p-1"
            role="tablist"
            aria-label="पदार्थ श्रेणी"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  category === cat
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#F8F7F4] hover:text-[#1C1917]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Quick Cart Action Bar inside scrollable flow */}
        {cart.length > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#D95D1E]/30 bg-[#FFF7F2] px-4 py-3 lg:hidden">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#B8470E]">
                सध्याचे बिल · #{nextBillNumber}
              </div>
              <div className="font-display text-lg font-bold tabular-nums text-[#1C1917]">
                {totalCount} नग · {formatCurrency(grandTotal)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSetMobileCartOpen(true)}
              className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#D95D1E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B8470E]"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>बिल व पेमेंट</span>
            </button>
          </div>
        )}

        {/* Menu Grid */}
        {availableItems.length === 0 ? (
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-10 text-center">
            <p className="text-sm font-medium text-[#1C1917]">
              या शोधासाठी कोणताही पदार्थ उपलब्ध नाही.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('सर्व');
              }}
              className="mt-3 min-h-[44px] rounded-xl border border-[#E6E2DA] px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F8F7F4]"
            >
              सर्व पदार्थ दाखवा
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {availableItems.map((item) => {
              const singleCart = cartMap.get(`${item.id}_single`);
              const halfCart = cartMap.get(`${item.id}_half`);
              const fullCart = cartMap.get(`${item.id}_full`);
              const hasAny = Boolean(singleCart || halfCart || fullCart);

              return (
                <article
                  key={item.id}
                  className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-colors ${
                    hasAny ? 'border-[#D95D1E]' : 'border-[#E6E2DA]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openCustomModal(item)}
                    className="relative block w-full text-left focus-visible:outline-2 focus-visible:outline-[#D95D1E]"
                    aria-label={`${item.name} Qty व दर निवडा`}
                  >
                    <ItemThumbnail name={item.name} imageUrl={item.imageUrl} className="h-40 w-full" />
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-semibold leading-snug text-[#1C1917]">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#78716C]">
                          {item.category} ·{' '}
                          {item.pricingMode === 'single' ? 'प्रति नग / प्लेट' : 'हाफ व फुल'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCustomModal(item)}
                        className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-[#D95D1E]/30 bg-[#FFF7F2] px-2.5 py-1 text-xs font-semibold text-[#B8470E] hover:bg-[#D95D1E]/15"
                      >
                        + Qty / दर
                      </button>
                    </div>

                    {/* Single-rate OR Half/Full Controls */}
                    {item.pricingMode === 'single' ? (
                      <div className="mt-3.5">
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-2 pl-3">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-[#57534E]">दर</span>
                            <span className="font-mono text-base font-bold tabular-nums text-[#1C1917]">
                              {formatCurrency(item.singlePrice)}
                            </span>
                          </div>
                          {singleCart ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(singleCart.cartKey, -1)}
                                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[#E6E2DA] bg-white text-[#1C1917] hover:bg-[#F1EFEA]"
                                aria-label={`${item.name} कमी करा`}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-sm font-bold tabular-nums text-[#D95D1E]">
                                {singleCart.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(singleCart.cartKey, 1)}
                                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg bg-[#D95D1E] text-white hover:bg-[#B8470E]"
                                aria-label={`${item.name} वाढवा`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddToCart(item, 'single', 1)}
                              className="flex min-h-[42px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#1C1917] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#292524] active:scale-[0.98]"
                            >
                              <Plus className="h-3.5 w-3.5 shrink-0" />
                              <span>जोडा</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3.5 space-y-2">
                        {/* Half Row */}
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-1.5 pl-3">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-[#57534E]">हाफ</span>
                            <span className="font-mono text-sm font-bold tabular-nums text-[#1C1917]">
                              {formatCurrency(item.halfPrice)}
                            </span>
                          </div>
                          {halfCart ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(halfCart.cartKey, -1)}
                                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[#E6E2DA] bg-white text-[#1C1917] hover:bg-[#F1EFEA]"
                                aria-label={`${item.name} हाफ कमी करा`}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono text-sm font-bold tabular-nums text-[#D95D1E]">
                                {halfCart.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(halfCart.cartKey, 1)}
                                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg bg-[#D95D1E] text-white hover:bg-[#B8470E]"
                                aria-label={`${item.name} हाफ वाढवा`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddToCart(item, 'half', 1)}
                              className="flex min-h-[42px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E6E2DA] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#D95D1E] hover:text-[#B8470E] active:scale-[0.98]"
                            >
                              <Plus className="h-3.5 w-3.5 shrink-0" />
                              <span>जोडा</span>
                            </button>
                          )}
                        </div>

                        {/* Full Row */}
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-1.5 pl-3">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-[#57534E]">फुल</span>
                            <span className="font-mono text-sm font-bold tabular-nums text-[#1C1917]">
                              {formatCurrency(item.fullPrice)}
                            </span>
                          </div>
                          {fullCart ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(fullCart.cartKey, -1)}
                                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[#E6E2DA] bg-white text-[#1C1917] hover:bg-[#F1EFEA]"
                                aria-label={`${item.name} फुल कमी करा`}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono text-sm font-bold tabular-nums text-[#D95D1E]">
                                {fullCart.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQty(fullCart.cartKey, 1)}
                                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg bg-[#D95D1E] text-white hover:bg-[#B8470E]"
                                aria-label={`${item.name} फुल वाढवा`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddToCart(item, 'full', 1)}
                              className="flex min-h-[42px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#1C1917] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#292524] active:scale-[0.98]"
                            >
                              <Plus className="h-3.5 w-3.5 shrink-0" />
                              <span>जोडा</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Right Sticky Cart Panel */}
      <aside className="hidden lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-6.5rem)] lg:w-[390px] xl:w-[420px] lg:shrink-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-[#E6E2DA] lg:bg-white">
        {renderCartContent()}
      </aside>

      {/* Mobile Slide-Up Bill Sheet */}
      {mobileCartOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="सध्याचे बिल"
        >
          <div className="flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl">
            <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-[#D6D3CD]" />
            <div className="min-h-0 flex-1 overflow-y-auto">{renderCartContent()}</div>
          </div>
        </div>
      )}

      {/* Custom Quantity & Rate Modal */}
      {customQtyItem && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="कस्टम Qty व दर निवडा"
        >
          <form
            onSubmit={handleCustomQtySubmit}
            className="w-full max-w-sm rounded-2xl border border-[#E6E2DA] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                {customQtyItem.name}
              </h3>
              <button
                type="button"
                onClick={() => setCustomQtyItem(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4]"
                aria-label="बंद करा"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {customQtyItem.pricingMode === 'half_full' && (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handlePortionSwitchInModal('half')}
                  className={`min-h-[46px] whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-semibold ${
                    customPortion === 'half'
                      ? 'border-[#D95D1E] bg-[#D95D1E]/10 text-[#B8470E]'
                      : 'border-[#E6E2DA] bg-[#F8F7F4] text-[#57534E]'
                  }`}
                >
                  हाफ · {formatCurrency(customQtyItem.halfPrice)}
                </button>
                <button
                  type="button"
                  onClick={() => handlePortionSwitchInModal('full')}
                  className={`min-h-[46px] whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-semibold ${
                    customPortion === 'full'
                      ? 'border-[#D95D1E] bg-[#D95D1E]/10 text-[#B8470E]'
                      : 'border-[#E6E2DA] bg-[#F8F7F4] text-[#57534E]'
                  }`}
                >
                  फुल · {formatCurrency(customQtyItem.fullPrice)}
                </button>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  नग (Quantity)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCustomQtyVal((v) => String(Math.max(1, (Number(v) || 1) - 1)))
                    }
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] hover:bg-[#EFECE6]"
                    aria-label="नग कमी करा"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    value={customQtyVal}
                    onChange={(e) => setCustomQtyVal(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] text-center font-mono text-base font-bold tabular-nums focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCustomQtyVal((v) => String(Math.min(200, (Number(v) || 1) + 1)))
                    }
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] hover:bg-[#EFECE6]"
                    aria-label="नग वाढवा"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  दर फिक्स करा (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={customRateVal}
                  onChange={(e) => setCustomRateVal(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3 text-center font-mono text-base font-bold tabular-nums focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[#57534E]">
              <input
                type="checkbox"
                checked={saveRateToMenu}
                onChange={(e) => setSaveRateToMenu(e.target.checked)}
                className="h-4 w-4 accent-[#D95D1E]"
              />
              <span>हा नवीन दर मेनूमध्ये कायमचा सेव्ह करा</span>
            </label>

            <div className="mt-4 flex items-center justify-between border-t border-[#EFECE6] pt-3 text-sm">
              <span className="text-[#57534E]">एकूण रक्कम:</span>
              <span className="font-mono text-base font-bold tabular-nums text-[#1C1917]">
                {formatCurrency(
                  Math.max(0, Number(customRateVal) || 0) *
                    Math.max(1, Number(customQtyVal) || 1)
                )}
              </span>
            </div>

            <button
              type="submit"
              className="mt-4 min-h-[48px] w-full rounded-xl bg-[#D95D1E] py-2.5 text-sm font-semibold text-white hover:bg-[#B8470E]"
            >
              बिलात जोडा
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
