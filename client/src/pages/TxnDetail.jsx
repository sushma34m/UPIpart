import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Button, EmptyState, Header, Skeleton } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { fullTime, money } from '../lib/format';

const STATUS_STYLES = {
  SUCCESS: {
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    icon: 'check',
    circle: 'bg-emerald-500',
    label: 'Payment successful',
  },
  FAILED: {
    badge: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    icon: 'x',
    circle: 'bg-rose-500',
    label: 'Payment failed',
  },
  PENDING: {
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    icon: 'clock',
    circle: 'bg-amber-500',
    label: 'Payment pending',
  },
};

export default function TxnDetail() {
  const { txnId } = useParams();
  const navigate = useNavigate();
  const { user, toast } = useApp();
  const [txn, setTxn] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .transactions({ user: user.upi, limit: 500 })
      .then((data) => {
        if (!alive) return;
        const found = data.transactions.find((item) => item.txnId === txnId);
        if (!found) {
          toast('Transaction not found', 'error');
        }
        setTxn(found || null);
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [txnId, user.upi, toast]);

  const copy = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(label + ' copied', 'success');
    } catch {
      toast('Could not copy', 'error');
    }
  };

  const share = async () => {
    const text = `${STATUS_STYLES[txn.status].label}\n${money(txn.amount)} · ${txn.fromName} → ${txn.toName}\nTxn ID: ${txn.txnId}\nUTR: ${txn.utr}\n${fullTime(txn.timestamp)}`;
    try {
      if (navigator.share) await navigator.share({ title: 'PayDemo receipt', text });
      else {
        await navigator.clipboard.writeText(text);
        toast('Receipt copied', 'success');
      }
    } catch {
      // cancelled
    }
  };

  if (loading) {
    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
        <Header title="Transaction details" back />
        <div className="space-y-4 px-5 pt-5">
          <Skeleton className="mx-auto h-16 w-16 rounded-full" />
          <Skeleton className="mx-auto h-8 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-40 w-full rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!txn) {
    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
        <Header title="Transaction details" back />
        <EmptyState
          icon="alert"
          title="Transaction not found"
          body="It may belong to another account, or the demo data was reset."
          action={<Button onClick={() => navigate('/history')}>Back to history</Button>}
        />
      </div>
    );
  }

  const status = STATUS_STYLES[txn.status] || STATUS_STYLES.PENDING;
  const incoming = txn.toUpi === user.upi;

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-[#0b0f14]">
      <Header title="Transaction details" back />
      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <div className="rounded-[26px] bg-white p-5 text-center shadow-card dark:bg-neutral-900">
          <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full text-white ${status.circle}`}>
            <Icon name={status.icon} className="h-8 w-8" strokeWidth={2.6} />
          </span>
          <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">{money(txn.amount)}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {incoming ? 'Received from' : 'Paid to'}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {incoming ? txn.fromName : txn.toName}
            </span>
          </p>
          <span className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${status.badge}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {txn.status}
          </span>
          {txn.note ? <p className="mt-3 text-xs italic text-slate-500">“{txn.note}”</p> : null}
        </div>

        <div className="mt-3 rounded-[22px] bg-white p-4 shadow-card dark:bg-neutral-900">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Money trail</p>
          <div className="relative pl-5">
            <span className="absolute bottom-2 left-[6px] top-2 w-px bg-slate-200 dark:bg-white/10" />
            <Trail
              title={`${txn.fromName} · ${txn.fromBank}`}
              subtitle={`${txn.fromUpi} · ${txn.fromAccountNo}`}
              time={fullTime(txn.timestamp)}
            />
            <Trail
              title={`${txn.toName} · ${txn.toBank}`}
              subtitle={`${txn.toUpi} · ${txn.toAccountNo}`}
              time={fullTime(txn.timestamp)}
              last
            />
          </div>
        </div>

        <div className="mt-3 rounded-[22px] bg-white p-4 shadow-card dark:bg-neutral-900">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Details</p>
          <Row label="Txn ID" value={txn.txnId} mono onCopy={() => copy('Txn ID', txn.txnId)} />
          <Row label="UTR number" value={txn.utr} mono onCopy={() => copy('UTR', txn.utr)} />
          <Row label="Time" value={fullTime(txn.timestamp)} />
          <Row label="Channel" value={txn.channel} />
          <Row label="Device" value={txn.deviceId} mono />
          <Row label="IP address" value={txn.ipAddress} mono />
          <Row label="Currency" value={txn.currency} />
          <Row label="Status" value={txn.status} />
          <Row
            label={`Balance after (${txn.fromName.split(' ')[0]})`}
            value={money(txn.balanceAfterSender)}
          />
          <Row label={`Balance after (${txn.toName.split(' ')[0]})`} value={money(txn.balanceAfterReceiver)} />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <Button variant="ghost" onClick={share}>
            <Icon name="share" className="h-4 w-4" /> Share
          </Button>
          <Button variant="soft" onClick={() => navigate(incoming ? '/pay?to=' + encodeURIComponent(txn.fromUpi) : '/pay?to=' + encodeURIComponent(txn.toUpi))}>
            <Icon name="refresh" className="h-4 w-4" /> Repeat
          </Button>
        </div>

        <p className="mt-4 text-center text-[10px] leading-relaxed text-slate-400">
          This record is also streamed to Fund Trail Investigator through /api/stream.
        </p>
      </div>
    </div>
  );
}

function Trail({ title, subtitle, time, last = false }) {
  return (
    <div className={`relative ${last ? '' : 'pb-4'}`}>
      <span className="absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-brand bg-white dark:bg-neutral-900" />
      <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{title}</p>
      <p className="break-all text-[10px] text-slate-400">{subtitle}</p>
      <p className="mt-0.5 text-[10px] text-slate-400">{time}</p>
    </div>
  );
}

function Row({ label, value, mono = false, onCopy }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 last:border-0 dark:border-white/5">
      <span className="shrink-0 text-[11px] text-slate-400">{label}</span>
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={`break-all text-right text-[11px] font-semibold text-slate-800 dark:text-slate-100 ${
            mono ? 'font-mono' : ''
          }`}
        >
          {value}
        </span>
        {onCopy ? (
          <button
            type="button"
            aria-label="Copy"
            onClick={onCopy}
            className="shrink-0 text-slate-300 active:scale-90"
          >
            <Icon name="copy" className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
