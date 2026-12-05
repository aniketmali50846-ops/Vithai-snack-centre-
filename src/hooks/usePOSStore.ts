import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SHOP_SETTINGS, INITIAL_MENU_ITEMS } from '../data/initialMenu';
import {
  auth,
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleAccount,
  signOutFirebaseAccount,
} from '../firebase';
import {
  BusinessDocument,
  CartItem,
  MenuItem,
  Order,
  PaymentMethod,
  PortionType,
  ShopSettings,
} from '../types/pos';

const STORAGE_KEYS = {
  MENU: 'vithai_pos_menu_v1',
  ORDERS: 'vithai_pos_orders_v1',
  SETTINGS: 'vithai_pos_settings_v1',
  DOCS: 'vithai_pos_docs_v1',
  BILL_SEQ: 'vithai_pos_bill_seq_v1',
};

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeMenuItems(items: MenuItem[]): MenuItem[] {
  return items.map((item) => ({
    ...item,
    pricingMode: item.pricingMode ?? 'half_full',
    singlePrice: item.singlePrice ?? item.fullPrice ?? 0,
    halfPrice: item.halfPrice ?? 0,
    fullPrice: item.fullPrice ?? 0,
  }));
}

function normalizeSettings(saved: Partial<ShopSettings>): ShopSettings {
  return {
    ...DEFAULT_SHOP_SETTINGS,
    ...saved,
    shopName: saved.shopName?.trim() || DEFAULT_SHOP_SETTINGS.shopName,
    phone: saved.phone?.trim() ? saved.phone : DEFAULT_SHOP_SETTINGS.phone,
    address: saved.address?.trim() ? saved.address : DEFAULT_SHOP_SETTINGS.address,
    googleMapsUrl:
      saved.googleMapsUrl !== undefined
        ? saved.googleMapsUrl
        : DEFAULT_SHOP_SETTINGS.googleMapsUrl,
    latitude: typeof saved.latitude === 'number' ? saved.latitude : 0,
    longitude: typeof saved.longitude === 'number' ? saved.longitude : 0,
  };
}

