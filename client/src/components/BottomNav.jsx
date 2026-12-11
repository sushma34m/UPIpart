import { NavLink, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { haptic } from '../lib/haptics';

const TABS = [
  { to: '/home', label: 'Home', icon: 'home' },
  { to: '/scan', label: 'Scan', icon: 'scan', center: true },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/profile', label: 'Profile', icon: 'user' },
];

export default function BottomNav() {
  const navigate = useNavigate();
  return (
    <nav className="absolute inset-x-0 bottom-0 z-30 border-t border-slate-100 bg-white/95 backdrop-blur-xl dark:border-white/10 dark:bg-[#0b0f14]/95">
      <div className="safe-bottom flex items-end justify-around px-2 pb-2 pt-2">
        {TABS.map((tab) =>
          tab.center ? (
            <button
              key={tab.to}
              type="button"
              onClick={() => {
                haptic(10);
                navigate(tab.to);
              }}
              className="-mt-7 flex w-16 flex-col items-center gap-1"
            >
              <span className="grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-float ring-[5px] ring-white transition active:scale-95 dark:ring-[#0b0f14]">
                <Icon name={tab.icon} className="h-6 w-6" strokeWidth={2} />
              </span>
              <span className="text-[10px] font-semibold text-brand">{tab.label}</span>
            </button>
          ) : (
            <NavLink
              key={tab.to}
              to={tab.to}
              onClick={() => haptic(6)}
              className={({ isActive }) =>
                `flex w-16 flex-col items-center gap-1 rounded-xl py-1 transition ${
                  isActive ? 'text-brand' : 'text-slate-400 dark:text-slate-500'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={tab.icon} className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                  <span className="text-[10px] font-semibold">{tab.label}</span>
                </>
              )}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}
