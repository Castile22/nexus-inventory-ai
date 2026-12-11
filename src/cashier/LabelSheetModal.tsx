import React, { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Tags, X, ScanLine, CheckCircle2, AlertTriangle, Minus, Plus } from 'lucide-react';

interface Props {
  products: any[];
  onClose: () => void;
}

/** Pick the most retail-correct symbology for a code, with a safe fallback. */
function detectFormat(code: string): string {
  if (/^\d{13}$/.test(code)) return 'EAN13';
  if (/^\d{12}$/.test(code)) return 'UPC';
  if (/^\d{8}$/.test(code)) return 'EAN8';
  return 'CODE128';
}

/** One scannable label. White background, black bars - a dark label will not decode. */
const BarcodeLabel: React.FC<{ product: any; large: boolean }> = ({ product, large }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const code = String(product.barcode || product.sku || '').trim();
    if (!code) return;

    const options = {
      format: detectFormat(code),
      width: large ? 2.6 : 2,
      height: large ? 78 : 58,
      displayValue: true,
      fontSize: large ? 16 : 13,
      font: 'monospace',
      textMargin: 4,
      margin: 8,
      background: '#ffffff',
      lineColor: '#000000'
    };

    try {
      JsBarcode(canvas, code, options);
      setFailed(false);
    } catch {
      // Bad checksum / unsupported payload - still render something scannable.
      try {
        JsBarcode(canvas, code, { ...options, format: 'CODE128' });
        setFailed(false);
      } catch {
        setFailed(true);
      }
    }
  }, [product.barcode, product.sku, large]);

  return (
    <div className="bg-white rounded-lg p-2.5 border border-slate-300 shadow-sm break-inside-avoid">
      <p className="text-[11px] font-bold text-slate-900 leading-tight line-clamp-2 text-center">
        {product.name}
      </p>
      <p className="text-[10px] text-slate-500 font-mono text-center">
        {product.sku}
      </p>
      {failed ? (
        <p className="text-[10px] text-rose-600 font-bold text-center py-6">
          Cannot render barcode
        </p>
      ) : (
        <canvas ref={canvasRef} className="mx-auto max-w-full" />
      )}
      <p className="text-[10px] font-bold text-slate-700 text-center">
        ₱{Number(product.selling_price || 0).toFixed(2)}
      </p>
    </div>
  );
};

/**
 * On-screen label sheet.
 *
 * The demo has no printer, so the labels ARE the screen: each product renders a
 * white card with a black-on-white symbol big enough for a phone camera to read
 * straight off the laptop display.
 *
 * The "scan to verify" box is the important part - it proves the printed code
 * actually resolves to the product before the cashier scans a real item.
 */
