import { useEffect, useState } from 'react';
import { Sheet, Spinner } from './Ui';
import PinPad from './PinPad';
import { haptic } from '../lib/haptics';

export default function PinModal({
  open,
  onClose,
  onSubmit,
  title = 'Enter UPI PIN',
  subtitle = 'Your 4-digit UPI PIN',
  error = '',
  loading = false,
  extra = null,
}) {
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (open) setPin('');
  }, [open]);

  useEffect(() => {
    if (error) setPin('');
  }, [error]);

  const handle = (next) => {
    setPin(next);
    if (next.length === 4) {
      haptic(14);
      onSubmit?.(next);
    }
  };

  return (
    <Sheet open={open} onClose={loading ? () => {} : onClose} title={title} subtitle={subtitle}>
      {extra}
      <div className="mt-4">
        <PinPad value={pin} onChange={handle} error={error} disabled={loading} />
      </div>
      <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-slate-400">
        {loading ? <Spinner className="h-3 w-3" /> : null}
        {loading ? 'Checking PIN…' : 'Demo PIN for every account is 1234'}
      </div>
    </Sheet>
  );
}
