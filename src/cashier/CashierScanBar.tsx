import React, { useEffect, useRef, useState } from 'react';
import { ScanLine, Camera, Tags, CheckCircle2, XCircle } from 'lucide-react';

interface Props {
  /** Called with the raw scanned/pasted code once the field is submitted. */
  onScanBarcode: (code: string) => void;
  onOpenCamera: () => void;
  onOpenLabels: () => void;
  /** Transient result of the last scan, used to colour the field. */
  flash: 'idle' | 'ok' | 'err';
  hint?: string;
  /**
   * Touch devices must NOT autofocus: the on-screen keyboard would cover half
   * the product grid before the cashier has even scanned anything.  On a
   * tablet the field is tapped only when the phone/camera is unavailable.
   */
  touchMode?: boolean;
}

/**
 * The scan field.
 *
 * On a desktop/laptop this behaves like a till: it owns focus, a keyboard-wedge
 * scanner works without any setup, and stray typing is pulled back in.
 *
 * On a tablet it must behave like an app: no forced keyboard, no hover-only
 * affordances, and 64px tall controls that a thumb can hit without aiming.
 */
export const CashierScanBar: React.FC<Props> = ({
  onScanBarcode,
  onOpenCamera,
  onOpenLabels,
  flash,
  hint,
  touchMode = false
}) => {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Take focus on mount and give it back after each completed scan - desktop only.
  useEffect(() => {
    if (touchMode) return;
    if (flash !== 'idle') {
      const id = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
  }, [flash, touchMode]);

  useEffect(() => {
    if (!touchMode) inputRef.current?.focus();
  }, [touchMode]);

  // Route stray typing back into the scan field (keyboard-wedge scanners send
  // their digits to whatever has focus, including <body>).  Disabled on touch
  // so a stray tap never summons the keyboard.
  useEffect(() => {
    if (touchMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const isFormField =
        !!el &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      if (isFormField || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1) inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [touchMode]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = value.trim();
    if (!code) return;
    onScanBarcode(code);
    setValue('');
    if (!touchMode) inputRef.current?.focus();
    else inputRef.current?.blur();
  };

  const ring =
    flash === 'ok'
      ? 'border-emerald-500 ring-2 ring-emerald-500/30'
      : flash === 'err'
        ? 'border-rose-500 ring-2 ring-rose-500/30'
        : 'border-indigo-500/40 focus-within:border-indigo-400';

  const controlH = touchMode ? 'h-16' : 'h-14';

  return (
    <div className="shrink-0 px-3 sm:px-4 pt-3 sm:pt-4 pb-3 border-b border-slate-800 bg-slate-900/40">
      <div className="flex items-center gap-2 sm:gap-2.5">
        <form onSubmit={submit} className="flex-1 min-w-0">
          <div
            className={`flex items-center gap-2.5 sm:gap-3 ${controlH} px-3 sm:px-4 rounded-2xl bg-slate-900 border transition-all ${ring}`}
          >
            {flash === 'ok' ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            ) : flash === 'err' ? (
              <XCircle className="w-6 h-6 text-rose-400 shrink-0" />
            ) : (
              <ScanLine className="w-6 h-6 text-indigo-400 shrink-0" />
            )}
            <input
              ref={inputRef}
              value={value}
              onChange={e => setValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submit(e as unknown as React.FormEvent);
                }
              }}
              placeholder={
                hint ||
                (touchMode
                  ? 'I-tap para mag-type ng barcode…'
                  : 'I-scan ang barcode / i-type ang SKU, tapos Enter…')
              }
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              className="flex-1 min-w-0 bg-transparent text-lg font-mono text-white placeholder-slate-500 placeholder:text-sm outline-none"
            />
            {!touchMode && (
              <kbd className="hidden md:inline-flex items-center px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-400">
                ENTER
              </kbd>
            )}
          </div>
        </form>

        <button
          onClick={onOpenCamera}
          className={`${controlH} px-3.5 sm:px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 active:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-2 text-sm font-semibold shrink-0 transition select-none`}
          title="Scan with this device's camera"
        >
          <Camera className="w-5 h-5 text-indigo-400" />
          <span className="hidden lg:inline">Camera</span>
        </button>

        <button
          onClick={onOpenLabels}
          className={`${controlH} px-3.5 sm:px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 active:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-2 text-sm font-semibold shrink-0 transition select-none`}
          title="Show scannable label sheet (no printer needed)"
        >
          <Tags className="w-5 h-5 text-amber-400" />
          <span className="hidden lg:inline">Labels</span>
        </button>
      </div>
    </div>
  );
};
