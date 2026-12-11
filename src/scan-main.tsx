import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { ScanLine, Camera, CheckCircle2, XCircle, Wifi, WifiOff, RotateCcw, Loader2, Keyboard } from 'lucide-react';
import './index.css';
import { api } from './services/api';

const READER_ID = 'phone-scan-reader';

interface LastResult {
  code: string;
  found: boolean;
  name?: string | null;
  price?: number | null;
  message?: string;
}

/**
 * Phone scanner page.
 *
 * Served over HTTPS from :3443 because mobile browsers only allow camera
 * access in a secure context.  It does not talk to the cashier directly: every
 * decode is POSTed to /api/scan on this same origin, the server resolves it
 * against SQLite and pushes it to the desktop over SSE.
 *
 * After a successful read the camera pauses on purpose.  A phone pointed at a
 * label re-reads it every frame, and without the pause the same item would be
 * added to the order again every couple of seconds.
 */
const PhoneScanner: React.FC = () => {
  const [running, setRunning] = useState(true);
  const [restartKey, setRestartKey] = useState(0);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'paused' | 'error'>('starting');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [last, setLast] = useState<LastResult | null>(null);
  const [history, setHistory] = useState<LastResult[]>([]);
  const [manual, setManual] = useState('');
  const [sending, setSending] = useState(false);

  const lastCodeRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const busyRef = useRef(false);

  /* ------------------------- connection badge ------------------------- */
  useEffect(() => {
    const es = new EventSource('/api/scan/stream?role=phone');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  /* --------------------------- submit a code -------------------------- */
  const submitCode = useCallback(async (raw: string) => {
    const code = raw.trim();
    if (!code || busyRef.current) return;

    const now = Date.now();
    if (lastCodeRef.current.code === code && now - lastCodeRef.current.at < 1500) return;
    lastCodeRef.current = { code, at: now };
    busyRef.current = true;
    setSending(true);

    try {
      const result = await api.submitScan(code, 'phone');
      if (result?.ignored) return;

      const entry: LastResult = {
        code,
        found: !!result.found,
        name: result.productName,
        price: result.price,
        message: result.found ? undefined : 'Walang tumugmang produkto'
      };

      setLast(entry);
      if (result.found) {
        setHistory(prev => [entry, ...prev].slice(0, 5));
        if (navigator.vibrate) navigator.vibrate(60);
        // Found: pause so one label cannot be added twice.
        setRunning(false);
        setStatus('paused');
      } else if (navigator.vibrate) {
        navigator.vibrate([40, 60, 40]);
      }
    } catch (err: any) {
      setLast({ code, found: false, message: err?.message || 'Hindi maabot ang server' });
      setRunning(false);
      setStatus('paused');
    } finally {
      busyRef.current = false;
      setSending(false);
    }
  }, []);

  const submitRef = useRef(submitCode);
  submitRef.current = submitCode;

  /* ----------------------------- camera ------------------------------- */
  useEffect(() => {
    if (!running) return;

    let cancelled = false;
    setStatus('starting');
    setError('');

    const scanner = new Html5Qrcode(READER_ID, {
      verbose: false,
      formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.ITF,
        Html5QrcodeSupportedFormats.CODABAR,
        Html5QrcodeSupportedFormats.QR_CODE
      ]
    });

    const onDecoded = (text: string) => {
      void submitRef.current(text);
    };

    const config = { fps: 12, qrbox: { width: 270, height: 150 }, aspectRatio: 1.7778 };

    (async () => {
      try {
        await scanner.start({ facingMode: 'environment' }, config, onDecoded, () => {});
        if (cancelled) {
          await scanner.stop().catch(() => {});
          return;
        }
        setStatus('scanning');
      } catch {
        // Tablets/older phones sometimes refuse facingMode; fall back to any camera.
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras.length) throw new Error('Walang camera na nakita.');
          const preferred =
            cameras.find(c => /back|rear|environment/i.test(c.label)) || cameras[cameras.length - 1];
          await scanner.start(preferred.id, config, onDecoded, () => {});
          if (cancelled) {
            await scanner.stop().catch(() => {});
            return;
          }
          setStatus('scanning');
        } catch (err: any) {
          if (cancelled) return;
          setStatus('error');
          setError(
            err?.message ||
              'Hindi mabuksan ang camera. I-allow ang camera permission sa browser, tapos pindutin ang Retry.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      scanner
        .stop()
        .then(() => scanner.clear())
        .catch(() => {});
    };
  }, [running, restartKey]);

  const resume = () => {
    setLast(null);
    setRunning(true);
  };

  const retry = () => {
    setRunning(true);
    setRestartKey(k => k + 1);
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manual.trim();
    if (!code) return;
    setManual('');
    void submitCode(code);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-slate-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
          <ScanLine className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold leading-tight">Nexus Phone Scanner</h1>
          <p className="text-[11px] text-slate-400 leading-tight">Offline · walang internet</p>
        </div>
        <div
          className={`ml-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold ${
            connected
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-slate-700 bg-slate-900 text-slate-400'
          }`}
        >
          {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {connected ? 'LINKED' : 'OFFLINE'}
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
        {/* Camera */}
        <div className="rounded-2xl overflow-hidden border border-slate-800 bg-black relative">
          <div id={READER_ID} className="w-full min-h-[240px]" />

          {(status === 'starting' || sending) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-slate-300">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
              <p className="text-xs font-semibold">
                {sending ? 'Ipinapadala…' : 'Binubuksan ang camera…'}
              </p>
            </div>
          )}

          {status === 'scanning' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-[270px] h-[150px] rounded-xl border-2 border-emerald-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]" />
            </div>
          )}

          {status === 'paused' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 px-6 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              <p className="text-sm font-bold text-white">Na-scan na!</p>
              <button
                onClick={resume}
                className="mt-1 px-6 py-3.5 rounded-2xl bg-indigo-600 active:scale-95 text-white text-sm font-bold flex items-center gap-2 shadow-lg shadow-indigo-600/30"
              >
                <Camera className="w-5 h-5" />
                Scan next item
              </button>
            </div>
          )}
        </div>

        {status === 'error' && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30">
            <p className="text-xs text-rose-300 leading-relaxed">{error}</p>
            <button
              onClick={retry}
              className="mt-2 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Retry camera
            </button>
          </div>
        )}

        {/* Result */}
        {last && (
          <div
            className={`p-4 rounded-2xl border flex items-start gap-3 ${
              last.found
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-rose-500/10 border-rose-500/40'
            }`}
          >
            {last.found ? (
              <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-7 h-7 text-rose-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-base font-bold text-white leading-tight">
                {last.found ? last.name : 'Hindi mahanap'}
              </p>
              <p className="text-xs text-slate-400 font-mono mt-0.5">{last.code}</p>
              {last.found ? (
                <p className="text-sm font-bold text-emerald-400 mt-1">
                  ₱{Number(last.price || 0).toFixed(2)}
                </p>
              ) : (
                <p className="text-xs text-rose-300 mt-1">
                  {last.message || 'Walang tugmang produkto sa inventory.'}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Manual fallback */}
        <form onSubmit={submitManual} className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 h-12 px-3 rounded-xl bg-slate-900 border border-slate-700 focus-within:border-indigo-500">
            <Keyboard className="w-4 h-4 text-slate-500 shrink-0" />
            <input
              value={manual}
              onChange={e => setManual(e.target.value)}
              placeholder="I-type ang barcode…"
              inputMode="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              enterKeyHint="send"
              className="flex-1 min-w-0 bg-transparent text-base font-mono text-white placeholder-slate-500 outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-12 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700"
          >
            Send
          </button>
        </form>

        {/* History */}
        {history.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 px-1">
              Na-scan ngayon
            </p>
            <div className="space-y-1.5">
              {history.map((h, i) => (
                <div
                  key={`${h.code}-${i}`}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-200 truncate flex-1">{h.name}</span>
                  <span className="text-[11px] font-mono text-emerald-400">
                    ₱{Number(h.price || 0).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-[10px] text-slate-500 leading-relaxed pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          Kung may cert warning: tap <span className="text-slate-300 font-semibold">Advanced</span> →{' '}
          <span className="text-slate-300 font-semibold">Proceed</span> (isang beses lang). Kailangan bukas
          ang Cashier sa laptop para pumasok ang mga scan.
        </p>
      </main>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<PhoneScanner />);
