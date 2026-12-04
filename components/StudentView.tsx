import React, { useState, useMemo } from 'react';
import {
  Zap, Clock, Utensils, Coffee, Pizza, Soup, LayoutGrid, Plus, Flame, Dumbbell, Sparkles, Leaf, Dessert,
  Heart, Star, Search, Wand2, Drumstick,
} from 'lucide-react';
import { MenuItem, Recommendation } from '../types';

interface StudentViewProps {
  menu: MenuItem[];
  recommendations: Recommendation[];
  favourites: number[];
  onToggleFavourite: (id: number) => void;
  onAddToCart: (item: MenuItem) => void;
  onOpenBot: () => void;
  aiEnabled: boolean;
}

type MenuTab = 'all' | 'favourites' | 'popular' | string;
type DietFilter = 'veg' | 'nonveg' | 'protein' | 'light';

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  'South Indian': <Soup size={14} />,
  Mains: <Pizza size={14} />,
  Healthy: <Leaf size={14} />,
  Desserts: <Dessert size={14} />,
  Beverages: <Coffee size={14} />,
};

const proteinGrams = (p: string) => parseFloat(p) || 0;

export const VegMark = ({ isVeg }: { isVeg: boolean }) => (
  <span
    title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
    className={`inline-flex items-center justify-center w-4 h-4 border-2 rounded-sm shrink-0 ${isVeg ? 'border-emerald-600' : 'border-rose-700'}`}
  >
    <span className={`w-1.5 h-1.5 rounded-full ${isVeg ? 'bg-emerald-600' : 'bg-rose-700'}`} />
  </span>
);

