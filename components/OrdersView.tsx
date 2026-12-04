import React from 'react';
import { History, QrCode, Check, RotateCcw, XCircle, Star } from 'lucide-react';
import { Order } from '../types';
import { OrderStatusTracker } from './OrderStatusTracker.tsx';

interface OrdersViewProps {
  orders: Order[];
  myRatings: Record<string, number>;
  onShowQR: (order: Order) => void;
  onReorder: (order: Order) => void;
  onCancel: (orderId: number) => void;
  onRate: (menuItemId: number, rating: number) => void;
}

const PAYMENT_LABEL: Record<Order['paymentMethod'], string> = {
  counter: 'Pay at counter',
  wallet: 'Canteen wallet',
  razorpay: 'Paid online',
};

const StarRating = ({ value, onRate }: { value: number; onRate: (n: number) => void }) => (
  <div className="flex gap-0.5">
    {[1, 2, 3, 4, 5].map(n => (
      <button key={n} onClick={() => onRate(n)} title={`${n} star${n > 1 ? 's' : ''}`} className={n <= value ? 'text-amber-400' : 'text-slate-200 hover:text-amber-300'}>
        <Star size={16} fill="currentColor" />
      </button>
    ))}
  </div>
);

export const OrdersView = ({ orders, myRatings, onShowQR, onReorder, onCancel, onRate }: OrdersViewProps) => {
  if (orders.length === 0) {
    return (
      <div className="text-center py-20 bg-white rounded-[3rem] border border-slate-200 shadow-sm animate-in fade-in slide-in-from-bottom-4">
        <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-6 text-slate-300"><History size={40} /></div>
        <h4 className="font-black text-lg">No orders yet</h4>
        <p className="text-slate-400 text-sm mt-2">Place an order from the menu to see it here!</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      {orders.map(o => {
        const paid = o.paymentStatus === 'Success';
        const cancelled = o.status === 'Cancelled';
        return (
          <div key={o.id} className={`bg-white rounded-[2.5rem] border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow relative ${cancelled ? 'opacity-60' : ''}`}>
            <div className="p-6 md:p-8 border-b border-slate-50 flex justify-between items-start gap-4">
              <div>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em] mb-1">Pick up: {o.slot} · {o.orderDate}</p>
                <h4 className="text-2xl font-black">Order #{o.id}</h4>
                <p className="text-xs text-slate-400 font-medium mt-1">{o.items.map(i => `${i.name} ×${i.quantity}`).join(', ')}</p>
                <p className="text-[10px] text-slate-400 font-bold mt-1">{o.timestamp} · {PAYMENT_LABEL[o.paymentMethod]}</p>
              </div>
              <div className="flex flex-col items-end gap-3 shrink-0">
                <div className={`px-5 py-3 rounded-2xl text-center ${paid ? 'bg-emerald-50' : 'bg-amber-50'}`}>
                  <p className={`text-[10px] font-black uppercase mb-0.5 tracking-widest ${paid ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {cancelled ? 'Cancelled' : paid ? 'Paid' : o.paymentMethod === 'counter' ? 'Pay at pickup' : 'Payment pending'}
                  </p>
                  <p className={`text-xl font-black ${paid ? 'text-emerald-700' : 'text-amber-700'}`}>₹{o.total}</p>
                </div>
                {o.status === 'Ready' && (
                  <button onClick={() => onShowQR(o)} className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:scale-105 transition-all active:scale-95">
                    <QrCode size={14} /> Pickup QR
                  </button>
                )}
              </div>
            </div>

            {!cancelled && (
              <div className="bg-slate-50/50 p-4 md:p-6">
                <OrderStatusTracker status={o.status} prepTime={o.prepTime ?? undefined} approvedAt={o.approvedAt ?? undefined} />
                {o.status === 'Collected' && (
                  <div className="mt-6 space-y-3">
                    <div className="flex items-center gap-3 bg-emerald-500 p-4 rounded-2xl text-white shadow-lg shadow-emerald-500/20">
                      <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center"><Check size={20} /></div>
                      <p className="text-xs font-black">Collected. Enjoy your meal! How was it?</p>
                    </div>
                    <ul className="bg-white rounded-2xl border border-slate-100 divide-y divide-slate-50">
                      {o.items.map(it => (
                        <li key={it.id} className="flex items-center justify-between px-4 py-3">
                          <span className="text-sm font-bold text-slate-700">{it.name}</span>
                          <StarRating value={myRatings[it.id] ?? 0} onRate={(n) => onRate(it.id, n)} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="px-6 md:px-8 py-4 flex gap-3 justify-end border-t border-slate-50">
              {o.status === 'Placed' && !(o.paymentMethod === 'razorpay' && paid) && (
                <button onClick={() => { if (confirm(`Cancel order #${o.id}?`)) onCancel(o.id); }} className="flex items-center gap-2 px-4 py-2 text-rose-600 bg-rose-50 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-100">
                  <XCircle size={14} /> Cancel
                </button>
              )}
              {(o.status === 'Collected' || cancelled) && (
                <button onClick={() => onReorder(o)} className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-black">
                  <RotateCcw size={14} /> Order again
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
