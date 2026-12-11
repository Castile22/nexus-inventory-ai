import React, { useEffect, useRef, useState } from 'react';
import { Lock, X, Delete, ShieldAlert } from 'lucide-react';

interface Props {
  onClose: () => void;
  onSuccess: () => void;
  /** 4-digit staff PIN. Defaults to the documented demo PIN. */
  pin?: string;
}

/**
 * PIN gate for leaving cashier mode.
 *
 * A cashier closing the till should not land in analytics or settings, so the
 * exit path is a 4-digit code rather than a plain link.  The keypad is big
 * enough for a touchscreen and the field accepts physical keyboard input too.
 */
export const CashierExitModal: React.FC<Props> = ({ onClose, onSuccess, pin = '1234' }) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Only steal focus on a mouse/keyboard device.  On a tablet this would pop
    // the soft keyboard over the keypad the cashier is trying to tap.
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (code: string) => {
    if (code === pin) {
      onSuccess();
      return;
    }
    setError('Maling PIN. Subukan ulit.');
    setShake(true);
    setTimeout(() => setShake(false), 400);
    setEntered('');
  };

  const press = (digit: string) => {
    if (entered.length >= 4) return;
    const next = `${entered}${digit}`;
    setEntered(next);
    setError('');
    if (next.length === 4) submit(next);
  };

  const backspace = () => {
    setEntered(prev => prev.slice(0, -1));
    setError('');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
      <div
        className={`w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden ${
          shake ? 'animate-shake' : ''
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
              <Lock className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Exit Cashier Mode</h3>
              <p className="text-[11px] text-slate-400">Staff PIN required</p>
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

        <div className="p-5 space-y-4">
          {/* PIN dots */}
          <div className="flex justify-center gap-3">
            {[0, 1, 2, 3].map(i => (
              <div
                key={i}
                className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center text-xl font-bold ${
                  entered.length > i
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                    : 'border-slate-700 bg-slate-950 text-slate-600'
                }`}
              >
                {entered.length > i ? '•' : ''}
              </div>
            ))}
          </div>

          <input
            ref={inputRef}
            value={entered}
            onChange={e => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
              setEntered(digits);
              setError('');
              if (digits.length === 4) submit(digits);
            }}
            inputMode="numeric"
            autoComplete="off"
            aria-label="Staff PIN"
            className="sr-only"
          />

          {error ? (
            <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-400">
              <ShieldAlert className="w-3.5 h-3.5" />
              {error}
            </p>
          ) : (
            <p className="text-center text-[11px] text-slate-500">
              I-type ang 4-digit PIN para makabalik sa admin.
            </p>
          )}

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
              <button
                key={d}
                onClick={() => press(d)}
                className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-xl font-bold text-white transition"
              >
                {d}
              </button>
            ))}
            <button
              onClick={onClose}
              className="h-14 rounded-2xl bg-slate-800/50 hover:bg-slate-800 text-xs font-bold text-slate-400 transition"
            >
              Cancel
            </button>
            <button
              onClick={() => press('0')}
              className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-xl font-bold text-white transition"
            >
              0
            </button>
            <button
              onClick={backspace}
              className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 flex items-center justify-center text-slate-300 transition"
              aria-label="Backspace"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
