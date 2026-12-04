// Thin client for the PHP API. Every call sends the session cookie and throws ApiError with the server's message.
import type {
  User, MenuItem, TimeSlot, Order, Recommendation, AppSettings, StudentAccount, WalletInfo, Report, PaymentMethod,
} from './types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const BASE = (import.meta as any).env?.VITE_API_BASE || '/api';

async function request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, {
      method: init?.method || (init?.body ? 'POST' : 'GET'),
      credentials: 'include',
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection.', 0);
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    throw new ApiError(`Unexpected server response (HTTP ${res.status}).`, res.status);
  }
  if (!res.ok || (data && data.error)) throw new ApiError(data?.error || `Request failed (HTTP ${res.status})`, res.status);
  return data as T;
}

const post = <T>(path: string, body: unknown) => request<T>(path, { body });

export const api = {
  // auth
  me: () => request<{ user: User | null }>('auth.php'),
  login: (username: string, password: string) => post<{ user: User }>('auth.php', { action: 'login', username, password }),
  register: (data: { name: string; username: string; email: string; phone: string; password: string }) =>
    post<{ success: true }>('auth.php', { action: 'register', ...data }),
  logout: () => post<{ success: true }>('auth.php', { action: 'logout' }),
  settings: () => request<AppSettings>('app.php'),

  // menu & slots
  menu: () => request<MenuItem[]>('menu.php'),
  saveMenuItem: (item: Partial<MenuItem>) => post<MenuItem>('menu.php', { action: 'save', item }),
  setStock: (id: number, stock: number) => post<{ success: true }>('menu.php', { action: 'stock', id, stock }),
  slots: () => request<TimeSlot[]>('slots.php'),
  saveSlot: (slot: { id?: string; time: string; cutoffTime: string; capacity: number }) =>
    post<TimeSlot[]>('slots.php', { action: 'save', slot }),
  deleteSlot: (id: string) => post<TimeSlot[]>('slots.php', { action: 'delete', id }),

  // orders
  orders: () => request<Order[]>('orders.php'),
  createOrder: (data: { slotId: string; paymentMethod: PaymentMethod; items: { id: number; quantity: number }[] }) =>
    post<{ order: Order; razorpay: null | { keyId: string; orderId: string; amount: number; currency: string } }>(
      'orders.php', { action: 'create', ...data }),
  verifyPayment: (orderId: number, razorpay_payment_id: string, razorpay_signature: string) =>
    post<{ order: Order }>('orders.php', { action: 'verify_payment', orderId, razorpay_payment_id, razorpay_signature }),
  cancelOrder: (orderId: number) => post<{ order: Order }>('orders.php', { action: 'cancel', orderId }),
  updateStatus: (orderId: number, status: Order['status'], prepTime?: number) =>
    post<{ order: Order }>('update_status.php', { orderId, status, prepTime }),

  // student extras
  recommendations: () => request<Recommendation[]>('recommend.php'),
  cartSuggestions: (ids: number[]) => request<Recommendation[]>(`recommend.php?cart=${ids.join(',')}`),
  feedback: () => request<{ favourites: number[]; ratings: Record<string, number> }>('feedback.php'),
  setFavourite: (menuItemId: number, on: boolean) => post('feedback.php', { action: 'favourite', menuItemId, on }),
  rate: (menuItemId: number, rating: number) => post('feedback.php', { action: 'rate', menuItemId, rating }),
  wallet: (userId?: number) => request<WalletInfo>(`wallet.php${userId ? `?userId=${userId}` : ''}`),
  ask: (message: string, history: { role: 'user' | 'bot'; text: string }[]) => post<{ reply: string }>('ai.php', { message, history }),

  // admin
  users: () => request<{ pending: StudentAccount[]; students: StudentAccount[] }>('users.php'),
  reviewUser: (userId: number, action: 'approve' | 'reject') => post('users.php', { userId, action }),
  topUp: (userId: number, amount: number, note?: string) => post<WalletInfo>('wallet.php', { userId, amount, note }),
  report: (days: number) => request<Report>(`reports.php?days=${days}`),
  reportCsvUrl: (days: number) => `${BASE}/reports.php?days=${days}&format=csv`,
};
