import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import { Button, Field, Header, inputClass } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { money } from '../lib/format';
import { playSuccess } from '../lib/haptics';

export default function RequestMoney() {
  const navigate = useNavigate();
  const { user, toast, refresh } = useApp();
  const [users, setUsers] = useState([]);
  const [toUpi, setToUpi] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  useEffect(() => {
    api
      .users()
      .then((data) => setUsers(data.users.filter((u) => u.upi !== user.upi)))
      .catch((err) => toast(err.message, 'error'));
  }, [user.upi, toast]);

  const selected = useMemo(() => users.find((u) => u.upi === toUpi), [users, toUpi]);
  const amountValue = Number(String(amount).replace(/[^0-9.]/g, '')) || 0;

  const submit = async () => {
    if (!toUpi) {
      setError('Choose who you want to request money from');
      return;
    }
    if (amountValue < 1) {
      setError('Enter an amount of at least ₹1');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const data = await api.createRequest({
        fromUpi: user.upi,
        toUpi,
        amount: amountValue.toFixed(2),
        note: note.trim(),
      });
      setSent(data.request);
      playSuccess();
      refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="grid h-20 w-20 animate-pop place-items-center rounded-full bg-brand text-white shadow-float">
            <Icon name="send" className="h-9 w-9" strokeWidth={2.2} />
          </span>
          <p className="mt-6 text-[11px] font-bold uppercase tracking-widest text-slate-400">Request sent</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">{money(sent.amount)}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            to <span className="font-semibold text-slate-800 dark:text-slate-100">{sent.toName}</span>
          </p>
          <p className="mt-4 max-w-[280px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {sent.toName} will get a notification. When they approve it with a PIN, the money arrives in your
            account and you get a live toast.
          </p>
          <div className="mt-8 w-full space-y-2">
            <Button className="w-full" onClick={() => navigate('/home')}>
              Back to home
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setSent(null);
                setAmount('');
                setNote('');
              }}
            >
              Send another request
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
      <Header title="Request money" subtitle="Send a collect request" back />
      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-3">
        <div className="rounded-3xl border border-slate-100 p-4 dark:border-white/10">
          <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Amount
          </label>
          <div className="flex items-center">
            <span className="text-3xl font-semibold text-slate-400">₹</span>
            <input
              autoFocus
              value={amount}
              onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, ''))}
              placeholder="0"
              inputMode="decimal"
              className="w-full bg-transparent px-2 py-1 text-3xl font-bold text-slate-900 outline-none placeholder:text-slate-300 dark:text-white"
            />
          </div>
          <div className="mt-2 flex gap-2">
            {[200, 500, 750, 1000].map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => setAmount(String(quick))}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 active:scale-95 dark:bg-white/10 dark:text-slate-200"
              >
                ₹{quick}
              </button>
            ))}
          </div>
          <div className="mt-4">
            <Field label="Note (optional)">
              <input
                value={note}
                onChange={(event) => setNote(event.target.value.slice(0, 140))}
                placeholder="Dinner split, rent, gift…"
                className={inputClass}
              />
            </Field>
          </div>
        </div>

        <h2 className="mb-2 mt-5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Request from
        </h2>
        <div className="space-y-1">
          {users.map((contact) => (
            <button
              key={contact.upi}
              type="button"
              onClick={() => setToUpi(contact.upi)}
              className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition active:scale-[0.99] ${
                toUpi === contact.upi
                  ? 'border-brand bg-brand-50/60 dark:border-brand-400/40 dark:bg-brand-500/10'
                  : 'border-transparent'
              }`}
            >
              <Avatar name={contact.name} initials={contact.initials} color={contact.color} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                  {contact.name}
                </span>
                <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {contact.upi} · {contact.bank}
                </span>
              </span>
              <span
                className={`grid h-5 w-5 place-items-center rounded-full border ${
                  toUpi === contact.upi
                    ? 'border-brand bg-brand text-white'
                    : 'border-slate-300 text-transparent dark:border-white/20'
                }`}
              >
                <Icon name="check" className="h-3 w-3" strokeWidth={3} />
              </span>
            </button>
          ))}
        </div>

        {error ? <p className="mt-3 text-center text-xs font-medium text-rose-600">{error}</p> : null}

        <Button className="mt-5 w-full" loading={busy} onClick={submit} disabled={!selected}>
          Request {amountValue > 0 ? money(amountValue) : 'money'}
          {selected ? ` from ${selected.name.split(' ')[0]}` : ''}
        </Button>
      </div>
    </div>
  );
}
