import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import TxnRow from '../components/TxnRow';
import BottomNav from '../components/BottomNav';
import PinModal from '../components/PinModal';
import { Button, IconButton, Skeleton } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { money, greeting } from '../lib/format';
import { useLongPress } from '../lib/useLongPress';
import { playCoin } from '../lib/haptics';

const QUICK_ACTIONS = [
  { label: 'Scan & Pay', icon: 'scan', color: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300', to: '/scan' },
  { label: 'To UPI ID', icon: 'send', color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', to: '/pay' },
  { label: 'To Contact', icon: 'contact', color: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300', to: '/pay?mode=contact' },
  { label: 'Bank Transfer', icon: 'bank', color: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', to: '/pay?mode=bank' },
  { label: 'Check Balance', icon: 'wallet', color: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300', action: 'balance' },
];

export default function Home() {
  const navigate = useNavigate();
  const { user, version, toast, unread } = useApp();
  const longPress = useLongPress(() => navigate('/demo'));

  const [txns, setTxns] = useState([]);
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(null);
  const [hidden, setHidden] = useState(true);
  const [balanceSheet, setBalanceSheet] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [approveTarget, setApproveTarget] = useState(null);
  const [approveError, setApproveError] = useState('');
  const [approveLoading, setApproveLoading] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      api.transactions({ user: user.upi, limit: 8 }),
      api.requests({ upi: user.upi, status: 'PENDING' }),
      api.users(),
    ])
      .then(([txnData, requestData, userData]) => {
        setTxns(txnData.transactions);
        setRequests(requestData.requests.filter((r) => r.toUpi === user.upi));
        setUsers(userData.users);
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [user, toast]);

  useEffect(() => {
    load();
  }, [load, version]);

  const search = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { people: [], payments: [] };
    const people = users
      .filter((u) => u.upi !== user.upi && (u.name.toLowerCase().includes(q) || u.upi.toLowerCase().includes(q)))
      .slice(0, 4);
    const payments = txns
      .filter((txn) =>
        [txn.fromName, txn.toName, txn.note, txn.fromUpi, txn.toUpi, txn.txnId]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 3);
    return { people, payments };
  }, [query, users, txns, user.upi]);

  const openResult = (to) => {
    setQuery('');
    navigate(to);
  };

  const contacts = useMemo(() => {
    if (!users.length) return [];
    const counts = new Map();
    for (const txn of txns) {
      const other = txn.toUpi === user.upi ? txn.fromUpi : txn.toUpi;
      counts.set(other, (counts.get(other) || 0) + 1);
    }
    return [...users]
      .filter((u) => u.upi !== user.upi)
      .sort((a, b) => (counts.get(b.upi) || 0) - (counts.get(a.upi) || 0) || a.name.localeCompare(b.name))
      .slice(0, 7);
  }, [users, txns, user.upi]);

  const checkBalance = async (pin) => {
    setPinLoading(true);
    setPinError('');
    try {
      const data = await api.balance(user.upi, pin);
      setBalance(data.balance);
      setHidden(false);
      setBalanceSheet(false);
      playCoin();
    } catch (err) {
      setPinError(err.message);
    } finally {
      setPinLoading(false);
    }
  };

  const approve = async (pin) => {
    setApproveLoading(true);
    setApproveError('');
    try {
      const data = await api.approve(approveTarget.id, pin);
      toast(`${money(data.request.amount)} sent to ${data.request.fromName}`, 'success', { title: 'Request approved' });
      setApproveTarget(null);
      load();
    } catch (err) {
      setApproveError(err.message);
    } finally {
      setApproveLoading(false);
    }
  };

  const decline = async (request) => {
    try {
      await api.decline(request.id);
      toast('Request declined', 'info');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex-1 overflow-y-auto pb-28">
        <header className="glass sticky top-0 z-20 flex items-center gap-3 px-4 py-2.5">
          <button type="button" aria-label="PayDemo logo, long press for demo panel" {...longPress} className="active:scale-95">
            <Logo size={34} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{greeting()}</p>
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {user.name.split(' ')[0]}
            </p>
          </div>
          <IconButton icon="bell" label="Notifications" badge={unread} onClick={() => navigate('/notifications')} />
          <button
            type="button"
            aria-label="Profile"
            onClick={() => navigate('/profile')}
            className="rounded-full active:scale-90"
          >
            <Avatar name={user.name} initials={user.initials} color={user.color} size="sm" />
          </button>
        </header>

        <div className="px-4 pt-3">
          <div className="relative">
            <Icon name="search" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people or payments"
              aria-label="Search people or payments"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-xs text-slate-800 outline-none focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-slate-200 p-1 text-slate-500 active:scale-90 dark:bg-white/10 dark:text-slate-300"
              >
                <Icon name="x" className="h-3 w-3" />
              </button>
            ) : null}
          </div>

          {query.trim() ? (
            <div className="mt-2 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-white/10 dark:bg-[#121820]">
              {search.people.length === 0 && search.payments.length === 0 ? (
                <p className="px-4 py-4 text-center text-xs text-slate-400">
                  No match for “{query.trim()}”. Try a name or UPI ID.
                </p>
              ) : null}
              {search.people.map((person) => (
                <button
                  key={person.upi}
                  type="button"
                  onClick={() => openResult('/pay?to=' + encodeURIComponent(person.upi))}
                  className="flex w-full items-center gap-3 border-b border-slate-50 px-3 py-2.5 text-left last:border-0 active:bg-slate-50 dark:border-white/5 dark:active:bg-white/5"
                >
                  <Avatar name={person.name} initials={person.initials} color={person.color} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                      {person.name}
                    </span>
                    <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {person.upi} · {person.bank}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand dark:bg-brand-500/15 dark:text-brand-300">
                    PAY
                  </span>
                </button>
              ))}
              {search.payments.map((txn) => {
                const incoming = txn.toUpi === user.upi;
                return (
                  <button
                    key={txn.txnId}
                    type="button"
                    onClick={() => openResult('/history/' + txn.txnId)}
                    className="flex w-full items-center gap-3 border-b border-slate-50 px-3 py-2.5 text-left last:border-0 active:bg-slate-50 dark:border-white/5 dark:active:bg-white/5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300">
                      <Icon name={incoming ? 'down-left' : 'up-right'} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                        {incoming ? txn.fromName : txn.toName}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {txn.note || 'Payment'} · {txn.status}
                      </span>
                    </span>
                    <span className="shrink-0 text-[12px] font-bold text-slate-700 dark:text-slate-200">
                      {incoming ? '+' : '−'}
                      {money(txn.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="px-4 pt-2">
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-600 via-brand-500 to-[#54a0ff] p-5 text-white shadow-float">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-14 -left-6 h-32 w-32 rounded-full bg-white/10" />
            <div className="relative flex items-start justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">
                  PayDemo balance
                </p>
                <p className="mt-1.5 text-[30px] font-bold leading-none tracking-tight">
                  {hidden || balance === null ? '₹ •••••' : money(balance)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (hidden || balance === null) {
                      setPinError('');
                      setBalanceSheet(true);
                    } else {
                      setHidden(true);
                    }
                  }}
                  className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-medium text-white/95 active:scale-95"
                >
                  <Icon name={hidden || balance === null ? 'eye' : 'eye-off'} className="h-3 w-3" />
                  {hidden || balance === null ? 'Tap to check balance' : 'Hide balance'}
                </button>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/15">
                <Icon name="shield" className="h-5 w-5" />
              </span>
            </div>
            <div className="relative mt-4 flex items-center justify-between text-[10px] text-white/80">
              <span className="truncate">
                {user.bank} · {user.accountMasked}
              </span>
              <span className="ml-2 shrink-0 rounded-full bg-white/15 px-2 py-0.5 font-medium">{user.upi}</span>
            </div>
          </div>
        </div>

        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => {
                if (action.action === 'balance') {
                  if (hidden || balance === null) {
                    setPinError('');
                    setBalanceSheet(true);
                  } else {
                    setHidden(true);
                  }
                } else {
                  navigate(action.to);
                }
              }}
              className="flex w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl p-1.5 text-center active:scale-95"
            >
              <span className={`grid h-12 w-12 place-items-center rounded-2xl ${action.color}`}>
                <Icon name={action.icon} className="h-5 w-5" strokeWidth={2} />
              </span>
              <span className="text-[10px] font-semibold leading-tight text-slate-600 dark:text-slate-300">
                {action.label}
              </span>
            </button>
          ))}
        </div>

        {requests.length > 0 ? (
          <section className="mt-4 px-4">
            <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Money requests
            </h2>
            <div className="space-y-2">
              {requests.map((request) => (
                <div
                  key={request.id}
                  className="rounded-2xl border border-brand-100 bg-brand-50/60 p-3 dark:border-brand-500/20 dark:bg-brand-500/10"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={request.fromName} size="sm" color="#1a73e8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                        {request.fromName} requested {money(request.amount)}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {request.note || 'No note'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setApproveError('');
                        setApproveTarget(request);
                      }}
                    >
                      Pay
                    </Button>
                    <Button size="sm" variant="ghost" className="flex-1" onClick={() => decline(request)}>
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-5">
          <div className="mb-2 flex items-center justify-between px-4">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Send again</h2>
            <button
              type="button"
              onClick={() => navigate('/pay?mode=contact')}
              className="text-[11px] font-semibold text-brand"
            >
              All contacts
            </button>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
            <button
              type="button"
              onClick={() => navigate('/pay')}
              className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 active:scale-95"
            >
              <span className="grid h-12 w-12 place-items-center rounded-full border border-dashed border-slate-300 text-slate-400 dark:border-white/20">
                <Icon name="plus" className="h-5 w-5" />
              </span>
              <span className="w-full truncate text-center text-[10px] font-medium text-slate-500">New</span>
            </button>
            {contacts.map((contact) => (
              <button
                key={contact.upi}
                type="button"
                onClick={() => navigate('/pay?to=' + encodeURIComponent(contact.upi))}
                className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 active:scale-95"
              >
                <Avatar name={contact.name} initials={contact.initials} color={contact.color} />
                <span className="w-full truncate text-center text-[10px] font-medium text-slate-600 dark:text-slate-300">
                  {contact.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-5 px-4">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent activity</h2>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="text-[11px] font-semibold text-brand"
            >
              See all
            </button>
          </div>
          {loading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1">
                    <Skeleton className="mb-1.5 h-3 w-28" />
                    <Skeleton className="h-2.5 w-20" />
                  </div>
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          ) : txns.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No payments yet. Send your first one!</p>
          ) : (
            <div className="divide-y divide-slate-50 dark:divide-white/5">
              {txns.map((txn) => (
                <TxnRow
                  key={txn.txnId}
                  txn={txn}
                  userUpi={user.upi}
                  onClick={() => navigate('/history/' + txn.txnId)}
                />
              ))}
            </div>
          )}
        </section>

        <div className="mt-6 px-4">
          <button
            type="button"
            onClick={() => navigate('/request')}
            className="flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 text-left shadow-card active:scale-[0.99] dark:border-white/10 dark:bg-white/5"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand dark:bg-brand-500/15 dark:text-brand-300">
              <Icon name="send" className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[13px] font-semibold text-slate-900 dark:text-white">Request money</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Send a collect request to any PayDemo user
              </span>
            </span>
            <Icon name="chevron-right" className="h-4 w-4 text-slate-300" />
          </button>
        </div>

        <p className="mt-5 px-4 pb-2 text-center text-[10px] leading-relaxed text-slate-400">
          Simulated payments for a hackathon. No real money is involved.
        </p>
      </div>

      <BottomNav />

      <PinModal
        open={balanceSheet}
        onClose={() => setBalanceSheet(false)}
        onSubmit={checkBalance}
        title="Check balance"
        subtitle={`Enter the UPI PIN for ${user.upi}`}
        error={pinError}
        loading={pinLoading}
      />

      <PinModal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        onSubmit={approve}
        title={approveTarget ? `Pay ${money(approveTarget.amount)}` : 'Approve request'}
        subtitle={approveTarget ? `To ${approveTarget.fromName} · ${approveTarget.note || 'No note'}` : ''}
        error={approveError}
        loading={approveLoading}
      />
    </div>
  );
}