function toMs(val: unknown, fallback: number): number {
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

export function usePOSStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [shopReady, setShopReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() =>
    normalizeMenuItems(safeLoad<MenuItem[]>(STORAGE_KEYS.MENU, INITIAL_MENU_ITEMS))
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    safeLoad<Order[]>(STORAGE_KEYS.ORDERS, [])
  );
  const [documents, setDocuments] = useState<BusinessDocument[]>(() =>
    safeLoad<BusinessDocument[]>(STORAGE_KEYS.DOCS, [])
  );
  const [shopSettings, setShopSettings] = useState<ShopSettings>(() =>
    normalizeSettings(safeLoad<Partial<ShopSettings>>(STORAGE_KEYS.SETTINGS, {}))
  );
  const [nextBillNumber, setNextBillNumber] = useState<number>(() =>
    safeLoad<number>(STORAGE_KEYS.BILL_SEQ, 101)
  );
  const [cart, setCart] = useState<CartItem[]>([]);

  // Persist local cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MENU, JSON.stringify(menuItems));
    } catch {
      // Ignore storage quota warning cleanly
    }
  }, [menuItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    } catch {
      // Ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DOCS, JSON.stringify(documents));
    } catch {
      // Ignore
    }
  }, [documents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(shopSettings));
    } catch {
      // Ignore
    }
  }, [shopSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BILL_SEQ, JSON.stringify(nextBillNumber));
    } catch {
      // Ignore
    }
  }, [nextBillNumber]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setShopReady(false);
      }
    });
    return unsub;
  }, []);

  // Ensure /shops/{uid} exists on first login & seed local items if brand new
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    let cancelled = false;

    async function initCloudShop() {
      setCloudSyncing(true);
      const shopPath = `shops/${uid}`;
      try {
        const shopRef = doc(db, 'shops', uid);
        const snap = await getDoc(shopRef);

        if (!snap.exists()) {
          const initialShop = normalizeSettings(
            safeLoad<Partial<ShopSettings>>(STORAGE_KEYS.SETTINGS, {})
          );
          const localBillSeq = safeLoad<number>(STORAGE_KEYS.BILL_SEQ, 101);

          await setDoc(shopRef, {
            ownerId: uid,
            shopName: clampStr(initialShop.shopName, 100),
            subtitle: clampStr(initialShop.subtitle, 140),
            phone: clampStr(initialShop.phone, 20),
            address: clampStr(initialShop.address, 240),
            upiId: clampStr(initialShop.upiId, 100),
            receiptFooter: clampStr(initialShop.receiptFooter, 160),
            googleMapsUrl: clampStr(initialShop.googleMapsUrl, 500),
            latitude: Number(initialShop.latitude) || 0,
            longitude: Number(initialShop.longitude) || 0,
            nextBillNumber: Math.max(1, localBillSeq),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Seed local menu, recent orders (<= 20), and docs in bounded batch
          const batch = writeBatch(db);
          const localMenu = normalizeMenuItems(
            safeLoad<MenuItem[]>(STORAGE_KEYS.MENU, INITIAL_MENU_ITEMS)
          ).slice(0, 40);

          localMenu.forEach((item, index) => {
            const safeId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '-');
            const ref = doc(db, 'shops', uid, 'menuItems', safeId);
            batch.set(ref, {
              ownerId: uid,
              name: clampStr(item.name, 100),
              category: item.category,
              pricingMode: item.pricingMode,
              singlePrice: Math.max(0, Number(item.singlePrice) || 0),
              halfPrice: Math.max(0, Number(item.halfPrice) || 0),
              fullPrice: Math.max(0, Number(item.fullPrice) || 0),
              imageUrl: clampStr(item.imageUrl, 250000),
              available: Boolean(item.available),
              sortOrder: item.createdAt || index + 1,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });

          const localOrders = safeLoad<Order[]>(STORAGE_KEYS.ORDERS, []).slice(0, 20);
          localOrders.forEach((o) => {
            if (!o.items || o.items.length === 0) return;
            const safeId = o.id.replace(/[^a-zA-Z0-9_\-]/g, '-');
            const ref = doc(db, 'shops', uid, 'orders', safeId);
            batch.set(ref, {
              ownerId: uid,
              billNumber: Math.max(1, o.billNumber),
              items: o.items.slice(0, 50),
              subtotal: Math.max(0, o.subtotal),
              discount: Math.max(0, o.discount),
              total: Math.max(0, o.total),
              paymentMethod: o.paymentMethod,
              customerName: clampStr(o.customerName, 100),
              customerPhone: clampStr(o.customerPhone, 20),
              isPaid: Boolean(o.isPaid),
              createdAtMs: o.createdAt || Date.now(),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });

          const localDocs = safeLoad<BusinessDocument[]>(STORAGE_KEYS.DOCS, []).slice(0, 15);
          localDocs.forEach((d) => {
            const safeId = d.id.replace(/[^a-zA-Z0-9_\-]/g, '-');
            const ref = doc(db, 'shops', uid, 'documents', safeId);
            batch.set(ref, {
              ownerId: uid,
              title: clampStr(d.title, 120),
              category: d.category,
              docNumber: clampStr(d.docNumber, 80),
              expiryDate: clampStr(d.expiryDate, 30),
              notes: clampStr(d.notes, 500),
              fileName: clampStr(d.fileName, 150),
              mimeType: clampStr(d.mimeType, 80),
              fileDataUrl: clampStr(d.fileDataUrl, 650000),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });

          await batch.commit();
        }
        if (!cancelled) {
          setShopReady(true);
        }
      } catch (error) {
        if (!cancelled) {
          handleFirestoreError(error, OperationType.WRITE, shopPath);
        }
      } finally {
        if (!cancelled) {
          setCloudSyncing(false);
        }
      }
    }

    initCloudShop();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Live Firestore subscriptions when signed in and shopReady
  useEffect(() => {
    if (!authReady || !user || !shopReady) return;
    const uid = user.uid;

    const shopRef = doc(db, 'shops', uid);
    const unsubShop = onSnapshot(
      shopRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setShopSettings(
          normalizeSettings({
            shopName: data.shopName,
            subtitle: data.subtitle,
            phone: data.phone,
            address: data.address,
            upiId: data.upiId,
            receiptFooter: data.receiptFooter,
            googleMapsUrl: data.googleMapsUrl,
            latitude: data.latitude,
            longitude: data.longitude,
          })
        );
        if (typeof data.nextBillNumber === 'number') {
          setNextBillNumber(data.nextBillNumber);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `shops/${uid}`);
      }
    );

    const menuPath = `shops/${uid}/menuItems`;
    const menuQuery = query(
      collection(db, menuPath),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubMenu = onSnapshot(
      menuQuery,
      (snap) => {
        const list: MenuItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.name || '',
              category: data.category || 'चाट',
              pricingMode: data.pricingMode || 'half_full',
              singlePrice: Number(data.singlePrice) || 0,
              halfPrice: Number(data.halfPrice) || 0,
              fullPrice: Number(data.fullPrice) || 0,
              imageUrl: data.imageUrl || '',
              available: Boolean(data.available),
              createdAt: Number(data.sortOrder) || toMs(data.createdAt, 0),
            };
          })
          .sort((a, b) => a.createdAt - b.createdAt);
        setMenuItems(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, menuPath);
      }
    );

    const ordersPath = `shops/${uid}/orders`;
    const ordersQuery = query(
      collection(db, ordersPath),
      where('ownerId', '==', uid),
      limit(250)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              billNumber: Number(data.billNumber) || 1,
              createdAt: Number(data.createdAtMs) || toMs(data.createdAt, Date.now()),
              items: Array.isArray(data.items) ? data.items : [],
              subtotal: Number(data.subtotal) || 0,
              discount: Number(data.discount) || 0,
              total: Number(data.total) || 0,
              paymentMethod: data.paymentMethod || 'cash',
              customerName: data.customerName || undefined,
              customerPhone: data.customerPhone || undefined,
              isPaid: Boolean(data.isPaid),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        setOrders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, ordersPath);
      }
    );

    const docsPath = `shops/${uid}/documents`;
    const docsQuery = query(
      collection(db, docsPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubDocs = onSnapshot(
      docsQuery,
      (snap) => {
        const list: BusinessDocument[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title || '',
              category: data.category || 'परवाना (License)',
              docNumber: data.docNumber || '',
              expiryDate: data.expiryDate || '',
              notes: data.notes || '',
              fileName: data.fileName || '',
              mimeType: data.mimeType || '',
              fileDataUrl: data.fileDataUrl || '',
              createdAt: toMs(data.createdAt, Date.now()),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        setDocuments(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, docsPath);
      }
    );

    return () => {
      unsubShop();
      unsubMenu();
      unsubOrders();
      unsubDocs();
    };
  }, [authReady, user, shopReady]);

  // Cart Actions (always client-side until checkout)
  const addToCart = useCallback(
    (item: MenuItem, portion: PortionType, qty = 1, customUnitPrice?: number) => {
      if (qty <= 0) return;
      const defaultPrice =
        portion === 'single'
          ? item.singlePrice
          : portion === 'half'
          ? item.halfPrice
          : item.fullPrice;
      const unitPrice =
        customUnitPrice !== undefined && customUnitPrice >= 0
          ? customUnitPrice
          : defaultPrice;
      const cartKey = `${item.id}_${portion}`;

      setCart((prev) => {
        const existing = prev.find((c) => c.cartKey === cartKey);
        if (existing) {
          return prev.map((c) =>
            c.cartKey === cartKey ? { ...c, qty: c.qty + qty, unitPrice } : c
          );
        }
        return [
          ...prev,
          {
            cartKey,
            menuItemId: item.id,
            name: item.name,
            portion,
            unitPrice,
            qty,
            imageUrl: item.imageUrl,
          },
        ];
      });
    },
    []
  );

  const updateCartQty = useCallback((cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  }, []);

  const updateCartUnitPrice = useCallback((cartKey: string, unitPrice: number) => {
    const safePrice = Math.max(0, unitPrice);
    setCart((prev) =>
      prev.map((c) => (c.cartKey === cartKey ? { ...c, unitPrice: safePrice } : c))
    );
  }, []);

  const removeFromCart = useCallback((cartKey: string) => {
    setCart((prev) => prev.filter((c) => c.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  // Checkout & Orders
  const completeOrder = useCallback(
    async (params: {
      paymentMethod: PaymentMethod;
      customerName?: string;
      customerPhone?: string;
      discount?: number;
    }): Promise<Order | null> => {
      if (cart.length === 0) return null;

      const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
      const discount = Math.max(0, Math.min(subtotal, params.discount || 0));
      const total = subtotal - discount;
      const nowMs = Date.now();
      const orderId = `ord-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;

      const newOrder: Order = {
        id: orderId,
        billNumber: nextBillNumber,
        createdAt: nowMs,
        items: cart.slice(0, 50).map((c) => ({
          menuItemId: c.menuItemId,
          name: c.name,
          portion: c.portion,
          unitPrice: c.unitPrice,
          qty: c.qty,
          lineTotal: c.unitPrice * c.qty,
        })),
        subtotal,
        discount,
        total,
        paymentMethod: params.paymentMethod,
        customerName: params.customerName?.trim() || undefined,
        customerPhone: params.customerPhone?.trim() || undefined,
        isPaid: params.paymentMethod !== 'credit',
      };

      if (user && shopReady) {
        const uid = user.uid;
        const orderPath = `shops/${uid}/orders/${orderId}`;
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'shops', uid, 'orders', orderId), {
            ownerId: uid,
            billNumber: newOrder.billNumber,
            items: newOrder.items,
            subtotal: newOrder.subtotal,
            discount: newOrder.discount,
            total: newOrder.total,
            paymentMethod: newOrder.paymentMethod,
            customerName: clampStr(newOrder.customerName, 100),
            customerPhone: clampStr(newOrder.customerPhone, 20),
            isPaid: newOrder.isPaid,
            createdAtMs: nowMs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'shops', uid), {
            nextBillNumber: nextBillNumber + 1,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, orderPath);
        }
      } else {
        setOrders((prev) => [newOrder, ...prev]);
        setNextBillNumber((n) => n + 1);
      }

      setCart([]);
      return newOrder;
    },
    [cart, nextBillNumber, user, shopReady]
  );

  // Menu CRUD
  const addMenuItem = useCallback(
    async (input: Omit<MenuItem, 'id' | 'createdAt'>) => {
      const nowMs = Date.now();
      const id = `item-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
      const newItem: MenuItem = {
        ...input,
        id,
        createdAt: nowMs,
      };

      if (user && shopReady) {
        const uid = user.uid;
        const itemPath = `shops/${uid}/menuItems/${id}`;
        try {
          await setDoc(doc(db, 'shops', uid, 'menuItems', id), {
            ownerId: uid,
            name: clampStr(newItem.name, 100),
            category: newItem.category,
            pricingMode: newItem.pricingMode,
            singlePrice: Math.max(0, Number(newItem.singlePrice) || 0),
            halfPrice: Math.max(0, Number(newItem.halfPrice) || 0),
            fullPrice: Math.max(0, Number(newItem.fullPrice) || 0),
            imageUrl: clampStr(newItem.imageUrl, 250000),
            available: Boolean(newItem.available),
            sortOrder: nowMs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, itemPath);
        }
      } else {
        setMenuItems((prev) => [...prev, newItem]);
      }
      return newItem;
    },
    [user, shopReady]
  );

  const updateMenuItem = useCallback(
    async (id: string, patch: Partial<MenuItem>) => {
      if (user && shopReady) {
        const uid = user.uid;
        const itemPath = `shops/${uid}/menuItems/${id}`;
        const firestorePatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (patch.name !== undefined) firestorePatch.name = clampStr(patch.name, 100);
        if (patch.category !== undefined) firestorePatch.category = patch.category;
        if (patch.pricingMode !== undefined) firestorePatch.pricingMode = patch.pricingMode;
        if (patch.singlePrice !== undefined)
          firestorePatch.singlePrice = Math.max(0, Number(patch.singlePrice) || 0);
        if (patch.halfPrice !== undefined)
          firestorePatch.halfPrice = Math.max(0, Number(patch.halfPrice) || 0);
        if (patch.fullPrice !== undefined)
          firestorePatch.fullPrice = Math.max(0, Number(patch.fullPrice) || 0);
        if (patch.imageUrl !== undefined)
          firestorePatch.imageUrl = clampStr(patch.imageUrl, 250000);
        if (patch.available !== undefined)
          firestorePatch.available = Boolean(patch.available);

        try {
          await updateDoc(doc(db, 'shops', uid, 'menuItems', id), firestorePatch);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, itemPath);
        }
      } else {
        setMenuItems((prev) =>
          prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
        );
      }

      setCart((prev) =>
        prev.map((c) => {
          if (c.menuItemId !== id) return c;
          let nextPrice = c.unitPrice;
          if (c.portion === 'single' && patch.singlePrice !== undefined) {
            nextPrice = patch.singlePrice;
          } else if (c.portion === 'half' && patch.halfPrice !== undefined) {
            nextPrice = patch.halfPrice;
          } else if (c.portion === 'full' && patch.fullPrice !== undefined) {
            nextPrice = patch.fullPrice;
          }
          return {
            ...c,
            name: patch.name ?? c.name,
            imageUrl: patch.imageUrl ?? c.imageUrl,
            unitPrice: nextPrice,
          };
        })
      );
    },
    [user, shopReady]
  );

  const deleteMenuItem = useCallback(
    async (id: string) => {
      if (user && shopReady) {
        const uid = user.uid;
        const itemPath = `shops/${uid}/menuItems/${id}`;
        try {
          await deleteDoc(doc(db, 'shops', uid, 'menuItems', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, itemPath);
        }
      } else {
        setMenuItems((prev) => prev.filter((item) => item.id !== id));
      }
      setCart((prev) => prev.filter((c) => c.menuItemId !== id));
    },
    [user, shopReady]
  );

  const markCreditPaid = useCallback(
    async (orderId: string, method: PaymentMethod) => {
      if (user && shopReady) {
        const uid = user.uid;
        const orderPath = `shops/${uid}/orders/${orderId}`;
        try {
          await updateDoc(doc(db, 'shops', uid, 'orders', orderId), {
            isPaid: true,
            paymentMethod: method,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, orderPath);
        }
      } else {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId ? { ...o, isPaid: true, paymentMethod: method } : o
          )
        );
      }
    },
    [user, shopReady]
  );

  const deleteOrder = useCallback(
    async (orderId: string) => {
      if (user && shopReady) {
        const uid = user.uid;
        const orderPath = `shops/${uid}/orders/${orderId}`;
        try {
          await deleteDoc(doc(db, 'shops', uid, 'orders', orderId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, orderPath);
        }
      } else {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      }
    },
    [user, shopReady]
  );

  const updateShopSettings = useCallback(
    async (patch: Partial<ShopSettings>) => {
      if (user && shopReady) {
        const uid = user.uid;
        const shopPath = `shops/${uid}`;
        const firestorePatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (patch.shopName !== undefined)
          firestorePatch.shopName = clampStr(patch.shopName, 100);
        if (patch.subtitle !== undefined)
          firestorePatch.subtitle = clampStr(patch.subtitle, 140);
        if (patch.phone !== undefined) firestorePatch.phone = clampStr(patch.phone, 20);
        if (patch.address !== undefined)
          firestorePatch.address = clampStr(patch.address, 240);
        if (patch.upiId !== undefined) firestorePatch.upiId = clampStr(patch.upiId, 100);
        if (patch.receiptFooter !== undefined)
          firestorePatch.receiptFooter = clampStr(patch.receiptFooter, 160);
        if (patch.googleMapsUrl !== undefined)
          firestorePatch.googleMapsUrl = clampStr(patch.googleMapsUrl, 500);
        if (patch.latitude !== undefined)
          firestorePatch.latitude = Number(patch.latitude) || 0;
        if (patch.longitude !== undefined)
          firestorePatch.longitude = Number(patch.longitude) || 0;

        try {
          await updateDoc(doc(db, 'shops', uid), firestorePatch);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, shopPath);
        }
      } else {
        setShopSettings((prev) => ({ ...prev, ...patch }));
      }
    },
    [user, shopReady]
  );

  // Business Documents CRUD
  const addDocument = useCallback(
    async (input: Omit<BusinessDocument, 'id' | 'createdAt'>) => {
      const nowMs = Date.now();
      const id = `doc-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
      const newDoc: BusinessDocument = {
        ...input,
        id,
        createdAt: nowMs,
      };

      if (user && shopReady) {
        const uid = user.uid;
        const docPath = `shops/${uid}/documents/${id}`;
        try {
          await setDoc(doc(db, 'shops', uid, 'documents', id), {
            ownerId: uid,
            title: clampStr(newDoc.title, 120),
            category: newDoc.category,
            docNumber: clampStr(newDoc.docNumber, 80),
            expiryDate: clampStr(newDoc.expiryDate, 30),
            notes: clampStr(newDoc.notes, 500),
            fileName: clampStr(newDoc.fileName, 150),
            mimeType: clampStr(newDoc.mimeType, 80),
            fileDataUrl: clampStr(newDoc.fileDataUrl, 650000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, docPath);
        }
      } else {
        setDocuments((prev) => [newDoc, ...prev]);
      }
      return newDoc;
    },
    [user, shopReady]
  );

  const updateDocument = useCallback(
    async (id: string, patch: Partial<BusinessDocument>) => {
      if (user && shopReady) {
        const uid = user.uid;
        const docPath = `shops/${uid}/documents/${id}`;
        const firestorePatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (patch.title !== undefined) firestorePatch.title = clampStr(patch.title, 120);
        if (patch.category !== undefined) firestorePatch.category = patch.category;
        if (patch.docNumber !== undefined)
          firestorePatch.docNumber = clampStr(patch.docNumber, 80);
        if (patch.expiryDate !== undefined)
          firestorePatch.expiryDate = clampStr(patch.expiryDate, 30);
        if (patch.notes !== undefined) firestorePatch.notes = clampStr(patch.notes, 500);
        if (patch.fileName !== undefined)
          firestorePatch.fileName = clampStr(patch.fileName, 150);
        if (patch.mimeType !== undefined)
          firestorePatch.mimeType = clampStr(patch.mimeType, 80);
        if (patch.fileDataUrl !== undefined)
          firestorePatch.fileDataUrl = clampStr(patch.fileDataUrl, 650000);

        try {
          await updateDoc(doc(db, 'shops', uid, 'documents', id), firestorePatch);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, docPath);
        }
      } else {
        setDocuments((prev) =>
          prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
        );
      }
    },
    [user, shopReady]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      if (user && shopReady) {
        const uid = user.uid;
        const docPath = `shops/${uid}/documents/${id}`;
        try {
          await deleteDoc(doc(db, 'shops', uid, 'documents', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      } else {
        setDocuments((prev) => prev.filter((d) => d.id !== id));
      }
    },
    [user, shopReady]
  );

  return {
    user,
    authReady,
    shopReady,
    cloudSyncing,
    signInWithGoogle: signInWithGoogleAccount,
    signOutUser: signOutFirebaseAccount,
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
  };
}
