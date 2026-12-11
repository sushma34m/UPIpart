import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import PinPad from '../components/PinPad';
import { Button, Field, Header, Skeleton, inputClass } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { fullTime, money } from '../lib/format';
import { playError, playSuccess } from '../lib/haptics';

export default function Pay() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, toast, refresh } = useApp();

  const [step, setStep] = useState('to');
  const [toUpi, setToUpi] = useState(params.get('to') || '');
  const [target, setTarget] = useState(null);
  const [amount, setAmount] = useState(params.get('amt') || '');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [users, setUsers] = useState([]);
  const [contactsOpen, setContactsOpen] = useState(params.get('mode') === 'contact' || params.get('mode') === 'bank');
  const [result, setResult] = useState(null);
  const amountRef = useRef(null);

  useEffect(() => {
    api
      .users()
      .then((data) => setUsers(data.users.filter((u) => u.upi !== user.upi)))
      .catch(() => {});
  }, [user.upi]);

  useEffect(() => {
    if (step === 'amount') setTimeout(() => amountRef.current?.focus(), 250);
  }, [step]);

  const amountValue = useMemo(() => {
    const n = Number(String(amount).replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [amount]);

  const verify = async (upi = toUpi) => {
    const clean = String(upi).trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/i.test(clean)) {
      setError('Enter a valid UPI ID, like name@bank');
      return;
    }
    if (clean === user.upi) {
      setError('You cannot pay yourself');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const data = await api.verify(clean);
      if (data.user.blocked) {
        setError('This account is blocked by bank. Payment is not possible.');
        setBusy(false);
        return;
      }
      setTarget(data.user);
      setToUpi(data.user.upi);
      setStep('amount');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const goToPin = () => {
    if (!amountValue || amountValue < 1) {
      setError('Enter an amount of at least ₹1');
      return;
    }
    if (amountValue > 100000) {
      setError('Maximum ₹1,00,000 per payment');
      return;
    }
    setError('');
    setPin('');
    setStep('pin');
  };

  const submit = async (enteredPin) => {
    setStep('processing');
    setError('');
    const started = Date.now();
    try {
      const data = await api.pay({
        fromUpi: user.upi,
        toUpi,
        amount: amountValue.toFixed(2),
        note: note.trim(),
        pin: enteredPin,
      });
      const wait = Math.max(0, 1300 - (Date.now() - started));
      setTimeout(() => {
        setResult({ ok: true, txn: data.transaction, balance: data.balance });
        setStep('done');
        playSuccess();
        refresh();
      }, wait);
    } catch (err) {
      const wait = Math.max(0, 900 - (Date.now() - started));
      setTimeout(() => {
        setResult({ ok: false, message: err.message, code: err.code });
        setStep('done');
        playError();
        refresh();
      }, wait);
    }
  };

  const share = async () => {
    const txn = result.txn;
    const text = `Paid ${money(txn.amount)} to ${txn.toName} via PayDemo\nTxn ID: ${txn.txnId}\nUTR: ${txn.utr}\n${fullTime(txn.timestamp)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'PayDemo receipt', text });
      } else {
        await navigator.clipboard.writeText(text);
        toast('Receipt copied to clipboard', 'success');
      }
    } catch {
      // The user cancelled the share sheet.
    }
  };

  if (step === 'done' && result) {
    const txn = result.txn;
    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
        <div className="flex-1 overflow-y-auto px-5 pb-6 pt-10">
          <div className="flex flex-col items-center text-center">
            {result.ok ? (
              <div className="relative mb-5">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-emerald-400/40" />
                <span className="relative grid h-20 w-20 animate-pop place-items-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30">
                  <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 13 4.5 4.5L19 7" strokeDasharray="70" className="animate-draw" />
                  </svg>
                </span>
              </div>
            ) : (
              <span className="mb-5 grid h-20 w-20 animate-pop place-items-center rounded-full bg-rose-500 text-white shadow-xl shadow-rose-500/30">
                <Icon name="x" className="h-10 w-10" strokeWidth={3} />
              </span>
            )}
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              {result.ok ? 'Payment successful' : 'Payment failed'}
            </p>
            <p className={`mt-2 text-4xl font-bold ${result.ok ? 'text-slate-900 dark:text-white' : 'text-rose-600'}`}>
              {result.ok ? money(txn.amount) : money(amountValue)}
            </p>
            {result.ok ? (
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                to <span className="font-semibold text-slate-800 dark:text-slate-100">{txn.toName}</span>
              </p>
            ) : (
              <p className="mx-4 mt-2 rounded-2xl bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {result.message}
              </p>
            )}
          </div>

          {result.ok ? (
            <div className="mt-7 rounded-2xl bg-slate-50 p-4 dark:bg-white/5">
              <Detail label="Txn ID" value={txn.txnId} mono />
              <Detail label="UTR" value={txn.utr} mono />
              <Detail label="Time" value={fullTime(txn.timestamp)} />
              <Detail label="From" value={`${txn.fromName} · ${txn.fromBank}`} />
              <Detail label="To" value={`${txn.toName} · ${txn.toBank}`} />
              {txn.note ? <Detail label="Note" value={txn.note} /> : null}
              <Detail label="Balance left" value={money(result.balance)} />
              <Detail label="Status" value="SUCCESS" />
            </div>
          ) : null}

          <div className="mt-6 space-y-2">
            {result.ok ? (
              <>
                <Button className="w-full" onClick={share}>
                  <Icon name="share" className="h-4 w-4" /> Share receipt
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => navigate('/home')}>
                  Back to home
                </Button>
              </>
            ) : (
              <>
                <Button
                  className="w-full"
                  onClick={() => {
                    if (result.code === 'ACCOUNT_BLOCKED' || result.code === 'PIN_LOCKED') {
                      navigate('/home');
                      return;
                    }
                    setResult(null);
                    setPin('');
                    setError('');
                    setStep('pin');
                  }}
                >
                  {result.code === 'ACCOUNT_BLOCKED' || result.code === 'PIN_LOCKED' ? 'Back to home' : 'Try again'}
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => navigate('/home')}>
                  Back to home
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
      <Header
        title={step === 'to' ? 'Pay' : step === 'amount' ? 'Enter amount' : 'Confirm with PIN'}
        subtitle={
          step === 'to'
            ? 'Pay anyone on PayDemo'
            : step === 'amount'
              ? `Paying ${target?.name || ''}`
              : `${money(amountValue)} to ${target?.name || ''}`
        }
        back
        right={
          <button
            type="button"
            onClick={() => navigate('/scan')}
            className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand active:scale-90 dark:bg-brand-500/15 dark:text-brand-300"
            aria-label="Scan a QR code"
          >
            <Icon name="scan" className="h-4 w-4" />
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-4">
        {step === 'to' ? (
          <>
            <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-card dark:border-white/10 dark:bg-white/5">
              <Field label="UPI ID">
                <input
                  autoFocus
                  value={toUpi}
                  onChange={(event) => setToUpi(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && verify()}
                  placeholder="name@bank"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  className={inputClass}
                />
              </Field>
              {error ? <p className="mt-2 text-xs font-medium text-rose-600">{error}</p> : null}
              <Button className="mt-3 w-full" loading={busy} onClick={() => verify()}>
                Verify and continue
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setContactsOpen((open) => !open)}
              className="mt-4 flex w-full items-center justify-between rounded-2xl border border-slate-100 px-4 py-3 text-left dark:border-white/10"
            >
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {contactsOpen ? 'Choose a contact' : 'Or pick a recent contact'}
              </span>
              <Icon name={contactsOpen ? 'x' : 'contact'} className="h-4 w-4 text-slate-400" />
            </button>

            {contactsOpen ? (
              users.length === 0 ? (
                <div className="mt-4 space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : (
                <div className="mt-3 space-y-1">
                  {users.map((contact) => (
                    <button
                      key={contact.upi}
                      type="button"
                      onClick={() => {
                        setToUpi(contact.upi);
                        verify(contact.upi);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left active:bg-slate-50 dark:active:bg-white/5"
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
                      {contact.blocked ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[9px] font-bold uppercase text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
                          blocked
                        </span>
                      ) : (
                        <Icon name="chevron-right" className="h-4 w-4 text-slate-300" />
                      )}
                    </button>
                  ))}
                </div>
              )
            ) : null}
          </>
        ) : null}

        {step === 'amount' ? (
          <>
            <div className="flex flex-col items-center rounded-3xl bg-gradient-to-br from-brand-50 to-white p-5 dark:from-brand-500/10 dark:to-transparent">
              <Avatar name={target.name} initials={target.initials} color={target.color} size="lg" />
              <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{target.name}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {target.upi} · {target.bank}
              </p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Icon name="check" className="h-3 w-3" strokeWidth={3} /> Name verified
              </span>
            </div>

            <div className="mt-5 rounded-3xl border border-slate-100 p-4 dark:border-white/10">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Amount
              </label>
              <div className="mt-1 flex items-center">
                <span className="text-3xl font-semibold text-slate-400">₹</span>
                <input
                  ref={amountRef}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, ''))}
                  placeholder="0"
                  inputMode="decimal"
                  className="w-full bg-transparent px-2 py-1 text-3xl font-bold text-slate-900 outline-none placeholder:text-slate-300 dark:text-white"
                />
              </div>
              <div className="mt-2 flex gap-2">
                {[100, 500, 1000, 2000].map((quick) => (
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
                    placeholder="What is this for?"
                    className={inputClass}
                  />
                </Field>
              </div>
              {error ? <p className="mt-2 text-xs font-medium text-rose-600">{error}</p> : null}
              <Button className="mt-4 w-full" disabled={!amountValue} onClick={goToPin}>
                Continue
              </Button>
            </div>
          </>
        ) : null}

        {step === 'pin' ? (
          <div className="rounded-3xl border border-slate-100 p-4 pt-5 dark:border-white/10">
            <div className="mb-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Paying</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{money(amountValue)}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                to {target.name} · {target.upi}
              </p>
            </div>
            <PinPad
              value={pin}
              onChange={(next) => {
                setPin(next);
                if (next.length === 4) setTimeout(() => submit(next), 120);
              }}
              error={error}
            />
            <p className="mt-4 text-center text-[11px] text-slate-400">Demo PIN: 1234</p>
          </div>
        ) : null}

        {step === 'processing' ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="relative mb-6">
              <span className="absolute inset-0 animate-pulse-ring rounded-full bg-brand/30" />
              <span className="relative grid h-20 w-20 place-items-center rounded-full bg-brand text-white shadow-float">
                <svg className="h-9 w-9 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-white">Processing payment</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Sending {money(amountValue)} to {target.name}
            </p>
            <p className="mt-6 text-[10px] font-medium uppercase tracking-widest text-slate-400">
              Secure UPI · demo network
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Detail({ label, value, mono = false }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200/60 py-1.5 last:border-0 dark:border-white/10">
      <span className="shrink-0 text-[11px] text-slate-400">{label}</span>
      <span
        className={`text-right text-[11px] font-semibold text-slate-800 dark:text-slate-100 ${mono ? 'font-mono' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}