export const LabelSheetModal: React.FC<Props> = ({ products, onClose }) => {
  const [copies, setCopies] = useState<Record<string, number>>({});
  const [large, setLarge] = useState(true);
  const [verify, setVerify] = useState('');
  const [verified, setVerified] = useState<'idle' | 'ok' | 'err'>('idle');
  const [verifiedName, setVerifiedName] = useState('');

  const withCode = useMemo(
    () => products.filter(p => String(p.barcode || p.sku || '').trim().length > 0),
    [products]
  );
  const missingCode = products.length - withCode.length;

  // Default one label per product the first time the sheet opens.
  useEffect(() => {
    setCopies(prev => {
      const next = { ...prev };
      withCode.forEach(p => {
        if (next[p.id] === undefined) next[p.id] = 1;
      });
      return next;
    });
  }, [withCode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const flat = withCode.flatMap(p => Array.from({ length: copies[p.id] ?? 0 }, (_, i) => ({ p, i })));

  const setCopyCount = (id: string, delta: number) => {
    setCopies(prev => ({ ...prev, [id]: Math.min(6, Math.max(0, (prev[id] ?? 0) + delta)) }));
  };

  const runVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const code = verify.trim();
    if (!code) return;
    const match = products.find(
      p => String(p.barcode || '').trim() === code || String(p.sku || '').trim() === code
    );
    if (match) {
      setVerified('ok');
      setVerifiedName(match.name);
    } else {
      setVerified('err');
      setVerifiedName('');
    }
    setVerify('');
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center p-3 bg-black/85 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Tags className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Barcode Label Sheet</h3>
              <p className="text-[11px] text-slate-400">
                Ipakita sa phone camera — walang printer na kailangan
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLarge(v => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300 hover:text-white"
            >
              {large ? 'Large labels' : 'Small labels'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Verify bar */}
        <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-950/50 shrink-0">
          <form onSubmit={runVerify} className="flex items-center gap-2">
            <ScanLine className="w-4 h-4 text-indigo-400 shrink-0" />
            <input
              value={verify}
              onChange={e => {
                setVerify(e.target.value);
                setVerified('idle');
              }}
              placeholder="I-scan o i-type ang barcode dito para i-verify…"
              className={`flex-1 min-w-0 h-9 px-3 rounded-lg bg-slate-900 border text-sm font-mono text-white outline-none ${
                verified === 'ok'
                  ? 'border-emerald-500'
                  : verified === 'err'
                    ? 'border-rose-500'
                    : 'border-slate-700 focus:border-indigo-500'
              }`}
            />
            <button
              type="submit"
              className="px-3 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
            >
              Verify
            </button>
            {verified === 'ok' && (
              <span className="flex items-center gap-1 text-emerald-400 text-xs font-bold shrink-0">
                <CheckCircle2 className="w-4 h-4" /> {verifiedName}
              </span>
            )}
            {verified === 'err' && (
              <span className="flex items-center gap-1 text-rose-400 text-xs font-bold shrink-0">
                <AlertTriangle className="w-4 h-4" /> Not found
              </span>
            )}
          </form>
          {missingCode > 0 && (
            <p className="mt-1.5 text-[10px] text-amber-400 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {missingCode} product{missingCode > 1 ? 's' : ''} walang barcode — hindi kasama sa sheet.
            </p>
          )}
        </div>

        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Product/copy picker */}
          <div className="w-56 shrink-0 border-r border-slate-800 overflow-y-auto p-2 space-y-1.5 bg-slate-950/30">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 px-1 py-1">
              Labels ({flat.length})
            </p>
            {withCode.length === 0 ? (
              <p className="text-[11px] text-slate-500 px-1">
                Wala pang product na may barcode.
              </p>
            ) : (
              withCode.map(p => (
                <div
                  key={p.id}
                  className="flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-900 border border-slate-800"
                >
                  <span className="flex-1 min-w-0 text-[11px] font-semibold text-slate-200 truncate">
                    {p.name}
                  </span>
                  <button
                    onClick={() => setCopyCount(p.id, -1)}
                    className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
                    aria-label="Less"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-5 text-center text-[11px] font-mono font-bold text-white">
                    {copies[p.id] ?? 0}
                  </span>
                  <button
                    onClick={() => setCopyCount(p.id, 1)}
                    className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
                    aria-label="More"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Sheet */}
          <div className="flex-1 min-w-0 overflow-y-auto p-3 bg-slate-100">
            {flat.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
                <Tags className="w-10 h-10 mb-2 text-slate-400" />
                <p className="text-sm font-semibold">Walang label na pipiliin</p>
                <p className="text-xs mt-1">Dagdagan ang copies sa kaliwa.</p>
              </div>
            ) : (
              <div
                className="grid gap-2.5"
                style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${large ? 208 : 168}px, 1fr))` }}
              >
                {flat.map(({ p, i }) => (
                  <BarcodeLabel key={`${p.id}-${i}`} product={p} large={large} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-slate-800 flex items-center justify-between shrink-0">
          <p className="text-[10px] text-slate-500">
            Tip: lakihan ang browser zoom kung malayo ang phone.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
