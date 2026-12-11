import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { useApp } from '../lib/store';

export default function Splash() {
  const navigate = useNavigate();
  const { user } = useApp();

  useEffect(() => {
    const timer = setTimeout(() => navigate(user ? '/home' : '/login', { replace: true }), 1600);
    return () => clearTimeout(timer);
  }, [navigate, user]);

  return (
    <button
      type="button"
      onClick={() => navigate(user ? '/home' : '/login', { replace: true })}
      className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#1a73e8] via-[#1a73e8] to-[#0b4fb3] text-white"
    >
      <div className="relative">
        <span className="absolute inset-0 animate-pulse-ring rounded-full bg-white/25" />
        <Logo size={92} className="relative animate-pop shadow-2xl" />
      </div>
      <h1 className="mt-6 animate-fade text-3xl font-bold tracking-tight">PayDemo</h1>
      <p className="mt-1 animate-fade text-sm text-white/80">Demo UPI payments</p>
      <div className="mt-10 h-1 w-32 overflow-hidden rounded-full bg-white/25">
        <div className="h-full w-1/2 animate-[shimmer_1.4s_infinite] rounded-full bg-white" />
      </div>
      <p className="absolute bottom-10 text-[11px] font-medium tracking-wide text-white/70">
        Simulated money · Hackathon demo
      </p>
    </button>
  );
}
