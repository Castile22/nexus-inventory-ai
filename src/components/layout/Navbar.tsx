import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Sparkles, RefreshCw, ShoppingBag, Store, Coffee, Wrench, Activity, Shirt, ShieldCheck, ChevronDown, Layers } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { profile, cart, setActiveTab, setIsNlpDrawerOpen, refreshData, switchBusinessPreset } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshData();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const industries = [
    { type: 'retail', label: 'Retail & Grocery', icon: ShoppingBag, color: 'text-sky-400' },
    { type: 'food_beverage', label: 'Coffee & Bakery (BOM)', icon: Coffee, color: 'text-amber-400' },
    { type: 'hardware', label: 'Hardware & Tools (Serials)', icon: Wrench, color: 'text-purple-400' },
    { type: 'pharmacy', label: 'Pharmacy (FEFO Expiry)', icon: Activity, color: 'text-emerald-400' },
    { type: 'apparel', label: 'Fashion & Apparel (Variants)', icon: Shirt, color: 'text-pink-400' }
  ];

  // Preset ids stored in business_profile are 'fb'/'pharma', while the
  // Navbar labels key off the longer names.
  const presetToIndustry: Record<string, string> = { fb: 'food_beverage', pharma: 'pharmacy' };
  const activeType = presetToIndustry[profile?.type || ''] || profile?.type;
  const current = industries.find(i => i.type === activeType) || industries[0];
  const CurrentIcon = current.icon;

  return (
    <header className="h-16 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3 lg:gap-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm text-white tracking-tight">NEXUS</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-mono font-semibold">AI v2.6</span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium truncate max-w-[160px]">{profile?.name || 'Enterprise'}</p>
          </div>
        </div>

        <div className="relative">
          <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:border-slate-600 text-xs font-medium text-slate-200">
            <CurrentIcon className={`w-4 h-4 ${current.color}`} />
            <span className="hidden md:inline">{current.label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
          </button>

          {isOpen && (
            <div className="absolute left-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-1.5 z-50 animate-fade-in" onMouseLeave={() => setIsOpen(false)}>
              <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Switch Mode</div>
              {industries.map(ind => {
                const IndIcon = ind.icon;
                const isSel = profile?.type === ind.type;
                return (
                  <button
                    key={ind.type}
                    onClick={() => { setIsOpen(false); switchBusinessPreset(ind.type); }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${isSel ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}
                  >
                    <IndIcon className={`w-4 h-4 ${ind.color}`} />
                    <span>{ind.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 lg:gap-3">
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>100% Offline Engine</span>
        </div>

        <button onClick={handleRefresh} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent transition-all">
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
        </button>

        <button onClick={() => setActiveTab('pos')} className="relative flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200">
          <Store className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">POS Cart</span>
          {cart.length > 0 && (
            <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-[10px] font-bold flex items-center justify-center -mr-1">
              {cart.reduce((a, b) => a + b.quantity, 0)}
            </span>
          )}
        </button>

        <button onClick={() => setIsNlpDrawerOpen(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all">
          <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-pulse" />
          <span>Ask AI</span>
        </button>
      </div>
    </header>
  );
};