export const StudentView = ({ menu, recommendations, favourites, onToggleFavourite, onAddToCart, onOpenBot, aiEnabled }: StudentViewProps) => {
  const [activeTab, setActiveTab] = useState<MenuTab>('all');
  const [diet, setDiet] = useState<DietFilter[]>([]);
  const [query, setQuery] = useState('');

  const categories = useMemo(() => Array.from(new Set(menu.map(m => m.category))), [menu]);
  const specials = useMemo(() => menu.filter(m => m.isSpecial && m.stock > 0), [menu]);

  const filteredMenu = useMemo(() => {
    let list = menu;
    if (activeTab === 'favourites') list = list.filter(m => favourites.includes(m.id));
    else if (activeTab === 'popular') list = list.filter(m => m.popularity > 200);
    else if (activeTab !== 'all') list = list.filter(m => m.category === activeTab);

    if (diet.includes('veg')) list = list.filter(m => m.isVeg);
    if (diet.includes('nonveg')) list = list.filter(m => !m.isVeg);
    if (diet.includes('protein')) list = list.filter(m => proteinGrams(m.protein) >= 15);
    if (diet.includes('light')) list = list.filter(m => m.calories <= 300);

    const q = query.trim().toLowerCase();
    if (q) list = list.filter(m => `${m.name} ${m.description} ${m.category}`.toLowerCase().includes(q));
    // Sold-out items go to the end.
    return [...list].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  }, [menu, activeTab, diet, query, favourites]);

  const toggleDiet = (d: DietFilter) => {
    setDiet(prev => {
      if (prev.includes(d)) return prev.filter(x => x !== d);
      const next = prev.filter(x => !(d === 'veg' && x === 'nonveg') && !(d === 'nonveg' && x === 'veg'));
      return [...next, d];
    });
  };

  const tabs: { id: MenuTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All Items', icon: <LayoutGrid size={14} /> },
    { id: 'favourites', label: 'Favourites', icon: <Heart size={14} /> },
    { id: 'popular', label: 'Best Sellers', icon: <Zap size={14} /> },
    ...categories.map(c => ({ id: c, label: c, icon: CATEGORY_ICONS[c] ?? <Utensils size={14} /> })),
  ];

  const dietChips: { id: DietFilter; label: string; icon: React.ReactNode }[] = [
    { id: 'veg', label: 'Veg only', icon: <Leaf size={12} /> },
    { id: 'nonveg', label: 'Non-veg', icon: <Drumstick size={12} /> },
    { id: 'protein', label: 'High protein (15g+)', icon: <Dumbbell size={12} /> },
    { id: 'light', label: 'Under 300 kcal', icon: <Flame size={12} /> },
  ];

  const showSuggestions = recommendations.length > 0 && activeTab === 'all' && !query && diet.length === 0;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
      {/* Today's specials */}
      {specials.length > 0 && (
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-[2rem] p-6 text-white flex flex-col md:flex-row md:items-center gap-4 shadow-xl shadow-orange-500/10">
          <div className="flex items-center gap-3 shrink-0">
            <Star size={22} fill="currentColor" />
            <p className="font-black uppercase tracking-widest text-xs">Today's specials</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {specials.map(s => (
              <button key={s.id} onClick={() => onAddToCart(s)} className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-xs font-black transition-colors flex items-center gap-2">
                {s.name} · ₹{s.price} <Plus size={12} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Smart recommendations */}
      {showSuggestions && (
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Wand2 size={18} className="text-emerald-600" />
            <h2 className="font-black text-slate-900 text-lg">Suggested for you</h2>
          </div>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {recommendations.map(r => (
              <div key={r.id} className="min-w-[15rem] max-w-[15rem] bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col">
                <div className="h-28 relative">
                  {r.image ? <img src={r.image} alt={r.name} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-slate-100" />}
                  <span className="absolute bottom-2 left-2 bg-white/95 text-emerald-700 text-[9px] font-black px-2 py-1 rounded-lg">{r.reason}</span>
                </div>
                <div className="p-4 flex items-center gap-2">
                  <VegMark isVeg={r.isVeg} />
                  <div className="flex-grow min-w-0">
                    <p className="font-black text-sm truncate">{r.name}</p>
                    <p className="text-[10px] text-slate-400 font-bold">₹{r.price} · {r.calories} kcal</p>
                  </div>
                  <button onClick={() => onAddToCart(r)} className="w-9 h-9 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-emerald-600 transition-colors" title="Add to basket"><Plus size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Nutri-Bot banner */}
      {aiEnabled && (
        <div onClick={onOpenBot} className="group relative bg-slate-900 rounded-[2.5rem] p-8 overflow-hidden cursor-pointer hover:shadow-2xl hover:shadow-emerald-500/10 transition-all border border-slate-800">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full -mr-32 -mt-32 blur-3xl group-hover:bg-emerald-500/20 transition-colors"></div>
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-emerald-500 rounded-3xl flex items-center justify-center text-white shadow-lg"><Sparkles size={32} /></div>
              <div className="text-center md:text-left">
                <h2 className="text-2xl font-black text-white tracking-tight">Meet Nutri-Bot AI</h2>
                <p className="text-slate-400 text-sm font-medium mt-1">Get personalised picks for your calorie, protein or budget goals.</p>
              </div>
            </div>
            <button className="px-8 py-3.5 bg-white text-slate-900 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-white transition-all">Start Chatting</button>
          </div>
        </div>
      )}

      {/* Search + filters */}
      <div className="space-y-4 pb-6 border-b border-slate-200">
        <div className="relative max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search dosa, biriyani, coffee…" className="w-full pl-12 pr-4 py-3.5 bg-white border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 text-sm font-medium" />
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                activeTab === tab.id ? 'bg-slate-900 text-white shadow-xl' : 'bg-white text-slate-400 hover:text-slate-600 hover:bg-slate-100 border border-slate-100'
              }`}
            >
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {dietChips.map(c => (
            <button
              key={c.id}
              onClick={() => toggleDiet(c.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black border transition-all ${
                diet.includes(c.id) ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
              }`}
            >
              {c.icon}{c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
        {filteredMenu.map(item => {
          const soldOut = item.stock <= 0;
          const fav = favourites.includes(item.id);
          return (
            <div key={item.id} className={`bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-sm hover:shadow-2xl transition-all flex flex-col group relative ${soldOut ? 'opacity-60' : ''}`}>
              {item.popularity > 200 && !soldOut && (
                <div className="absolute top-4 left-4 z-10 bg-orange-500 text-white px-3 py-1.5 rounded-xl text-[8px] font-black uppercase tracking-widest flex items-center gap-1 shadow-lg shadow-orange-500/20">
                  <Zap size={10} fill="currentColor" /> Best Seller
                </div>
              )}
              <button
                onClick={() => onToggleFavourite(item.id)}
                className={`absolute top-14 right-4 z-10 w-9 h-9 rounded-xl flex items-center justify-center shadow-sm transition-colors ${fav ? 'bg-rose-500 text-white' : 'bg-white/95 text-slate-400 hover:text-rose-500'}`}
                title={fav ? 'Remove from favourites' : 'Add to favourites'}
              >
                <Heart size={16} fill={fav ? 'currentColor' : 'none'} />
              </button>
              <div className="h-48 overflow-hidden relative">
                {item.image ? <img src={item.image} alt={item.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" /> : <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-300"><Utensils size={40} /></div>}
                <div className="absolute top-4 right-4 bg-white/95 px-3 py-1.5 rounded-xl font-black text-emerald-700 text-xs shadow-sm">₹{item.price}</div>
                {soldOut && <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white font-black uppercase tracking-widest text-sm">Sold out</div>}
              </div>
              <div className="p-6 flex-grow flex flex-col">
                <div className="flex justify-between items-start gap-2 mb-1">
                  <h3 className="font-black text-slate-900 leading-tight group-hover:text-emerald-600 transition-colors flex items-center gap-2"><VegMark isVeg={item.isVeg} />{item.name}</h3>
                  <span className="text-[8px] font-black uppercase text-slate-300 tracking-tighter shrink-0">{item.category}</span>
                </div>
                {item.ratingCount > 0 && (
                  <p className="flex items-center gap-1 text-[10px] font-black text-amber-500 mb-1"><Star size={10} fill="currentColor" /> {item.avgRating} <span className="text-slate-300">({item.ratingCount})</span></p>
                )}
                <p className="text-[10px] text-slate-400 mb-4 line-clamp-2 leading-relaxed">{item.description}</p>

                <div className="flex flex-wrap items-center gap-y-2 gap-x-2 text-[9px] font-black uppercase tracking-widest mb-5">
                  <span className="flex items-center gap-1 bg-orange-50 text-orange-600 px-2 py-1 rounded-lg"><Flame size={10} /> {item.calories} kcal</span>
                  <span className="flex items-center gap-1 bg-blue-50 text-blue-600 px-2 py-1 rounded-lg"><Dumbbell size={10} /> {item.protein}</span>
                  {!soldOut && item.stock <= 5 && <span className="flex items-center gap-1 bg-rose-50 text-rose-600 px-2 py-1 rounded-lg"><Clock size={10} /> Only {item.stock} left</span>}
                </div>
                {item.allergens && <p className="text-[9px] text-slate-400 font-bold mb-4">Contains: {item.allergens}</p>}

                <button
                  disabled={soldOut}
                  onClick={() => onAddToCart(item)}
                  className="mt-auto w-full py-4 bg-slate-50 text-slate-900 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all shadow-sm active:scale-95 flex items-center justify-center gap-2 disabled:hover:bg-slate-50 disabled:hover:text-slate-400 disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  <Plus size={14} /> {soldOut ? 'Sold out' : 'Add to Basket'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredMenu.length === 0 && (
        <div className="text-center py-20 bg-white rounded-[3rem] border border-dashed border-slate-200">
          <Utensils size={40} className="mx-auto text-slate-200 mb-4" />
          <p className="text-slate-400 font-black uppercase text-xs tracking-widest">
            {activeTab === 'favourites' ? 'Tap the heart on any dish to save it here' : 'No items match these filters'}
          </p>
        </div>
      )}
    </div>
  );
};
