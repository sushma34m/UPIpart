import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { Header, Spinner } from '../components/Ui';
import { haptic } from '../lib/haptics';

function parseUpi(text) {
  if (!text) return null;
  const value = String(text).trim();
  if (value.toLowerCase().startsWith('upi://')) {
    try {
      const query = value.split('?')[1] || '';
      const params = new URLSearchParams(query);
      const pa = params.get('pa');
      if (pa) return { upi: pa, amount: params.get('am') || '', name: params.get('pn') || '' };
    } catch {
      return null;
    }
  }
  if (/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/i.test(value)) return { upi: value };
  return null;
}

export default function Scan() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('starting');
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const [fileBusy, setFileBusy] = useState(false);
  const scannerRef = useRef(null);
  const handledRef = useRef(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;
        const scanner = new Html5Qrcode('qr-reader', { verbose: false });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 236, height: 236 }, aspectRatio: 1 },
          (decoded) => {
            if (handledRef.current) return;
            const parsed = parseUpi(decoded);
            if (!parsed) {
              setError('That QR code is not a UPI payment code.');
              return;
            }
            handledRef.current = true;
            haptic(25);
            scanner
              .stop()
              .catch(() => {})
              .finally(() => {
                navigate(`/pay?to=${encodeURIComponent(parsed.upi)}${parsed.amount ? `&amt=${parsed.amount}` : ''}`);
              });
          },
          () => {},
        );
        if (!cancelled) setStatus('scanning');
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setError('Camera could not start. Allow camera access, or enter a UPI ID below.');
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        try {
          scanner.stop().then(() => scanner.clear()).catch(() => {});
        } catch {
          // already stopped
        }
      }
    };
  }, [navigate]);

  const handleFile = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setFileBusy(true);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const reader = new Html5Qrcode('qr-file-reader', { verbose: false });
      let decoded = '';
      try {
        decoded = await reader.scanFile(file, false);
      } finally {
        try {
          reader.clear();
        } catch {
          // nothing to clear
        }
      }
      const parsed = parseUpi(decoded);
      if (!parsed) {
        setError('That image has no UPI QR code. Try another picture.');
        return;
      }
      handledRef.current = true;
      haptic(25);
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        try {
          await scanner.stop();
          scanner.clear();
        } catch {
          // camera already off
        }
      }
      navigate(`/pay?to=${encodeURIComponent(parsed.upi)}${parsed.amount ? `&amt=${parsed.amount}` : ''}`);
    } catch {
      setError('Could not read a QR code from that image.');
    } finally {
      setFileBusy(false);
    }
  };

  const submitManual = (event) => {
    event.preventDefault();
    const parsed = parseUpi(manual);
    if (!parsed) {
      setError('Enter a valid UPI ID, like name@bank');
      return;
    }
    navigate(`/pay?to=${encodeURIComponent(parsed.upi)}`);
  };

  return (
    <div className="flex h-full flex-col bg-[#0b0f14] text-white">
      <Header
        title="Scan any QR"
        subtitle="Point the camera at a PayDemo or UPI QR"
        back
        transparent
        right={
          <button
            type="button"
            onClick={() => navigate('/qr')}
            className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white active:scale-95"
          >
            My QR
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        <div className="relative mx-auto mt-2 aspect-square w-full max-w-[330px] overflow-hidden rounded-[28px] bg-black ring-1 ring-white/10">
          <div id="qr-reader" className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_42%,rgba(0,0,0,0.45)_100%)]" />
            {['left-6 top-6 border-l-2 border-t-2 rounded-tl-xl', 'right-6 top-6 border-r-2 border-t-2 rounded-tr-xl', 'left-6 bottom-6 border-l-2 border-b-2 rounded-bl-xl', 'right-6 bottom-6 border-r-2 border-b-2 rounded-br-xl'].map(
              (cls) => (
                <span key={cls} className={`absolute h-12 w-12 border-white/90 ${cls}`} />
              ),
            )}
            <span className="absolute inset-x-10 top-1/2 h-px animate-pulse bg-brand-300/80 shadow-[0_0_18px_2px_rgba(26,115,232,0.9)]" />
            {status === 'starting' ? (
              <div className="absolute inset-0 grid place-items-center gap-2 bg-black/40">
                <div className="flex flex-col items-center gap-2">
                  <Spinner className="h-6 w-6 text-white" />
                  <p className="text-xs text-white/70">Starting camera…</p>
                </div>
              </div>
            ) : null}
            {status === 'error' ? (
              <div className="absolute inset-0 grid place-items-center bg-black/60 px-6 text-center">
                <div>
                  <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-white/10">
                    <Icon name="camera" className="h-6 w-6" />
                  </span>
                  <p className="text-sm font-semibold">Camera not available</p>
                  <p className="mt-1 text-xs text-white/60">{error}</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-white/50">
          Camera frames never leave your device. Scanning is only for the demo.
        </p>

        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
        <div id="qr-file-reader" className="hidden" />

        <button
          type="button"
          onClick={() => fileRef.current && fileRef.current.click()}
          disabled={fileBusy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-3 text-[13px] font-semibold text-white ring-1 ring-white/15 active:scale-[0.99] disabled:opacity-60"
        >
          {fileBusy ? <Spinner className="h-4 w-4 text-white" /> : <Icon name="image" className="h-4 w-4" />}
          {fileBusy ? 'Reading image…' : 'Choose QR from gallery'}
        </button>

        <form onSubmit={submitManual} className="mt-4 rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
          <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-white/50">
            Or enter a UPI ID
          </label>
          <div className="flex gap-2">
            <input
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              placeholder="name@bank"
              autoCapitalize="none"
              autoCorrect="off"
              className="w-full rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-brand-300"
            />
            <button
              type="submit"
              className="shrink-0 rounded-2xl bg-brand px-4 text-sm font-semibold text-white active:scale-95"
            >
              Pay
            </button>
          </div>
          {error && status !== 'error' ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}
        </form>

        <button
          type="button"
          onClick={() => navigate('/qr')}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-white/5 p-3.5 text-left ring-1 ring-white/10 active:scale-[0.99]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full bg-brand/20 text-brand-200">
            <Icon name="qr" className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-[13px] font-semibold">Show my QR code</span>
            <span className="block text-[11px] text-white/50">Let another phone scan and pay you</span>
          </span>
          <Icon name="chevron-right" className="h-4 w-4 text-white/40" />
        </button>
      </div>
    </div>
  );
}
