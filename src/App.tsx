import { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Cloud,
  FolderOpen,
  Receipt,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { BillingView } from './components/BillingView';
import { DocumentsView } from './components/DocumentsView';
import { MenuManagerView } from './components/MenuManagerView';
import { OrdersHistoryView } from './components/OrdersHistoryView';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { ReceiptModal } from './components/ReceiptModal';
import { ReportsView } from './components/ReportsView';
import { SettingsModal } from './components/SettingsModal';
import { VITHAI_LOGO_URL } from './data/initialMenu';
import { usePOSStore } from './hooks/usePOSStore';
import { ActiveTab, Order } from './types/pos';
import { formatCurrency } from './utils/formatters';

export default function App() {
  const {
    user,
    shopReady,
    cloudSyncing,
    signInWithGoogle,
    signOutUser,
    menuItems,
    orders,
    documents,
    cart,
    shopSettings,
    nextBillNumber,
    addToCart,
    updateCartQty,
    updateCartUnitPrice,
    removeFromCart,
    clearCart,
    completeOrder,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    markCreditPaid,
    deleteOrder,
    updateShopSettings,
    addDocument,
    updateDocument,
    deleteDocument,
  } = usePOSStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('billing');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [activeReceiptOrder, setActiveReceiptOrder] = useState<Order | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savedToastOrder, setSavedToastOrder] = useState<Order | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authNotice) return;
    const t = setTimeout(() => setAuthNotice(null), 5000);
    return () => clearTimeout(t);
  }, [authNotice]);

  const handleSignIn = async () => {
    setAuthNotice(null);
    const res = await signInWithGoogle();
    if (!res.success && !res.cancelled && res.errorMessage) {
      setAuthNotice(res.errorMessage);
    }
    return res;
  };

  useEffect(() => {
    if (!savedToastOrder) return;
    const t = setTimeout(() => setSavedToastOrder(null), 4000);
    return () => clearTimeout(t);
  }, [savedToastOrder]);

  const handleOrderCompleted = (order: Order, autoPrint: boolean) => {
    setSavedToastOrder(order);
    if (autoPrint) {
      setActiveReceiptOrder(order);
      setTimeout(() => {
        window.print();
      }, 250);
    }
  };

  const cartTotal = cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: typeof Receipt }[] = [
    { id: 'billing', label: 'बिलिंग', shortLabel: 'बिलिंग', icon: Receipt },
    { id: 'menu', label: 'मेनू व्यवस्थापन', shortLabel: 'मेनू', icon: UtensilsCrossed },
    { id: 'orders', label: 'ऑर्डर इतिहास', shortLabel: 'ऑर्डर्स', icon: ClipboardList },
    { id: 'reports', label: 'विक्री अहवाल', shortLabel: 'अहवाल', icon: BarChart3 },
    { id: 'documents', label: 'कागदपत्रे', shortLabel: 'कागदपत्रे', icon: FolderOpen },
  ];

  return (
    <div className="relative min-h-screen bg-[#F8F7F4] text-[#1C1917]">
      {/* Subtle Brand Background ("विठाई") requested by shop owner */}
      <div
        className="no-print pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="flex flex-col items-center opacity-[0.045]">
          <img
            src={VITHAI_LOGO_URL}
            alt=""
            className="h-72 w-72 rounded-full object-cover grayscale sm:h-96 sm:w-96"
          />
          <span className="mt-2 font-display text-5xl font-bold tracking-wider text-[#1C1917] sm:text-7xl">
            विठाई
          </span>
        </div>
      </div>

      <OfflineBanner />

      {/* Desktop Header (3-Zone Top Bar Contract) */}
      <header className="no-print sticky top-0 z-30 hidden border-b border-[#E6E2DA] bg-white/95 backdrop-blur-md md:block">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 lg:gap-8 lg:px-6">
          {/* Zone 1: Brand Wordmark + Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('billing')}
            className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 lg:gap-2.5 lg:text-xl"
          >
            <img
              src={VITHAI_LOGO_URL}
              alt={shopSettings.shopName}
              className="h-9 w-9 shrink-0 rounded-full border border-[#E6E2DA] object-cover"
            />
            <span>{shopSettings.shopName}</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="no-scrollbar flex items-center gap-3 overflow-x-auto lg:gap-6" aria-label="मुख्य नेव्हिगेशन">
            {navItems.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors lg:text-sm ${
                    active
                      ? 'text-[#D95D1E]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <span className="lg:hidden">{tab.shortLabel}</span>
                  <span className="hidden lg:inline">{tab.label}</span>
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#D95D1E]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {!user ? (
              <button
                type="button"
                onClick={handleSignIn}
                className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#292524] lg:px-3.5"
              >
                <Cloud className="h-3.5 w-3.5 shrink-0" />
                <span>Google सिंक</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#EFECE6] lg:px-3.5"
            >
              <Settings className="h-3.5 w-3.5 shrink-0" />
              <span>{user && shopReady ? 'सेटिंग्ज · सिंक' : 'सेटिंग्ज'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Top App Bar (48px) */}
      <header className="no-print sticky top-0 z-30 flex h-12 items-center justify-between border-b border-[#E6E2DA] bg-white/95 px-4 backdrop-blur-md md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={VITHAI_LOGO_URL}
            alt={shopSettings.shopName}
            className="h-7 w-7 shrink-0 rounded-full border border-[#E6E2DA] object-cover"
          />
          <span className="truncate font-display text-base font-bold tracking-tight text-[#1C1917]">
            {shopSettings.shopName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === 'billing' && cartCount > 0 ? (
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D95D1E] px-2.5 text-xs font-semibold text-white"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {cartCount} · {formatCurrency(cartTotal)}
              </span>
            </button>
          ) : !user ? (
            <button
              type="button"
              onClick={handleSignIn}
              className="flex min-h-[34px] items-center gap-1 rounded-lg bg-[#1C1917] px-2.5 text-[11px] font-semibold text-white"
            >
              <Cloud className="h-3 w-3" />
              <span>सिंक</span>
            </button>
          ) : (
            <PWAInstallButton />
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F8F7F4]"
            aria-label="दुकान सेटिंग्ज"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main
        className={`relative z-10 mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 md:py-7 md:pb-10 ${
          activeReceiptOrder ? 'no-print' : ''
        }`}
      >
        {activeTab === 'billing' && (
          <BillingView
            menuItems={menuItems}
            cart={cart}
            shopSettings={shopSettings}
            nextBillNumber={nextBillNumber}
            mobileCartOpen={mobileCartOpen}
            onSetMobileCartOpen={setMobileCartOpen}
            onAddToCart={addToCart}
            onUpdateCartQty={updateCartQty}
            onUpdateCartUnitPrice={updateCartUnitPrice}
            onUpdateMenuItem={updateMenuItem}
            onRemoveFromCart={removeFromCart}
            onClearCart={clearCart}
            onCompleteOrder={completeOrder}
            onOrderCompleted={handleOrderCompleted}
          />
        )}

        {activeTab === 'menu' && (
          <MenuManagerView
            menuItems={menuItems}
            onAddItem={addMenuItem}
            onUpdateItem={updateMenuItem}
            onDeleteItem={deleteMenuItem}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersHistoryView
            orders={orders}
            onViewReceipt={(order) => setActiveReceiptOrder(order)}
            onMarkCreditPaid={markCreditPaid}
            onDeleteOrder={deleteOrder}
            onGoToBilling={() => setActiveTab('billing')}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView orders={orders} shopSettings={shopSettings} />
        )}

        {activeTab === 'documents' && (
          <DocumentsView
            documents={documents}
            isCloudSynced={Boolean(user && shopReady)}
            onSignIn={handleSignIn}
            onAddDocument={addDocument}
            onUpdateDocument={updateDocument}
            onDeleteDocument={deleteDocument}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (thumb-zone ergonomics) */}
      <nav
        className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-[#E6E2DA] bg-white/95 backdrop-blur-md pb-safe md:hidden"
        aria-label="मोबाईल नेव्हिगेशन"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex h-full min-h-[48px] flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  active ? 'text-[#D95D1E]' : 'text-[#57534E]'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.8} />
                  {tab.id === 'billing' && cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D95D1E] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span className="max-w-full truncate text-[11px] font-semibold leading-tight">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Order Saved Toast */}
      {savedToastOrder && !activeReceiptOrder && (
        <div className="no-print fixed right-4 bottom-20 z-40 flex items-center gap-3 rounded-2xl border border-[#15803D]/30 bg-[#1C1917] px-4 py-3 text-white shadow-lg md:bottom-6">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4ADE80]" />
          <div className="text-xs">
            <div className="font-semibold">
              बिल #{savedToastOrder.billNumber} सेव्ह झाले
            </div>
            <div className="text-white/75 tabular-nums">
              रक्कम: {formatCurrency(savedToastOrder.total)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveReceiptOrder(savedToastOrder)}
            className="ml-2 rounded-lg bg-[#D95D1E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B8470E]"
          >
            पावती पहा
          </button>
        </div>
      )}

      {/* Printable Receipt Modal */}
      <ReceiptModal
        order={activeReceiptOrder}
        shop={shopSettings}
        onClose={() => setActiveReceiptOrder(null)}
      />

      {/* Auth Notice Toast */}
      {authNotice && (
        <div className="no-print fixed right-4 bottom-20 z-50 max-w-sm rounded-2xl border border-red-200 bg-white px-4 py-3 text-xs font-medium text-red-700 shadow-lg md:bottom-6">
          {authNotice}
        </div>
      )}

      {/* Shop Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={shopSettings}
        user={user}
        cloudSyncing={cloudSyncing}
        onSignIn={handleSignIn}
        onSignOut={signOutUser}
        onSave={updateShopSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
