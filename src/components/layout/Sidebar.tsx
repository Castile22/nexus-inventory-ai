import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  ShoppingBasket,
  Boxes,
  BrainCircuit,
  Truck,
  Settings,
  Sparkles,
  HelpCircle
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, setIsNlpDrawerOpen } = useApp();

  const navItems: { id: string; label: string; icon: any; badge?: string; external?: boolean }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    // Opens the dedicated cashier shell in the same tab. It is a real page
    // rather than a tab so the till has no admin navigation at all.
    { id: '__cashier', label: 'Open Cashier', icon: ShoppingBasket, external: true },
    { id: 'inventory', label: 'Inventory & Catalog', icon: Boxes },
    { id: 'analytics', label: 'AI Analytics Hub', icon: BrainCircuit, badge: 'AI' },
    { id: 'purchasing', label: 'Purchasing & POs', icon: Truck },
    { id: 'settings', label: 'Settings & Models', icon: Settings }
  ];

  return (
    <aside className="w-20 lg:w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0 select-none">
      {/* Nav List */}
      <div className="p-3 space-y-1.5">
        <div className="hidden lg:block px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Core Operations
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              title={item.label}
              onClick={() => {
                if (item.external) {
                  window.location.href = '/cashier';
                  return;
                }
                setActiveTab(item.id);
              }}
              className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all group relative ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              <Icon className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-105 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-400'}`} />
              <span className="hidden lg:inline truncate">{item.label}</span>
              {item.badge && (
                <span className="hidden lg:inline-block ml-auto px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom AI Quick Card */}
      <div className="p-3">
        <div className="hidden lg:block p-3.5 rounded-2xl bg-gradient-to-b from-slate-800/80 to-slate-900 border border-slate-700/80 shadow-inner">
          <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs mb-1">
            <Sparkles className="w-4 h-4 text-yellow-300 animate-spin-slow" />
            <span>Nexus AI Copilot</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
            Offline natural language intent processor & statistical forecasting.
          </p>
          <button
            onClick={() => setIsNlpDrawerOpen(true)}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
          >
            <span>Launch Query Drawer</span>
          </button>
        </div>

        <div className="mt-2 text-center text-[10px] text-slate-400 py-1 hidden lg:block">
          Offline SQLite WAL Mode • v2.6.0
        </div>
      </div>
    </aside>
  );
};
