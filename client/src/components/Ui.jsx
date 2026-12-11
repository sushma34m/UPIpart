import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { haptic } from '../lib/haptics';

export function Spinner({ className = 'h-4 w-4' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const VARIANTS = {
  primary: 'bg-brand text-white shadow-float hover:bg-brand-600',
  success: 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700',
  danger: 'bg-rose-600 text-white shadow-lg shadow-rose-600/20 hover:bg-rose-700',
  dark: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
  soft: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200',
  ghost: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-100',
  outline:
    'border border-slate-200 bg-white text-slate-700 dark:border-white/15 dark:bg-transparent dark:text-slate-100',
};

const SIZES = {
  sm: 'px-4 py-2 text-xs',
  md: 'px-5 py-3.5 text-sm',
  lg: 'px-5 py-4 text-base',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  onClick,
  disabled = false,
  loading = false,
  type = 'button',
  silent = false,
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={(event) => {
        if (!silent) haptic(8);
        onClick?.(event);
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, onClick, className = '', badge = 0 }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        haptic(6);
        onClick?.();
      }}
      className={`relative grid h-10 w-10 place-items-center rounded-full text-slate-600 transition active:scale-90 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 ${className}`}
    >
      <Icon name={icon} className="h-5 w-5" />
      {badge > 0 ? (
        <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
          {badge > 9 ? '9+' : badge}
        </span>
      ) : null}
    </button>
  );
}

export function Sheet({ open, onClose, title, subtitle, children, footer }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-end">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 animate-fade bg-slate-900/45 backdrop-blur-[2px]"
      />
      <div className="relative max-h-[88%] w-full animate-slide-up overflow-y-auto rounded-t-[28px] bg-white p-5 pb-6 shadow-2xl dark:bg-neutral-900">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-white/20" />
        {title ? (
          <div className="mb-1 pr-8">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
          </div>
        ) : null}
        <div className={title ? 'mt-3' : ''}>{children}</div>
        {footer ? <div className="mt-4">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Header({ title, subtitle, back = false, right = null, transparent = false }) {
  const navigate = useNavigate();
  return (
    <header
      className={`sticky top-0 z-20 flex items-center gap-2 px-4 py-3 ${
        transparent ? '' : 'glass border-b border-slate-100/80 dark:border-white/5'
      }`}
    >
      {back ? (
        <IconButton icon="arrow-left" label="Back" onClick={() => navigate(-1)} className="-ml-2" />
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold text-slate-900 dark:text-white">{title}</h1>
        {subtitle ? <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
      </div>
      {right}
    </header>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10 ${className}`} />;
}

export function Segmented({ options, value, onChange, className = '' }) {
  return (
    <div
      className={`flex rounded-2xl bg-slate-100 p-1 text-sm font-medium dark:bg-white/10 ${className}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => {
            haptic(6);
            onChange(option.value);
          }}
          className={`flex-1 rounded-xl px-3 py-2 transition ${
            value === option.value
              ? 'bg-white text-slate-900 shadow-sm dark:bg-neutral-800 dark:text-white'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon = 'info', title, body, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-slate-500">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</p>
      {body ? <p className="mt-1 max-w-[260px] text-xs text-slate-500 dark:text-slate-400">{body}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      {label ? (
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </span>
      ) : null}
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-400">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:bg-white/10';
