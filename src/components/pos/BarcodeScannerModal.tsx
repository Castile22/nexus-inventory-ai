import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, X, AlertTriangle, ScanLine, Loader2 } from 'lucide-react';

interface Props {
  /** Raw decoded text. The caller resolves it against products/SKUs. */
  onScan: (code: string) => void;
  onClose: () => void;
}

const READER_ID = 'cashier-cam-reader';

/**
 * Webcam / built-in camera scanner.
 *
 * Uses html5-qrcode, which runs entirely in the browser (no upload, no network)
 * and falls back to typing a code if the camera is unavailable.  Only 1D retail
 * symbologies plus QR are enabled - letting the library decode every format
 * slows the loop down and produces false reads on packaging.
 *
 * Note: getUserMedia only works on `localhost` or HTTPS.  The desktop app is
 * served from http://localhost:3001, which IS a secure context, so this works
 * offline.  Plain http://<LAN-IP> would not.
 */
export const BarcodeScannerModal: React.FC<Props> = ({ onScan, onClose }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting');
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const [lastCode, setLastCode] = useState('');

  useEffect(() => {
    let cancelled = false;

    const emit = (text: string) => {
      const code = text.trim();
      if (!code || handledRef.current) return;
      handledRef.current = true;
      setLastCode(code);
      onScan(code);
      // Give the caller a beat to react, then tear the camera down.
      setTimeout(() => onClose(), 250);
    };

    const start = async () => {
      try {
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
        scannerRef.current = scanner;

        const config = { fps: 12, qrbox: { width: 280, height: 160 }, aspectRatio: 1.7778 };

        try {
          await scanner.start({ facingMode: 'environment' }, config, emit, () => {});
        } catch {
          // Desktop/laptop: no rear camera, so fall back to the first device.
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras.length) throw new Error('Walang camera na nakita sa device na ito.');
          await scanner.start(cameras[0].id, config, emit, () => {});
        }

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
            'Hindi ma-access ang camera. I-allow ang camera permission, o i-type na lang ang barcode sa ibaba.'
        );
      }
    };

    const timer = setTimeout(start, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manual.trim();
    if (!code) return;
    handledRef.current = true;
    setLastCode(code);
    onScan(code);
    setManual('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[68] flex items-center justify-center p-3 bg-black/90 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
              <Camera className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Camera Scanner</h3>
              <p className="text-[11px] text-slate-400">Itapat ang barcode sa frame</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3">
          <div className="relative rounded-xl overflow-hidden bg-black border border-slate-800 min-h-[220px]">
            <div id={READER_ID} className="w-full" />
            {status === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400 bg-black/60">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                <p className="text-xs font-semibold">Binubuksan ang camera…</p>
              </div>
            )}
            {status === 'scanning' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-[280px] h-[160px] rounded-lg border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]" />
              </div>
            )}
          </div>

          {status === 'error' && (
            <div className="mt-3 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-300 leading-relaxed">{error}</p>
            </div>
          )}

          {lastCode && (
            <p className="mt-2 text-[11px] text-emerald-400 font-mono text-center">
              Scanned: {lastCode}
            </p>
          )}

          {/* Always-available fallback */}
          <form onSubmit={submitManual} className="mt-3 flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 focus-within:border-indigo-500">
              <ScanLine className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                value={manual}
                onChange={e => setManual(e.target.value)}
                placeholder="Manual na barcode / SKU…"
                className="flex-1 min-w-0 bg-transparent text-sm font-mono text-white placeholder-slate-500 outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
            >
              Add
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
