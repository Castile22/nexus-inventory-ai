import React, { useEffect, useState } from 'react';
import { Store, LogOut, Smartphone, Clock, ShieldCheck, Maximize2, Minimize2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface Props {
  /** True while the Android scan page holds an open SSE connection. */
  phoneOnline: boolean;
  /** Number of connected scanner clients (phone + any other tab). */
  scanners: number;
  onExit: () => void;
}

/**
 * Cashier top bar.
 *
 * Deliberately contains NO navigation. The cashier must not be able to wander
 * into analytics, purchasing or settings mid-transaction, so the only ways out
 * are the PIN-protected Exit button and the browser back button.
 */
export const CashierHeader: React.FC<Props> = ({ phoneOnline, scanners, onExit }) => {
  const { profile } = useApp();
  const [now, setNow] = useState<Date>(new Date());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(!!document.fullscreenElement);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // iOS Safari refuses fullscreen on non-video elements; the app still works.
    }
  };

  const time = now.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  const date = now.toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  return (
    <header className="h-16 shrink-0 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-5 gap-4 select-none">
      {/* Identity */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/30">
          <Store className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-white truncate">
            {profile?.name || 'Nexus Store'}
          </h1>
          <p className="text-[10px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            <span>Cashier Mode · Offline</span>
          </p>
        </div>
      </div>

      {/* Status cluster */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Phone / scanner link */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
            phoneOnline
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-slate-800/60 border-slate-700 text-slate-400'
          }`}
          title={phoneOnline ? 'Scanner connected' : 'No scanner connected'}
        >
          <Smartphone className="w-4 h-4" />
          <span className="relative flex w-2 h-2">
            {phoneOnline && (
              <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            )}
            <span
              className={`relative inline-flex w-2 h-2 rounded-full ${
                phoneOnline ? 'bg-emerald-400' : 'bg-slate-500'
              }`}
            />
          </span>
          <span>{phoneOnline ? 'Phone connected' : 'No phone'}</span>
          {scanners > 1 && (
            <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-[9px]">
              ×{scanners}
            </span>
          )}
        </div>

        {/* Clock */}
        <div className="hidden sm:flex flex-col items-end leading-tight">
          <span className="font-mono text-sm font-bold text-white tabular-nums">{time}</span>
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" />
            {date}
          </span>
        </div>

        {/* Fullscreen - turns a tablet into a locked-down till */}
        <button
          onClick={toggleFullscreen}
          className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen (tablet kiosk)'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Exit */}
        <button
          onClick={onExit}
          className="flex items-center gap-2 px-4 h-10 rounded-xl bg-slate-800 hover:bg-rose-600/20 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-300 text-xs font-bold transition-colors"
          title="Exit cashier mode (PIN required)"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden md:inline">Exit</span>
        </button>
      </div>
    </header>
  );
};
