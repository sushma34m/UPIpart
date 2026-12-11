import { useEffect } from 'react';
import Icon from './Icon';
import { haptic } from '../lib/haptics';

export default function PinPad({
  value,
  onChange,
  max = 4,
  error = '',
  disabled = false,
  showKeyboard = true,
}) {
  const set = (next) => {
    if (disabled) return;
    onChange(next.slice(0, max));
  };

  useEffect(() => {
    if (!showKeyboard) return undefined;
    const onKey = (event) => {
      if (event.key >= '0' && event.key <= '9') {
        haptic(5);
        set(value + event.key);
      } else if (event.key === 'Backspace') {
        haptic(5);
        set(value.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [value, disabled]);

  const press = (digit) => {
    haptic(8);
    set(value + digit);
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'blank', '0', 'back'];

  return (
    <div className="select-none">
      <div className="mb-5 flex items-center justify-center gap-3">
        {Array.from({ length: max }).map((_, index) => (
          <span
            key={index}
            className={`h-3.5 w-3.5 rounded-full transition-all duration-150 ${
              index < value.length
                ? 'scale-110 bg-brand'
                : error
                  ? 'bg-rose-200 dark:bg-rose-500/30'
                  : 'bg-slate-200 dark:bg-white/20'
            }`}
          />
        ))}
      </div>
      {error ? (
        <p className="mb-3 animate-fade text-center text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : (
        <div className="mb-3 h-4" />
      )}
      <div className="mx-auto grid max-w-[280px] grid-cols-3 gap-2.5">
        {keys.map((key) =>
          key === 'blank' ? (
            <span key={key} />
          ) : key === 'back' ? (
            <button
              key={key}
              type="button"
              aria-label="Delete"
              disabled={disabled}
              onClick={() => {
                haptic(6);
                set(value.slice(0, -1));
              }}
              className="grid h-14 place-items-center rounded-2xl text-slate-500 transition active:scale-95 active:bg-slate-100 dark:text-slate-300 dark:active:bg-white/10"
            >
              <Icon name="backspace" className="h-6 w-6" />
            </button>
          ) : (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => press(key)}
              className="h-14 rounded-2xl bg-slate-50 text-xl font-semibold text-slate-800 transition active:scale-95 active:bg-brand-50 dark:bg-white/5 dark:text-white dark:active:bg-white/15"
            >
              {key}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
