import Icon from './Icon';
import { money, timeLabel } from '../lib/format';

export default function TxnRow({ txn, userUpi, onClick, showDate = false }) {
  const incoming = userUpi ? txn.toUpi === userUpi : false;
  const otherName = incoming ? txn.fromName : txn.toName;
  const otherUpi = incoming ? txn.fromUpi : txn.toUpi;
  const failed = txn.status !== 'SUCCESS';

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition active:bg-slate-50 dark:active:bg-white/5"
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
          failed
            ? 'bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-slate-500'
            : incoming
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
              : 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
        }`}
      >
        <Icon name={incoming ? 'down-left' : 'up-right'} className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">{otherName}</p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          {txn.note || (incoming ? 'Received' : 'Sent')} · {timeLabel(txn.timestamp)}
          {showDate ? ' · ' + new Date(txn.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
        </p>
        <p className="truncate text-[10px] text-slate-400">{otherUpi}</p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={`text-[13px] font-bold ${
            failed
              ? 'text-slate-400 line-through dark:text-slate-500'
              : incoming
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-900 dark:text-white'
          }`}
        >
          {incoming ? '+' : '−'}
          {money(txn.amount)}
        </p>
        <p
          className={`text-[9px] font-bold uppercase tracking-wide ${
            txn.status === 'SUCCESS'
              ? 'text-emerald-500/80'
              : txn.status === 'FAILED'
                ? 'text-rose-500'
                : 'text-amber-500'
          }`}
        >
          {txn.status}
        </p>
      </div>
    </button>
  );
}
