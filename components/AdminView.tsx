import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet, ShoppingBag, Clock, Plus, Trash2, Edit2, X, Package, Save, Mail, UserPlus, CheckCircle2,
  Fingerprint, ShieldCheck, Loader2, Download, Star, AlertTriangle, BarChart3, Eye, EyeOff, Phone,
} from 'lucide-react';
import { api } from '../api';
import type { Order, MenuItem, TimeSlot, StudentAccount, Report } from '../types';
import type { ToastMessage } from './Toasts';

interface AdminViewProps {
  orders: Order[];
  menu: MenuItem[];
  timeSlots: TimeSlot[];
  onMenuChanged: () => void;
  onSlotsChanged: (slots: TimeSlot[]) => void;
  toast: (text: string, kind?: ToastMessage['kind']) => void;
  onError: (e: unknown) => void;
}

type Tab = 'dashboard' | 'orders' | 'users' | 'menu' | 'slots';

const card = 'bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm';
const input = 'w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-emerald-500/10 text-sm font-medium';
const label = 'text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 block';

export const AdminView = ({ orders, menu, timeSlots, onMenuChanged, onSlotsChanged, toast, onError }: AdminViewProps) => {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    api.users().then(u => setPendingCount(u.pending.length)).catch(() => {});
  }, [tab]);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'dashboard', label: 'Reports' },
    { id: 'orders', label: 'Orders' },
    { id: 'users', label: 'Students' },
    { id: 'menu', label: 'Menu' },
    { id: 'slots', label: 'Slots' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex flex-wrap bg-white p-2 rounded-[2rem] shadow-sm border border-slate-200 w-fit gap-1">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-5 md:px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${tab === t.id ? 'bg-slate-900 text-white shadow-xl' : 'text-slate-400 hover:text-slate-600'}`}
          >
            {t.label}
            {t.id === 'users' && pendingCount > 0 && <span className="ml-2 bg-rose-500 text-white px-2 py-0.5 rounded-full text-[8px]">{pendingCount}</span>}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && <ReportsPanel onError={onError} />}
      {tab === 'orders' && <OrdersPanel orders={orders} />}
      {tab === 'users' && <UsersPanel toast={toast} onError={onError} onPendingChange={setPendingCount} />}
      {tab === 'menu' && <MenuPanel menu={menu} onChanged={onMenuChanged} toast={toast} onError={onError} />}
      {tab === 'slots' && <SlotsPanel slots={timeSlots} onChanged={onSlotsChanged} toast={toast} onError={onError} />}
    </div>
  );
};

// ---------------------------------------------------------------- Reports

