import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { Button, Header, Sheet, Skeleton } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { money, timeLabel } from '../lib/format';
import { haptic } from '../lib/haptics';

const SCENARIO_ICONS = {
  'fan-out': 'fan',
  layering: 'layers',
  circular: 'cycle',
  structuring: 'split',
  'sudden-large': 'alert',
};

const SCENARIO_TINTS = {
  'fan-out': 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  layering: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  circular: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
  structuring: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  'sudden-large': 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
};

export default function Demo() {
  const navigate = useNavigate();
  const { user, toast, socket } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState('');
  const [trafficBusy, setTrafficBusy] = useState(false);
  const [resetSheet, setResetSheet] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [ticker, setTicker] = useState([]);

  const load = useCallback(async () => {
    try {
      const status = await api.demoStatus();
      setData(status);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onTxn = (txn) => {
      setTicker((current) => [txn, ...current].slice(0, 25));
    };
    socket.on('transaction', onTxn);
    return () => socket.off('transaction', onTxn);
  }, [socket]);

  const run = async (scenario) => {
    setStarting(scenario);
    try {
      const result = await api.runScenario(scenario);
      toast(result.message, 'info', { title: 'Scenario started' });
      haptic(15);
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setTimeout(() => setStarting(''), 1200);
    }
  };

  const toggleTraffic = async () => {
    setTrafficBusy(true);
    try {
      const result = await api.traffic(!data?.traffic);
      toast(result.message, 'success');
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setTrafficBusy(false);
    }
  };

  const reset = async () => {
    setResetting(true);
    try {
      await api.reset();
      toast('Demo data reset', 'success');
      setTicker([]);
      setResetSheet(false);
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  const stats = data?.stats;
  const recent = ticker.length > 0 ? ticker : stats?.recent || [];

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-[#0b0f14]">
      <Header
        title="Demo control panel"
        subtitle="Run fraud scenarios live on stage"
        back
        right={
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 active:scale-95 dark:bg-white/10 dark:text-slate-200"
          >
            Exit
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Transactions" value={stats ? stats.totalTransactions : '—'} tint="bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200" />
          <Stat label="Total volume" value={stats ? money(stats.totalVolume, false) : '—'} tint="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200" />
          <Stat label="Blocked accounts" value={stats ? stats.blocked : '—'} tint="bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200" />
          <Stat label="Pending requests" value={stats ? stats.pendingRequests : '—'} tint="bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200" />
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-card dark:bg-neutral-900">
          <span className={`grid h-10 w-10 place-items-center rounded-full ${data?.traffic ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400 dark:bg-white/10'}`}>
            <Icon name="bolt" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-slate-900 dark:text-white">Normal traffic</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {data?.traffic ? 'Running · a payment every 3–5 seconds' : 'Off · turn on to simulate real life'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(data?.traffic)}
            aria-label="Normal traffic"
            disabled={trafficBusy || loading}
            onClick={toggleTraffic}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
              data?.traffic ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                data?.traffic ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <h2 className="mb-2 mt-5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Fraud scenarios
        </h2>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {(data?.scenarios || []).map((scenario) => {
              const running = data?.running === scenario.key;
              const disabled = Boolean(data?.running) && !running;
              return (
                <button
                  key={scenario.key}
                  type="button"
                  disabled={disabled || Boolean(starting) || running}
                  onClick={() => run(scenario.key)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card transition active:scale-[0.99] disabled:opacity-50 dark:bg-neutral-900"
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${SCENARIO_TINTS[scenario.key] || SCENARIO_TINTS['fan-out']}`}>
                    <Icon name={SCENARIO_ICONS[scenario.key] || 'bolt'} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-slate-900 dark:text-white">
                      {scenario.label}
                      {running ? (
                        <span className="ml-2 rounded-full bg-brand-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-brand dark:bg-brand-500/20 dark:text-brand-200">
                          running
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {scenario.description}
                    </span>
                  </span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                    {starting === scenario.key ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    ) : (
                      <Icon name="bolt" className="h-4 w-4" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => navigate('/profile')}>
            <Icon name="shield" className="h-4 w-4" /> Alerts
          </Button>
          <Button variant="danger" className="flex-1" onClick={() => setResetSheet(true)}>
            <Icon name="refresh" className="h-4 w-4" /> Reset data
          </Button>
        </div>

        <div className="mb-2 mt-5 flex items-center justify-between px-1">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Live transaction ticker
          </h2>
          <span className="flex items-center gap-1 text-[9px] font-semibold text-emerald-600">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> LIVE
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl bg-white shadow-card dark:bg-neutral-900">
          {recent.length === 0 ? (
            <p className="p-5 text-center text-[11px] text-slate-400">
              No transactions yet. Run a scenario or turn on normal traffic.
            </p>
          ) : (
            <div className="divide-y divide-slate-50 dark:divide-white/5">
              {recent.map((txn, index) => (
                <div key={(txn.txnId || '') + index} className="flex items-center gap-2 px-3 py-2">
                  <span className="w-11 shrink-0 font-mono text-[9px] text-slate-400">{timeLabel(txn.timestamp)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                      {txn.fromName} → {txn.toName}
                    </p>
                    <p className="truncate text-[9px] text-slate-400">
                      {txn.fromBank} → {txn.toBank}
                      {txn.source ? ' · ' + txn.source : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-bold ${
                      txn.status === 'SUCCESS' ? 'text-slate-800 dark:text-white' : 'text-rose-500'
                    }`}
                  >
                    {money(txn.amount, false)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 p-3 text-[10px] leading-relaxed text-slate-500 dark:border-white/15 dark:text-slate-400">
          Hidden route: <span className="font-mono font-semibold">/#/demo</span> (or long-press the logo on the
          home screen). Scenarios push real records through the same payment pipeline, so Fund Trail
          Investigator sees them immediately on <span className="font-mono">/api/stream</span>.
        </div>

        {user ? (
          <p className="mt-3 text-center text-[10px] text-slate-400">
            Logged in as {user.name}. Use the Profile tab to switch between two accounts.
          </p>
        ) : null}
      </div>

      <Sheet
        open={resetSheet}
        onClose={() => setResetSheet(false)}
        title="Reset demo data?"
        subtitle="This restores the seed users, transactions and balances."
      >
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => setResetSheet(false)}>
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" loading={resetting} onClick={reset}>
            Reset everything
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function Stat({ label, value, tint }) {
  return (
    <div className={`rounded-2xl p-3 ${tint}`}>
      <p className="text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="mt-0.5 text-lg font-bold leading-tight">{value}</p>
    </div>
  );
}
