import Icon from './Icon';
import { useApp } from '../lib/store';

const STYLES = {
  success: { ring: 'ring-emerald-200 dark:ring-emerald-500/30', icon: 'check', bg: 'bg-emerald-500' },
  error: { ring: 'ring-rose-200 dark:ring-rose-500/30', icon: 'alert', bg: 'bg-rose-500' },
  warning: { ring: 'ring-amber-200 dark:ring-amber-500/30', icon: 'alert', bg: 'bg-amber-500' },
  request: { ring: 'ring-brand-200 dark:ring-brand-500/30', icon: 'send', bg: 'bg-brand' },
  info: { ring: 'ring-slate-200 dark:ring-white/10', icon: 'info', bg: 'bg-slate-700' },
};

export default function ToastHost() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none absolute inset-x-0 top-10 z-50 flex flex-col items-stretch gap-2 px-3">
      {toasts.map((toast) => {
        const style = STYLES[toast.type] || STYLES.info;
        return (
          <div
            key={toast.id}
            className={`flex animate-toast-in items-start gap-3 rounded-2xl bg-white/95 p-3 shadow-xl ring-1 backdrop-blur dark:bg-neutral-900/95 ${style.ring}`}
          >
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-white ${style.bg}`}>
              <Icon name={style.icon} className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              {toast.title ? (
                <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{toast.title}</p>
              ) : null}
              <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{toast.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
