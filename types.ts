// Shared types for the SmartCanteen application

export type Role = 'student' | 'counter' | 'admin';

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: Role;
  walletBalance: number;
}

export interface MenuItem {
  id: number;
  name: string;
  category: string;
  price: number;
  calories: number;
  protein: string;
  image: string;
  description: string;
  popularity: number;
  stock: number;
  isVeg: boolean;
  allergens: string;
  isSpecial: boolean;
  isActive: boolean;
  avgRating: number;
  ratingCount: number;
}

export interface Recommendation extends MenuItem {
  reason: string;
}

export interface CartItem extends MenuItem {
  quantity: number;
}

export interface TimeSlot {
  id: string;
  time: string;
  cutoffTime: string;
  rawTime: string;
  rawCutoff: string;
  capacity: number;
  currentOrders: number;
  isOpen: boolean;
}

export type OrderStatus = 'Placed' | 'Approved' | 'Preparing' | 'Ready' | 'Collected' | 'Cancelled';
export type PaymentMethod = 'counter' | 'wallet' | 'razorpay';

export interface OrderItem {
  id: number;
  name: string;
  category: string;
  image: string;
  calories: number;
  protein: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: number;
  userId: string;
  customerName: string;
  customerPhone?: string;
  total: number;
  slotId: string;
  slot: string;
  orderDate: string;
  status: OrderStatus;
  prepTime: number | null;
  approvedAt: string | null;
  timestamp: string;
  items: OrderItem[];
  paymentMethod: PaymentMethod;
  paymentId: string;
  paymentStatus: 'Success' | 'Pending' | 'Failed';
}

export interface AppSettings {
  razorpayEnabled: boolean;
  razorpayKeyId: string | null;
  aiEnabled: boolean;
  smsEnabled: boolean;
}

export interface StudentAccount {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  walletBalance: number;
  timestamp: string;
}

export interface WalletInfo {
  balance: number;
  transactions: { amount: number; type: 'topup' | 'order' | 'refund'; reference: string; date: string }[];
}

export interface Report {
  days: number;
  revenue: number;
  orders: number;
  avgOrderValue: number;
  todayRevenue: number;
  todayOrders: number;
  cancelled: number;
  pendingUsers: number;
  daily: { date: string; revenue: number; orders: number }[];
  topItems: { id: number; name: string; qty: number; revenue: number }[];
  slots: { slot: string; orders: number; avgPerDay: number; capacity: number }[];
  payments: { method: PaymentMethod; orders: number; revenue: number }[];
  ratings: { name: string; avgRating: number; count: number }[];
  lowStock: { id: number; name: string; stock: number }[];
}