const ReportsPanel = ({ onError }: { onError: (e: unknown) => void }) => {
  const [days, setDays] = useState(14);
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    setReport(null);
    api.report(days).then(setReport).catch(onError);
  }, [days, onError]);

  if (!report) return <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-slate-300" /></div>;

  const maxRevenue = Math.max(1, ...report.daily.map(d => d.revenue));
  const maxSlot = Math.max(1, ...report.slots.map(s => s.orders));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex gap-2">
          {[7, 14, 30, 90].map(d => (
            <button key={d} onClick={() => setDays(d)} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase ${days === d ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-500'}`}>{d} days</button>
          ))}
        </div>
        <a href={api.reportCsvUrl(days)} className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-black">
          <Download size={14} /> Export CSV
        </a>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat title={`Revenue (${days}d)`} value={`₹${report.revenue.toLocaleString('en-IN')}`} icon={<Wallet size={20} />} />
        <Stat title={`Orders (${days}d)`} value={report.orders.toString()} icon={<ShoppingBag size={20} />} />
        <Stat title="Today" value={`₹${report.todayRevenue.toLocaleString('en-IN')} · ${report.todayOrders}`} icon={<Clock size={20} />} />
        <Stat title="Avg order" value={`₹${report.avgOrderValue}`} icon={<BarChart3 size={20} />} />
      </div>

      <div className={card}>
        <h3 className="font-black text-slate-900 mb-1">Daily revenue</h3>
        <p className="text-xs text-slate-400 mb-6">Paid and pay-at-counter orders, excluding cancellations ({report.cancelled} cancelled in this period).</p>
        <div className="flex items-end gap-1 h-48" role="img" aria-label="Daily revenue bar chart">
          {report.daily.map(d => (
            <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full group relative">
              <div
                className="w-full bg-emerald-500 rounded-t-md group-hover:bg-emerald-600 transition-colors min-h-[2px]"
                style={{ height: `${(d.revenue / maxRevenue) * 100}%` }}
                title={`${d.date}: ₹${d.revenue} from ${d.orders} orders`}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 font-bold mt-2">
          <span>{report.daily[0]?.date}</span><span>{report.daily[report.daily.length - 1]?.date}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={card}>
          <h3 className="font-black text-slate-900 mb-4">Top items</h3>
          {report.topItems.length === 0 && <p className="text-sm text-slate-400">No sales yet.</p>}
          <ul className="space-y-3">
            {report.topItems.map(t => (
              <li key={t.id} className="flex justify-between text-sm"><span className="font-bold text-slate-700">{t.name}</span><span className="text-slate-500">{t.qty} sold · ₹{t.revenue.toLocaleString('en-IN')}</span></li>
            ))}
          </ul>
        </div>

        <div className={card}>
          <h3 className="font-black text-slate-900 mb-4">Busiest pickup slots</h3>
          <ul className="space-y-3">
            {report.slots.map(s => (
              <li key={s.slot} className="text-sm">
                <div className="flex justify-between mb-1"><span className="font-bold text-slate-700">{s.slot}</span><span className="text-slate-500">{s.avgPerDay}/day avg (cap {s.capacity})</span></div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-slate-900 rounded-full" style={{ width: `${(s.orders / maxSlot) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </div>

        <div className={card}>
          <h3 className="font-black text-slate-900 mb-4 flex items-center gap-2"><Star size={16} className="text-amber-400" fill="currentColor" /> Best rated</h3>
          {report.ratings.length === 0 && <p className="text-sm text-slate-400">No ratings yet. Students can rate items after collecting them.</p>}
          <ul className="space-y-3">
            {report.ratings.map(r => (
              <li key={r.name} className="flex justify-between text-sm"><span className="font-bold text-slate-700">{r.name}</span><span className="text-slate-500">{r.avgRating}★ ({r.count})</span></li>
            ))}
          </ul>
        </div>

        <div className={card}>
          <h3 className="font-black text-slate-900 mb-4 flex items-center gap-2"><AlertTriangle size={16} className="text-rose-500" /> Low stock</h3>
          {report.lowStock.length === 0 && <p className="text-sm text-slate-400">Everything is well stocked.</p>}
          <ul className="space-y-3">
            {report.lowStock.map(r => (
              <li key={r.id} className="flex justify-between text-sm"><span className="font-bold text-slate-700">{r.name}</span><span className={r.stock === 0 ? 'text-rose-600 font-black' : 'text-amber-600 font-bold'}>{r.stock === 0 ? 'Sold out' : `${r.stock} left`}</span></li>
            ))}
          </ul>
          <p className="text-xs text-slate-400 mt-4">Payment mix: {report.payments.map(p => `${p.method} ${p.orders}`).join(' · ') || 'none yet'}</p>
        </div>
      </div>
    </div>
  );
};

const Stat = ({ title, value, icon }: { title: string; value: string; icon: React.ReactNode }) => (
  <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-4">{icon}</div>
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{title}</p>
    <p className="text-2xl font-black text-slate-900">{value}</p>
  </div>
);

// ---------------------------------------------------------------- Orders

const OrdersPanel = ({ orders }: { orders: Order[] }) => (
  <div className={`${card} overflow-x-auto`}>
    <h3 className="font-black text-slate-900 mb-4">Today's and open orders</h3>
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
          <th className="py-2 pr-4">#</th><th className="pr-4">Student</th><th className="pr-4">Slot</th><th className="pr-4">Items</th><th className="pr-4">Total</th><th className="pr-4">Payment</th><th>Status</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {orders.map(o => (
          <tr key={o.id}>
            <td className="py-3 pr-4 font-black">{o.id}</td>
            <td className="pr-4">{o.customerName}</td>
            <td className="pr-4 whitespace-nowrap">{o.slot}</td>
            <td className="pr-4 text-slate-500">{o.items.map(i => `${i.name} ×${i.quantity}`).join(', ')}</td>
            <td className="pr-4 font-bold">₹{o.total}</td>
            <td className="pr-4 text-xs">{o.paymentMethod} · <span className={o.paymentStatus === 'Success' ? 'text-emerald-600' : 'text-amber-600'}>{o.paymentStatus}</span></td>
            <td className="text-xs font-black uppercase">{o.status}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {orders.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">No orders today yet.</p>}
  </div>
);

// ---------------------------------------------------------------- Students

const UsersPanel = ({ toast, onError, onPendingChange }: { toast: AdminViewProps['toast']; onError: AdminViewProps['onError']; onPendingChange: (n: number) => void }) => {
  const [data, setData] = useState<{ pending: StudentAccount[]; students: StudentAccount[] } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [topUp, setTopUp] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');

  const load = useCallback(() => api.users().then(d => { setData(d); onPendingChange(d.pending.length); }).catch(onError), [onError, onPendingChange]);
  useEffect(() => { load(); }, [load]);

  const review = async (id: number, action: 'approve' | 'reject') => {
    setBusy(id);
    try { await api.reviewUser(id, action); toast(action === 'approve' ? 'Access granted.' : 'Registration rejected.', 'success'); await load(); }
    catch (e) { onError(e); }
    finally { setBusy(null); }
  };

  const doTopUp = async (id: number) => {
    const amount = parseFloat(topUp[id] || '');
    if (!amount) return;
    setBusy(id);
    try { await api.topUp(id, amount); toast(`Wallet updated by ₹${amount}.`, 'success'); setTopUp(t => ({ ...t, [id]: '' })); await load(); }
    catch (e) { onError(e); }
    finally { setBusy(null); }
  };

  if (!data) return <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-slate-300" /></div>;
  const students = data.students.filter(s => `${s.name} ${s.username} ${s.email}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className={card}>
        <h3 className="text-xl font-black text-slate-900 mb-1">Pending approvals</h3>
        <p className="text-sm text-slate-400 mb-6">{data.pending.length} registration{data.pending.length === 1 ? '' : 's'} waiting.</p>
        {data.pending.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <ShieldCheck size={40} className="mx-auto text-slate-200 mb-2" />
            <p className="font-black text-slate-400 uppercase tracking-widest text-xs">All clear!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.pending.map(u => (
              <div key={u.id} className="p-6 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-slate-300"><UserPlus size={22} /></div>
                  <div>
                    <p className="font-black text-slate-900">{u.name}</p>
                    <p className="text-xs font-bold text-emerald-600 flex items-center gap-1"><Fingerprint size={12} />@{u.username}</p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <p className="flex items-center gap-2"><Mail size={14} /> {u.email}</p>
                  <p className="flex items-center gap-2"><Phone size={14} /> {u.phone}</p>
                  <p className="text-slate-400">Requested {u.timestamp}</p>
                </div>
                <div className="flex gap-2">
                  <button disabled={busy === u.id} onClick={() => review(u.id, 'approve')} className="flex-grow flex items-center justify-center gap-2 bg-slate-900 text-white py-3 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-black disabled:opacity-50">
                    {busy === u.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Grant access
                  </button>
                  <button disabled={busy === u.id} onClick={() => review(u.id, 'reject')} className="px-4 bg-white text-rose-500 border border-rose-100 rounded-xl hover:bg-rose-50 disabled:opacity-50" title="Reject"><X size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={card}>
        <div className="flex flex-wrap gap-4 justify-between items-center mb-6">
          <div>
            <h3 className="text-xl font-black text-slate-900">Students & wallets</h3>
            <p className="text-sm text-slate-400">Record cash/UPI top-ups received at the counter. Use a negative amount to correct a mistake.</p>
          </div>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search students" className={`${input} max-w-xs`} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-widest text-slate-400"><th className="py-2 pr-4">Student</th><th className="pr-4">Contact</th><th className="pr-4">Wallet</th><th>Top up</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map(s => (
                <tr key={s.id}>
                  <td className="py-3 pr-4"><p className="font-black">{s.name}</p><p className="text-xs text-slate-400">@{s.username}</p></td>
                  <td className="pr-4 text-xs text-slate-500">{s.email}<br />{s.phone}</td>
                  <td className="pr-4 font-black text-emerald-700">₹{s.walletBalance.toFixed(2)}</td>
                  <td>
                    <div className="flex gap-2">
                      <input type="number" value={topUp[s.id] ?? ''} onChange={e => setTopUp(t => ({ ...t, [s.id]: e.target.value }))} placeholder="₹" className="w-24 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm" />
                      <button disabled={busy === s.id || !topUp[s.id]} onClick={() => doTopUp(s.id)} className="px-3 py-2 bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase disabled:opacity-40">Add</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {students.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">No approved students yet.</p>}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- Menu editor

const EMPTY_ITEM: Partial<MenuItem> = {
  name: '', category: 'Mains', price: 0, calories: 0, protein: '0g', image: '', description: '', stock: 20,
  isVeg: true, allergens: '', isSpecial: false, isActive: true,
};

const MenuPanel = ({ menu, onChanged, toast, onError }: { menu: MenuItem[]; onChanged: () => void; toast: AdminViewProps['toast']; onError: AdminViewProps['onError'] }) => {
  const [editing, setEditing] = useState<Partial<MenuItem> | null>(null);
  const [saving, setSaving] = useState(false);
  const [stockDraft, setStockDraft] = useState<Record<number, string>>({});
  const categories = Array.from(new Set(['South Indian', 'Mains', 'Healthy', 'Desserts', 'Beverages', ...menu.map(m => m.category)]));

  const save = async (item: Partial<MenuItem>) => {
    setSaving(true);
    try { await api.saveMenuItem(item); toast(`${item.name} saved.`, 'success'); setEditing(null); onChanged(); }
    catch (e) { onError(e); }
    finally { setSaving(false); }
  };

  const saveStock = async (m: MenuItem) => {
    const v = parseInt(stockDraft[m.id] ?? '', 10);
    if (Number.isNaN(v)) return;
    try { await api.setStock(m.id, v); setStockDraft(d => { const n = { ...d }; delete n[m.id]; return n; }); onChanged(); }
    catch (e) { onError(e); }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-black text-slate-900">Menu & stock</h3>
          <p className="text-sm text-slate-400">{menu.length} items. Hidden items are not shown to students.</p>
        </div>
        <button onClick={() => setEditing({ ...EMPTY_ITEM })} className="flex items-center gap-2 px-5 py-3 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700"><Plus size={14} /> Add item</button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-widest text-slate-400"><th className="py-2 pr-4">Item</th><th className="pr-4">Category</th><th className="pr-4">Price</th><th className="pr-4">Stock</th><th className="pr-4">Rating</th><th></th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {menu.map(m => (
              <tr key={m.id} className={m.isActive ? '' : 'opacity-50'}>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    {m.image ? <img src={m.image} alt="" className="w-10 h-10 rounded-lg object-cover" /> : <div className="w-10 h-10 rounded-lg bg-slate-100" />}
                    <div>
                      <p className="font-black">{m.name} {m.isSpecial && <Star size={12} className="inline text-orange-500" fill="currentColor" />}</p>
                      <p className="text-[10px] text-slate-400 font-bold">{m.isVeg ? 'Veg' : 'Non-veg'}{m.isActive ? '' : ' · hidden'}</p>
                    </div>
                  </div>
                </td>
                <td className="pr-4 text-slate-500">{m.category}</td>
                <td className="pr-4 font-bold">₹{m.price}</td>
                <td className="pr-4">
                  <div className="flex gap-1 items-center">
                    <input type="number" min={0} value={stockDraft[m.id] ?? m.stock} onChange={e => setStockDraft(d => ({ ...d, [m.id]: e.target.value }))} className={`w-20 px-2 py-1.5 border rounded-lg text-sm ${m.stock <= 5 ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-slate-50'}`} />
                    {stockDraft[m.id] !== undefined && <button onClick={() => saveStock(m)} className="p-1.5 bg-emerald-600 text-white rounded-lg" title="Save stock"><Save size={12} /></button>}
                  </div>
                </td>
                <td className="pr-4 text-xs text-slate-500">{m.ratingCount ? `${m.avgRating}★ (${m.ratingCount})` : '—'}</td>
                <td className="text-right whitespace-nowrap">
                  <button onClick={() => save({ ...m, isActive: !m.isActive })} className="p-2 text-slate-400 hover:text-slate-700" title={m.isActive ? 'Hide from menu' : 'Show on menu'}>{m.isActive ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  <button onClick={() => setEditing({ ...m })} className="p-2 text-slate-400 hover:text-emerald-600" title="Edit"><Edit2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !saving && setEditing(null)} />
          <form
            onSubmit={e => { e.preventDefault(); save(editing); }}
            className="relative w-full max-w-2xl bg-white rounded-[2rem] shadow-2xl p-6 md:p-8 max-h-[90vh] overflow-y-auto animate-in zoom-in"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black">{editing.id ? `Edit ${editing.name}` : 'New menu item'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400"><X size={22} /></button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><span className={label}>Name</span><input required value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} className={input} /></div>
              <div>
                <span className={label}>Category</span>
                <input list="sc-categories" required value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })} className={input} />
                <datalist id="sc-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
              </div>
              <div><span className={label}>Price (₹)</span><input required type="number" min={1} step="0.5" value={editing.price} onChange={e => setEditing({ ...editing, price: parseFloat(e.target.value) })} className={input} /></div>
              <div><span className={label}>Stock</span><input type="number" min={0} value={editing.stock} onChange={e => setEditing({ ...editing, stock: parseInt(e.target.value, 10) || 0 })} className={input} /></div>
              <div><span className={label}>Calories (kcal)</span><input type="number" min={0} value={editing.calories} onChange={e => setEditing({ ...editing, calories: parseInt(e.target.value, 10) || 0 })} className={input} /></div>
              <div><span className={label}>Protein</span><input value={editing.protein} placeholder="12g" onChange={e => setEditing({ ...editing, protein: e.target.value })} className={input} /></div>
              <div className="md:col-span-2"><span className={label}>Image URL</span><input type="url" value={editing.image} placeholder="https://…" onChange={e => setEditing({ ...editing, image: e.target.value })} className={input} /></div>
              <div className="md:col-span-2"><span className={label}>Description</span><textarea rows={2} value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} className={input} /></div>
              <div className="md:col-span-2"><span className={label}>Allergens (comma separated)</span><input value={editing.allergens} placeholder="dairy, nuts, gluten" onChange={e => setEditing({ ...editing, allergens: e.target.value })} className={input} /></div>
              <div className="md:col-span-2 flex flex-wrap gap-6 text-sm font-bold text-slate-700">
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!editing.isVeg} onChange={e => setEditing({ ...editing, isVeg: e.target.checked })} /> Vegetarian</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!editing.isSpecial} onChange={e => setEditing({ ...editing, isSpecial: e.target.checked })} /> Today's special</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={editing.isActive !== false} onChange={e => setEditing({ ...editing, isActive: e.target.checked })} /> Visible to students</label>
              </div>
            </div>
            <button disabled={saving} className="mt-6 w-full flex items-center justify-center gap-2 bg-slate-900 text-white py-4 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-black disabled:opacity-50">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save item
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- Slots

const SlotsPanel = ({ slots, onChanged, toast, onError }: { slots: TimeSlot[]; onChanged: (s: TimeSlot[]) => void; toast: AdminViewProps['toast']; onError: AdminViewProps['onError'] }) => {
  const [draft, setDraft] = useState<{ id?: string; time: string; cutoffTime: string; capacity: number }>({ time: '12:00', cutoffTime: '11:00', capacity: 20 });

  const save = async () => {
    try { onChanged(await api.saveSlot(draft)); toast('Slot saved.', 'success'); setDraft({ time: '12:00', cutoffTime: '11:00', capacity: 20 }); }
    catch (e) { onError(e); }
  };
  const remove = async (id: string) => {
    if (!confirm('Remove this pickup slot? Existing orders keep their slot.')) return;
    try { onChanged(await api.deleteSlot(id)); toast('Slot removed.', 'info'); }
    catch (e) { onError(e); }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className={`${card} lg:col-span-2`}>
        <h3 className="text-xl font-black text-slate-900 mb-1">Pickup slots</h3>
        <p className="text-sm text-slate-400 mb-6">Capacity applies per day. Students can't order for a slot after its cutoff time.</p>
        <ul className="divide-y divide-slate-100">
          {slots.map(s => (
            <li key={s.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-black">{s.time}</p>
                <p className="text-xs text-slate-400">Order by {s.cutoffTime} · {s.currentOrders}/{s.capacity} booked today</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => setDraft({ id: s.id, time: s.rawTime, cutoffTime: s.rawCutoff, capacity: s.capacity })} className="p-2 text-slate-400 hover:text-emerald-600" title="Edit"><Edit2 size={16} /></button>
                <button onClick={() => remove(s.id)} className="p-2 text-slate-400 hover:text-rose-600" title="Remove"><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className={card}>
        <h3 className="font-black text-slate-900 mb-4 flex items-center gap-2"><Package size={16} /> {draft.id ? 'Edit slot' : 'Add slot'}</h3>
        <div className="space-y-4">
          <div><span className={label}>Pickup time</span><input type="time" value={draft.time} onChange={e => setDraft({ ...draft, time: e.target.value })} className={input} /></div>
          <div><span className={label}>Order cutoff</span><input type="time" value={draft.cutoffTime} onChange={e => setDraft({ ...draft, cutoffTime: e.target.value })} className={input} /></div>
          <div><span className={label}>Capacity (orders per day)</span><input type="number" min={1} value={draft.capacity} onChange={e => setDraft({ ...draft, capacity: parseInt(e.target.value, 10) || 1 })} className={input} /></div>
          <button onClick={save} className="w-full flex items-center justify-center gap-2 bg-slate-900 text-white py-3 rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-black"><Save size={14} /> Save slot</button>
          {draft.id && <button onClick={() => setDraft({ time: '12:00', cutoffTime: '11:00', capacity: 20 })} className="w-full text-[10px] font-black uppercase text-slate-400">Cancel edit</button>}
        </div>
      </div>
    </div>
  );
};

