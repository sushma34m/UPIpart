import { useEffect, useState } from 'react';

function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(timer);
  }, []);
  const time = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false });

  return (
    <div className="relative z-30 flex h-8 shrink-0 items-center justify-between px-5 pt-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
      <span>{time}</span>
      <div className="flex items-center gap-1.5">
        <svg viewBox="0 0 18 12" className="h-2.5 w-4 fill-current" aria-hidden="true">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" opacity="0.35" />
        </svg>
        <svg viewBox="0 0 16 12" className="h-2.5 w-4 fill-current" aria-hidden="true">
          <path d="M8 2.2c2.1 0 4 .8 5.4 2.1l1.2-1.2A9.5 9.5 0 0 0 8 .6 9.5 9.5 0 0 0 1.4 3.1l1.2 1.2A7.8 7.8 0 0 1 8 2.2Z" />
          <path d="M8 5.6c1.2 0 2.4.5 3.2 1.3l1.2-1.2A6.2 6.2 0 0 0 8 4a6.2 6.2 0 0 0-4.4 1.7l1.2 1.2A4.6 4.6 0 0 1 8 5.6Z" />
          <circle cx="8" cy="9.4" r="1.6" />
        </svg>
        <div className="flex items-center gap-0.5">
          <div className="relative h-2.5 w-5 rounded-[3px] border border-current/60 p-[1.5px]">
            <div className="h-full w-[72%] rounded-[1px] bg-current" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PhoneFrame({ children }) {
  return (
    <div className="flex min-h-full w-full items-stretch justify-center bg-[#e9eef6] md:items-center md:bg-gradient-to-br md:from-[#dbe7fb] md:via-[#eef3fb] md:to-[#e6ecf7] md:p-6 md:dark:from-[#05070a] md:dark:via-[#0a0f16] md:dark:to-black">
      <div className="relative h-[100dvh] w-full overflow-hidden bg-white dark:bg-[#0b0f14] md:h-[844px] md:max-h-[92vh] md:w-[390px] md:rounded-[44px] md:border-[9px] md:border-[#101418] md:shadow-[0_40px_90px_-30px_rgba(15,23,42,0.65)] md:ring-1 md:ring-black/20">
        <div className="pointer-events-none absolute left-1/2 top-1.5 z-40 hidden h-[22px] w-[110px] -translate-x-1/2 rounded-full bg-[#101418] md:block" />
        <div className="flex h-full w-full flex-col pt-[env(safe-area-inset-top,0px)] md:pt-0">
          <StatusBar />
          <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
        </div>
      </div>
    </div>
  );
}
