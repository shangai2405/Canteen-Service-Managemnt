import React, { useEffect, useState } from 'react';
import { X, Wallet, Loader2, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { api } from '../api';
import type { WalletInfo } from '../types';

export const WalletModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const [info, setInfo] = useState<WalletInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setInfo(null);
    setError(null);
    api.wallet().then(setInfo).catch(e => setError(e.message));
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-in fade-in" onClick={onClose}></div>
      <div className="relative w-full max-w-md bg-white rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in">
        <div className="bg-emerald-600 p-8 text-white">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3"><Wallet size={22} /><h3 className="text-xl font-black">Canteen Wallet</h3></div>
            <button onClick={onClose} className="text-white/70 hover:text-white"><X size={22} /></button>
          </div>
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-100 mt-6">Balance</p>
          <p className="text-4xl font-black">{info ? `₹${info.balance.toFixed(2)}` : '…'}</p>
          <p className="text-xs text-emerald-100 mt-3">Top up with cash or UPI at the canteen counter. Wallet orders are paid instantly and refunded automatically if cancelled.</p>
        </div>
        <div className="p-8 max-h-80 overflow-y-auto no-scrollbar">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Recent activity</p>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          {!info && !error && <Loader2 className="animate-spin text-slate-300 mx-auto" />}
          {info && info.transactions.length === 0 && <p className="text-sm text-slate-400">No transactions yet.</p>}
          <ul className="space-y-3">
            {info?.transactions.map((t, i) => (
              <li key={i} className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${t.amount >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                  {t.amount >= 0 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                </div>
                <div className="flex-grow">
                  <p className="text-sm font-black text-slate-800 capitalize">{t.type === 'order' ? t.reference : `${t.type} · ${t.reference}`}</p>
                  <p className="text-[10px] text-slate-400 font-bold">{t.date}</p>
                </div>
                <p className={`font-black ${t.amount >= 0 ? 'text-emerald-600' : 'text-slate-700'}`}>{t.amount >= 0 ? '+' : '−'}₹{Math.abs(t.amount).toFixed(2)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
