import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import Icon from '../components/Icon';
import TxnRow from '../components/TxnRow';
import { EmptyState, Header, Segmented, Skeleton } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { groupByDay, money } from '../lib/format';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'sent', label: 'Sent' },
  { value: 'received', label: 'Received' },
];

export default function History() {
  const navigate = useNavigate();
  const { user, version, toast } = useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .transactions({ user: user.upi, limit: 400 })
      .then((data) => {
        if (alive) setItems(data.transactions);
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user.upi, version, toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((txn) => {
      const incoming = txn.toUpi === user.upi;
      if (filter === 'sent' && incoming) return false;
      if (filter === 'received' && !incoming) return false;
      if (!q) return true;
      return [txn.fromName, txn.toName, txn.fromUpi, txn.toUpi, txn.note, txn.txnId, txn.utr, String(txn.amount)]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, filter, query, user.upi]);

  const groups = useMemo(() => groupByDay(filtered), [filtered]);

  const sentTotal = filtered.filter((t) => t.fromUpi === user.upi && t.status === 'SUCCESS').reduce((sum, t) => sum + t.amount, 0);
  const receivedTotal = filtered.filter((t) => t.toUpi === user.upi && t.status === 'SUCCESS').reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex-1 overflow-y-auto pb-28">
        <Header title="Transaction history" subtitle={`${filtered.length} payment${filtered.length === 1 ? '' : 's'}`} />

        <div className="px-4 pt-3">
          <div className="relative">
            <Icon name="search" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, UPI ID, note or txn ID"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-xs text-slate-800 outline-none focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>

          <Segmented className="mt-3" options={FILTERS} value={filter} onChange={setFilter} />

          <div className="mt-3 flex gap-2">
            <div className="flex-1 rounded-2xl bg-emerald-50 px-3 py-2 dark:bg-emerald-500/10">
              <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600/80 dark:text-emerald-300/80">
                Received
              </p>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{money(receivedTotal, false)}</p>
            </div>
            <div className="flex-1 rounded-2xl bg-brand-50 px-3 py-2 dark:bg-brand-500/10">
              <p className="text-[9px] font-bold uppercase tracking-wider text-brand-600/80 dark:text-brand-300/80">
                Sent
              </p>
              <p className="text-sm font-bold text-brand-700 dark:text-brand-300">{money(sentTotal, false)}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 px-4">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1">
                    <Skeleton className="mb-1.5 h-3 w-32" />
                    <Skeleton className="h-2.5 w-24" />
                  </div>
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          ) : groups.length === 0 ? (
            <EmptyState
              icon="history"
              title="No transactions found"
              body={query ? 'Try a different search word.' : 'Make a payment or ask someone to pay you.'}
            />
          ) : (
            groups.map((group) => (
              <section key={group.label} className="mb-3">
                <h2 className="sticky top-[57px] z-10 -mx-1 bg-white/90 px-1 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 backdrop-blur dark:bg-[#0b0f14]/90">
                  {group.label}
                </h2>
                <div className="divide-y divide-slate-50 dark:divide-white/5">
                  {group.items.map((txn) => (
                    <TxnRow
                      key={txn.txnId}
                      txn={txn}
                      userUpi={user.upi}
                      onClick={() => navigate('/history/' + txn.txnId)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
