import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

export const Toasts = ({ toasts }: { toasts: ToastMessage[] }) => (
  <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] flex flex-col gap-2 w-[min(92vw,26rem)] pointer-events-none" aria-live="polite">
    {toasts.map(t => (
      <div
        key={t.id}
        className={`animate-in zoom-in flex items-start gap-3 px-5 py-4 rounded-2xl shadow-2xl text-sm font-bold pointer-events-auto ${
          t.kind === 'success' ? 'bg-emerald-600 text-white' : t.kind === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
        }`}
      >
        {t.kind === 'success' ? <CheckCircle2 size={18} className="shrink-0 mt-0.5" /> : t.kind === 'error' ? <AlertCircle size={18} className="shrink-0 mt-0.5" /> : <Info size={18} className="shrink-0 mt-0.5" />}
        <p className="leading-snug">{t.text}</p>
      </div>
    ))}
  </div>
);
