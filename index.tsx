import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Utensils, ShoppingBag, Sparkles, LogOut, Scan, Wallet, Loader2 } from 'lucide-react';
import './index.css';
import { api, ApiError } from './api';
import type { User, MenuItem, CartItem, TimeSlot, Order, Recommendation, AppSettings, PaymentMethod } from './types';
import { CartDrawer, AIAssistant, PaymentGateway, QRModal, ScannerModal } from './components/Modals';
import { OrdersView } from './components/OrdersView';
import { CounterView } from './components/CounterView';
import { AdminView } from './components/AdminView';
import { LoginScreen } from './components/LoginScreen';
import { StudentView } from './components/StudentView';
import { Toasts, ToastMessage } from './components/Toasts';
import { WalletModal } from './components/WalletModal';

const ORDER_POLL_MS = 7000;

declare global {
  interface Window { Razorpay?: any }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window.'));
    document.body.appendChild(s);
  });
}

const App = () => {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [activeTab, setActiveTab] = useState<'menu' | 'orders'>('menu');
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [favourites, setFavourites] = useState<number[]>([]);
  const [myRatings, setMyRatings] = useState<Record<string, number>>({});

  // Modals & UI state
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [qrOrder, setQrOrder] = useState<Order | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanningOrderId, setScanningOrderId] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'bot'; text: string }[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const prevStatuses = useRef<Record<number, Order['status']>>({});

  const toast = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, text, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000);
  }, []);

  const showError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) {
      setUser(null);
      return;
    }
    toast(e instanceof Error ? e.message : 'Something went wrong.', 'error');
  }, [toast]);

  // ---------- Data loading ----------
  const refreshUser = useCallback(async () => {
    const { user } = await api.me();
    setUser(user);
    return user;
  }, []);

  const refreshMenu = useCallback(() => api.menu().then(setMenu).catch(showError), [showError]);
  const refreshSlots = useCallback(() => api.slots().then(setTimeSlots).catch(showError), [showError]);
  const refreshRecommendations = useCallback(() => api.recommendations().then(setRecommendations).catch(() => {}), []);

  const refreshOrders = useCallback(async (u: User) => {
    try {
      const list = await api.orders();
      // Notify the student when one of their orders changes status (e.g. becomes Ready).
      if (u.role === 'student') {
        for (const o of list) {
          const before = prevStatuses.current[o.id];
          if (before && before !== o.status) {
            const msg = o.status === 'Ready'
              ? `Order #${o.id} is ready for pickup! Show your QR at the counter.`
              : `Order #${o.id} is now ${o.status}.`;
            toast(msg, o.status === 'Ready' ? 'success' : 'info');
            if (o.status === 'Ready' && 'Notification' in window && Notification.permission === 'granted') {
              navigator.serviceWorker?.ready
                .then(reg => reg.showNotification('SmartCanteen', { body: msg, icon: '/icon-192.png', tag: `order-${o.id}` }))
                .catch(() => new Notification('SmartCanteen', { body: msg }));
            }
          }
        }
      }
      prevStatuses.current = Object.fromEntries(list.map(o => [o.id, o.status]));
      setOrders(list);
    } catch (e) {
      showError(e);
    }
  }, [showError, toast]);

  useEffect(() => {
    Promise.all([api.me(), api.settings()])
      .then(([{ user }, s]) => { setUser(user); setSettings(s); })
      .catch(e => toast(e.message, 'error'))
      .finally(() => setBooting(false));
  }, [toast]);

  // Load role data after login, then poll orders so every device stays in sync.
  useEffect(() => {
    if (!user) return;
    refreshMenu();
    refreshSlots();
    refreshOrders(user);
    if (user.role === 'student') {
      refreshRecommendations();
      api.feedback().then(f => { setFavourites(f.favourites); setMyRatings(f.ratings); }).catch(() => {});
    }
    const ordersTimer = setInterval(() => { if (!document.hidden) refreshOrders(user); }, ORDER_POLL_MS);
    const slotsTimer = setInterval(() => { if (!document.hidden) { refreshSlots(); refreshMenu(); } }, 60000);
    return () => { clearInterval(ordersTimer); clearInterval(slotsTimer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ---------- Auth ----------
  const handleLogin = async (username: string, password: string) => {
    setIsLoading(true);
    setLoginError(null);
    try {
      const { user } = await api.login(username, password);
      prevStatuses.current = {};
      setUser(user);
    } catch (e) {
      setLoginError(e instanceof Error ? e.message : 'Login failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (data: { name: string; username: string; email: string; phone: string; password: string }) => {
    await api.register(data);
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    setCart([]);
    setOrders([]);
    setSelectedSlotId(null);
    setChatHistory([]);
    setActiveTab('menu');
  };

  // ---------- Student actions ----------
  const addToCart = (item: MenuItem, qty = 1) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      const current = existing?.quantity ?? 0;
      const next = Math.min(item.stock, current + qty);
      if (next <= current) {
        toast(`Only ${item.stock} ${item.name} left.`, 'error');
        return prev;
      }
      if (existing) return prev.map(i => i.id === item.id ? { ...i, quantity: next } : i);
      return [...prev, { ...item, quantity: next }];
    });
  };

  const changeQty = (id: number, delta: number) => {
    setCart(prev => prev.flatMap(i => {
      if (i.id !== id) return [i];
      const q = Math.min(i.stock, i.quantity + delta);
      return q <= 0 ? [] : [{ ...i, quantity: q }];
    }));
  };

  const handleReorder = (order: Order) => {
    let added = 0;
    order.items.forEach(it => {
      const m = menu.find(x => x.id === it.id);
      if (m && m.stock > 0) { addToCart(m, it.quantity); added++; }
    });
    if (added) { setIsCartOpen(true); setActiveTab('menu'); }
    else toast('None of those items are available right now.', 'error');
  };

  const toggleFavourite = async (id: number) => {
    const on = !favourites.includes(id);
    setFavourites(f => on ? [...f, id] : f.filter(x => x !== id));
    try { await api.setFavourite(id, on); refreshRecommendations(); }
    catch (e) { setFavourites(f => on ? f.filter(x => x !== id) : [...f, id]); showError(e); }
  };

  const handleRate = async (menuItemId: number, rating: number) => {
    try {
      await api.rate(menuItemId, rating);
      setMyRatings(r => ({ ...r, [menuItemId]: rating }));
      toast('Thanks for rating!', 'success');
      refreshMenu();
    } catch (e) { showError(e); }
  };

  const handleCancel = async (orderId: number) => {
    try {
      await api.cancelOrder(orderId);
      toast(`Order #${orderId} cancelled.`, 'info');
      if (user) { refreshOrders(user); refreshUser(); refreshMenu(); refreshSlots(); }
    } catch (e) { showError(e); }
  };

  const afterOrderPlaced = (order: Order) => {
    setCart([]);
    setSelectedSlotId(null);
    setIsCartOpen(false);
    setIsPaymentOpen(false);
    setActiveTab('orders');
    toast(`Order #${order.id} placed for ${order.slot}.`, 'success');
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    if (user) { refreshOrders(user); refreshUser(); refreshMenu(); refreshSlots(); refreshRecommendations(); }
  };

  const handlePay = async (method: PaymentMethod) => {
    if (!selectedSlotId) return;
    const { order, razorpay } = await api.createOrder({
      slotId: selectedSlotId,
      paymentMethod: method,
      items: cart.map(c => ({ id: c.id, quantity: c.quantity })),
    });

    if (!razorpay) { afterOrderPlaced(order); return; }

    await loadRazorpay();
    await new Promise<void>((resolve, reject) => {
      const rzp = new window.Razorpay({
        key: razorpay.keyId,
        amount: razorpay.amount,
        currency: razorpay.currency,
        order_id: razorpay.orderId,
        name: 'SmartCanteen',
        description: `Order #${order.id}`,
        prefill: { name: user?.name, email: user?.email, contact: user?.phone },
        theme: { color: '#059669' },
        handler: async (resp: any) => {
          try {
            const { order: paid } = await api.verifyPayment(order.id, resp.razorpay_payment_id, resp.razorpay_signature);
            afterOrderPlaced(paid);
            resolve();
          } catch (e) { reject(e); }
        },
        modal: {
          ondismiss: () => {
            // Release the slot and stock held by the unpaid order.
            api.cancelOrder(order.id).catch(() => {});
            reject(new Error('Payment was cancelled.'));
          },
        },
      });
      rzp.open();
    });
  };

  const handleAskAI = async (prompt: string) => {
    if (!prompt.trim()) return;
    const history = chatHistory;
    setIsAiLoading(true);
    setChatHistory(prev => [...prev, { role: 'user', text: prompt }]);
    try {
      const { reply } = await api.ask(prompt, history);
      setChatHistory(prev => [...prev, { role: 'bot', text: reply }]);
    } catch (e) {
      setChatHistory(prev => [...prev, { role: 'bot', text: e instanceof Error ? e.message : 'Nutri-Bot is unavailable right now.' }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  // ---------- Counter actions ----------
  const handleUpdateStatus = async (id: number, nextStatus: Order['status'], prepTime?: number) => {
    try {
      const { order } = await api.updateStatus(id, nextStatus, prepTime);
      setOrders(prev => prev.map(o => o.id === id ? order : o));
      return true;
    } catch (e) {
      showError(e);
      if (user) refreshOrders(user);
      return false;
    }
  };

  const handleScan = async (data: string) => {
    const match = data.match(/SC_ORDER_(\d+)/);
    const close = () => { setIsScannerOpen(false); setScanningOrderId(null); };
    if (!match) { toast('That is not a SmartCanteen QR code.', 'error'); return; }
    const orderId = parseInt(match[1], 10);
    if (scanningOrderId && orderId !== scanningOrderId) {
      toast(`This QR belongs to order #${orderId}, not #${scanningOrderId}.`, 'error');
      return;
    }
    close();
    const order = orders.find(o => o.id === orderId);
    if (order && order.status !== 'Ready') {
      toast(`Order #${orderId} is ${order.status}, not ready for collection.`, 'error');
      return;
    }
    if (await handleUpdateStatus(orderId, 'Collected')) {
      const due = order && order.paymentMethod === 'counter' ? ` Collect ₹${order.total}.` : '';
      toast(`Order #${orderId} collected.${due}`, 'success');
    }
  };

  // ---------- Render ----------
  if (booting) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-emerald-600" size={32} /></div>;
  }

  if (!user) {
    return (
      <>
        <LoginScreen onLogin={handleLogin} onRegister={handleRegister} isLoading={isLoading} error={loginError} />
        <Toasts toasts={toasts} />
      </>
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-['Inter']">
      <header className="sticky top-0 z-[60] bg-white/80 backdrop-blur-xl border-b border-slate-200/60 px-4 md:px-8 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('menu')}>
          <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg"><Utensils size={20} /></div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-900 leading-none">SmartCanteen</h1>
            <p className="text-[8px] font-black text-emerald-600 uppercase tracking-widest mt-1">{user.role} portal</p>
          </div>
        </div>
        <div className="flex items-center gap-3 md:gap-6">
          {user.role === 'student' && (
            <button onClick={() => setIsWalletOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-black hover:bg-emerald-100 transition-colors" title="Canteen wallet">
              <Wallet size={16} /> ₹{user.walletBalance.toFixed(0)}
            </button>
          )}
          <div className="hidden md:flex flex-col items-end">
            <p className="text-xs font-black text-slate-900 leading-none mb-1">{user.name}</p>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">@{user.username}</p>
          </div>
          {user.role === 'counter' && <button onClick={() => setIsScannerOpen(true)} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg hover:bg-black transition-colors" title="Scan pickup QR"><Scan size={16} /></button>}
          <button onClick={handleLogout} className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all" title="Sign out"><LogOut size={20} /></button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full p-4 md:p-8 flex-grow pb-32">
        {user.role === 'student' && (
          <div className="space-y-10">
            <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-slate-200 w-fit">
              <button onClick={() => setActiveTab('menu')} className={`px-6 md:px-10 py-3 rounded-xl text-xs font-black transition-all ${activeTab === 'menu' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>Food Menu</button>
              <button onClick={() => setActiveTab('orders')} className={`px-6 md:px-10 py-3 rounded-xl text-xs font-black transition-all ${activeTab === 'orders' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>My Orders</button>
            </div>
            {activeTab === 'menu' ? (
              <StudentView
                menu={menu}
                recommendations={recommendations}
                favourites={favourites}
                onToggleFavourite={toggleFavourite}
                onAddToCart={(item) => { addToCart(item); }}
                onOpenBot={() => setIsAiOpen(true)}
                aiEnabled={!!settings?.aiEnabled}
              />
            ) : (
              <OrdersView
                orders={orders}
                myRatings={myRatings}
                onShowQR={(o) => setQrOrder(o)}
                onReorder={handleReorder}
                onCancel={handleCancel}
                onRate={handleRate}
              />
            )}
          </div>
        )}
        {user.role === 'counter' && (
          <CounterView
            orders={orders}
            updateStatus={handleUpdateStatus}
            onCancel={handleCancel}
            onOpenScanner={(id) => { setScanningOrderId(id); setIsScannerOpen(true); }}
          />
        )}
        {user.role === 'admin' && (
          <AdminView
            orders={orders}
            menu={menu}
            timeSlots={timeSlots}
            onMenuChanged={refreshMenu}
            onSlotsChanged={setTimeSlots}
            toast={toast}
            onError={showError}
          />
        )}
      </main>

      {user.role === 'student' && cartCount > 0 && (
        <button
          onClick={() => setIsCartOpen(true)}
          className="fixed bottom-6 right-6 md:bottom-10 md:right-10 z-[70] w-20 h-20 bg-slate-900 text-white rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 group animate-in zoom-in"
          title="Open basket"
        >
          <ShoppingBag size={28} />
          <div className="absolute -top-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full border-4 border-slate-50 flex items-center justify-center text-[10px] font-black">
            {cartCount}
          </div>
        </button>
      )}

      {user.role === 'student' && settings?.aiEnabled && (
        <button
          onClick={() => setIsAiOpen(true)}
          className={`fixed bottom-6 md:bottom-10 ${cartCount > 0 ? 'right-32 md:right-36' : 'right-6 md:right-10'} z-[70] w-20 h-20 bg-emerald-600 text-white rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 group animate-in zoom-in`}
          title="Ask Nutri-Bot"
        >
          <Sparkles size={28} className="group-hover:rotate-12 transition-transform" />
        </button>
      )}

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onRemove={(id: number) => setCart(prev => prev.filter(c => c.id !== id))}
        onChangeQty={changeQty}
        onAddSuggestion={(item: MenuItem) => addToCart(item)}
        onPlaceOrder={() => setIsPaymentOpen(true)}
        onClearCart={() => { setCart([]); setSelectedSlotId(null); }}
        selectedSlot={selectedSlotId}
        setSelectedSlot={setSelectedSlotId}
        timeSlots={timeSlots}
      />
      <PaymentGateway
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        amount={cart.reduce((s, i) => s + (i.price * i.quantity), 0)}
        walletBalance={user.walletBalance}
        razorpayEnabled={!!settings?.razorpayEnabled}
        onPay={handlePay}
      />
      <WalletModal isOpen={isWalletOpen} onClose={() => setIsWalletOpen(false)} />
      <QRModal order={qrOrder} onClose={() => setQrOrder(null)} />
      <ScannerModal isOpen={isScannerOpen} onClose={() => { setIsScannerOpen(false); setScanningOrderId(null); }} onScan={handleScan} />
      <AIAssistant isOpen={isAiOpen} onClose={() => setIsAiOpen(false)} history={chatHistory} isLoading={isAiLoading} onAsk={handleAskAI} />
      <Toasts toasts={toasts} />
    </div>
  );
};

if ('serviceWorker' in navigator && (import.meta as any).env?.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

createRoot(document.getElementById('root')!).render(<App />);
