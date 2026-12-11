import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { Header } from '../components/Ui';
import { useApp } from '../lib/store';

export default function MyQR() {
  const { user, toast } = useApp();
  const [copied, setCopied] = useState(false);
  const value = `upi://pay?pa=${encodeURIComponent(user.upi)}&pn=${encodeURIComponent(user.name)}&cu=INR`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(user.upi);
      setCopied(true);
      toast('UPI ID copied', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Could not copy the UPI ID', 'error');
    }
  };

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Pay me on PayDemo',
          text: `Pay ${user.name} on PayDemo: ${user.upi}`,
          url: window.location.href,
        });
      } else {
        await copy();
      }
    } catch {
      // user cancelled
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-[#0b0f14]">
      <Header title="My QR code" subtitle="Scan to pay me" back />
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-3">
        <div className="overflow-hidden rounded-[28px] bg-white shadow-card dark:bg-neutral-900">
          <div className="flex items-center gap-2 bg-gradient-to-r from-brand to-brand-600 px-4 py-3 text-white">
            <Logo size={26} />
            <span className="text-sm font-bold">PayDemo</span>
            <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider">
              Demo
            </span>
          </div>

          <div className="flex flex-col items-center px-5 pb-5 pt-5">
            <Avatar name={user.name} initials={user.initials} color={user.color} size="lg" />
            <p className="mt-2 text-base font-bold text-slate-900 dark:text-white">{user.name}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {user.upi} · {user.bank}
            </p>

            <div className="mt-5 rounded-3xl border-4 border-brand-50 bg-white p-3 dark:border-brand-500/20 dark:bg-white">
              <QRCodeSVG
                value={value}
                size={196}
                level="M"
                bgColor="#ffffff"
                fgColor="#0b0f14"
                marginSize={0}
                imageSettings={{
                  src: '/icon.svg',
                  height: 34,
                  width: 34,
                  excavate: true,
                }}
              />
            </div>

            <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Open PayDemo on the other phone, tap <span className="font-semibold">Scan</span>, and point the
              camera here.
            </p>

            <div className="mt-4 flex w-full items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                {user.upi}
              </span>
              <button
                type="button"
                onClick={copy}
                className="grid h-8 w-8 place-items-center rounded-full bg-white text-brand shadow-sm active:scale-90 dark:bg-white/10"
                aria-label="Copy UPI ID"
              >
                <Icon name={copied ? 'check' : 'copy'} className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={share}
            className="flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-xs font-semibold text-slate-700 shadow-card active:scale-95 dark:bg-white/5 dark:text-slate-100"
          >
            <Icon name="share" className="h-4 w-4" /> Share QR
          </button>
          <Link
            to="/home"
            className="flex items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-xs font-semibold text-white shadow-float active:scale-95"
          >
            <Icon name="home" className="h-4 w-4" /> Home
          </Link>
        </div>

        <p className="mt-4 text-center text-[10px] text-slate-400">
          This QR encodes a simulated UPI payment link. No real bank is involved.
        </p>
      </div>
    </div>
  );
}
