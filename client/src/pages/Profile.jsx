import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar';
import BottomNav from '../components/BottomNav';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { Button, Field, Header, Sheet, inputClass } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { haptic } from '../lib/haptics';

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        haptic(8);
        onChange(!checked);
      }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-brand' : 'bg-slate-300 dark:bg-white/20'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  );
}

export default function Profile() {
  const navigate = useNavigate();
  const { user, logout, theme, toggleTheme, toast, refresh, connected } = useApp();
  const [pinSheet, setPinSheet] = useState(false);
  const [resetSheet, setResetSheet] = useState(false);
  const [switchSheet, setSwitchSheet] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [busy, setBusy] = useState(false);

  const changePin = async () => {
    setPinError('');
    if (!/^\d{4}$/.test(oldPin) || !/^\d{4}$/.test(newPin)) {
      setPinError('Both PINs must be 4 digits');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('The new PIN and confirmation do not match');
      return;
    }
    setBusy(true);
    try {
      await api.changePin(user.upi, oldPin, newPin);
      toast('UPI PIN updated', 'success');
      setPinSheet(false);
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
    } catch (err) {
      setPinError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resetDemo = async () => {
    setBusy(true);
    try {
      await api.reset();
      toast('Demo data reset to seed', 'success');
      setResetSheet(false);
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex-1 overflow-y-auto pb-28">
        <Header title="Profile" subtitle="Account and app settings" />

        <div className="px-4 pt-3">
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-slate-900 via-slate-800 to-brand-800 p-5 text-white shadow-card">
            <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
            <div className="flex items-center gap-3">
              <Avatar name={user.name} initials={user.initials} color={user.color} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{user.name}</p>
                <p className="truncate text-[11px] text-white/70">{user.upi}</p>
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium">
                  <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  {connected ? 'Live · realtime connected' : 'Reconnecting…'}
                </p>
              </div>
            </div>
            {user.flagged ? (
              <div className="mt-3 rounded-xl bg-rose-500/20 px-3 py-2 text-[11px] text-rose-100">
                Flagged by the bank{user.blocked ? ' · account frozen' : ''}
              </div>
            ) : null}
          </div>
        </div>

        <section className="mt-4 px-4">
          <h2 className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Bank accounts
          </h2>
          <div className="rounded-2xl bg-white p-3.5 shadow-card dark:bg-neutral-900">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand dark:bg-brand-500/15 dark:text-brand-300">
                <Icon name="bank" className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">{user.bank}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {user.accountMasked} · {user.ifsc}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                primary
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-white/5">
              <span className="text-[11px] text-slate-400">UPI ID</span>
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{user.upi}</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Phone</span>
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{user.phone}</span>
            </div>
          </div>
        </section>

        <section className="mt-4 px-4">
          <h2 className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Settings</h2>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-card dark:divide-white/5 dark:bg-neutral-900">
            <button
              type="button"
              onClick={() => {
                setPinError('');
                setPinSheet(true);
              }}
              className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/5"
            >
              <Icon name="lock" className="h-5 w-5 text-slate-400" />
              <span className="flex-1">
                <span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                  Change UPI PIN
                </span>
                <span className="block text-[11px] text-slate-400">Current PIN is 1234</span>
              </span>
              <Icon name="chevron-right" className="h-4 w-4 text-slate-300" />
            </button>

            <div className="flex items-center gap-3 px-3.5 py-3.5">
              <Icon name={theme === 'dark' ? 'moon' : 'sun'} className="h-5 w-5 text-slate-400" />
              <span className="flex-1">
                <span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                  Dark mode
                </span>
                <span className="block text-[11px] text-slate-400">Easier on the eyes on stage</span>
              </span>
              <Toggle checked={theme === 'dark'} onChange={toggleTheme} label="Dark mode" />
            </div>

            <button
              type="button"
              onClick={() => setSwitchSheet(true)}
              className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/5"
            >
              <Icon name="switch" className="h-5 w-5 text-slate-400" />
              <span className="flex-1">
                <span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                  Switch user
                </span>
                <span className="block text-[11px] text-slate-400">Log in as another account</span>
              </span>
              <Icon name="chevron-right" className="h-4 w-4 text-slate-300" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/5"
            >
              <Icon name="bolt" className="h-5 w-5 text-slate-400" />
              <span className="flex-1">
                <span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                  Demo control panel
                </span>
                <span className="block text-[11px] text-slate-400">Fraud scenarios and live traffic</span>
              </span>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[9px] font-bold uppercase text-brand dark:bg-brand-500/15 dark:text-brand-300">
                /demo
              </span>
            </button>

            <button
              type="button"
              onClick={() => setResetSheet(true)}
              className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/5"
            >
              <Icon name="refresh" className="h-5 w-5 text-rose-400" />
              <span className="flex-1">
                <span className="block text-[13px] font-semibold text-rose-600 dark:text-rose-400">
                  Reset demo data
                </span>
                <span className="block text-[11px] text-slate-400">Restore the 12 users and seed history</span>
              </span>
            </button>
          </div>
        </section>

        <section className="mt-4 px-4">
          <div className="rounded-2xl border border-slate-100 bg-white p-4 dark:border-white/10 dark:bg-neutral-900">
            <div className="flex items-center gap-2">
              <Logo size={26} />
              <p className="text-[12px] font-bold text-slate-800 dark:text-slate-100">Fund Trail Investigator</p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Every payment is streamed over SSE and Socket.io and can be posted to a webhook. The fraud
              project freezes accounts with <span className="font-mono">POST /api/fraud/alert</span>.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-300">
                /api/stream
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-300">
                /api/transactions/export
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-300">
                /api/webhook/register
              </span>
            </div>
          </div>
        </section>

        <div className="mt-4 px-4">
          <Button variant="ghost" className="w-full" onClick={() => setSwitchSheet(true)}>
            <Icon name="logout" className="h-4 w-4" /> Log out
          </Button>
        </div>

        <p className="mt-4 px-4 text-center text-[10px] leading-relaxed text-slate-400">
          PayDemo v1.0 · simulated money only · made for the Fund Trail Investigator hackathon demo
        </p>
      </div>

      <BottomNav />

      <Sheet
        open={pinSheet}
        onClose={() => setPinSheet(false)}
        title="Change UPI PIN"
        subtitle="The demo PIN for every account starts as 1234"
      >
        <div className="space-y-3">
          <Field label="Current PIN">
            <input
              value={oldPin}
              onChange={(event) => setOldPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              type="password"
              placeholder="••••"
              className={inputClass}
            />
          </Field>
          <Field label="New PIN">
            <input
              value={newPin}
              onChange={(event) => setNewPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              type="password"
              placeholder="••••"
              className={inputClass}
            />
          </Field>
          <Field label="Confirm new PIN">
            <input
              value={confirmPin}
              onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              type="password"
              placeholder="••••"
              className={inputClass}
            />
          </Field>
          {pinError ? <p className="text-xs font-medium text-rose-600">{pinError}</p> : null}
          <Button className="w-full" loading={busy} onClick={changePin}>
            Update PIN
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={switchSheet}
        onClose={() => setSwitchSheet(false)}
        title="Switch user?"
        subtitle="You will go back to the login screen."
      >
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => setSwitchSheet(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
          >
            Switch
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={resetSheet}
        onClose={() => setResetSheet(false)}
        title="Reset demo data?"
        subtitle="All new transactions, requests and fraud alerts will be removed. Seed data comes back."
      >
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => setResetSheet(false)}>
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" loading={busy} onClick={resetDemo}>
            Reset
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
