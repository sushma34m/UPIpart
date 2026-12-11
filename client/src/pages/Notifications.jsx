import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { Button, EmptyState, Header, Skeleton } from '../components/Ui';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { dayTime } from '../lib/format';

const TYPE_STYLES = {
  credit: { icon: 'down-left', ring: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  request: { icon: 'send', ring: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
  fraud: { icon: 'shield', ring: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
  interbank: { icon: 'alert', ring: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  security: { icon: 'lock', ring: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300' },
  info: { icon: 'info', ring: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300' },
};

export default function Notifications() {
  const navigate = useNavigate();
  const { user, version, toast, refresh } = useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .notifications(user.upi)
      .then((data) => {
        if (!alive) return;
        setItems(data.notifications);
        if (data.unread > 0) api.markRead(user.upi).then(() => refresh()).catch(() => {});
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user.upi, version, toast, refresh]);

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#0b0f14]">
      <Header
        title="Notifications"
        subtitle={items.length ? `${items.length} recent updates` : 'Live alerts appear here'}
        back
        right={
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 active:scale-95 dark:bg-white/10 dark:text-slate-200"
          >
            Done
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-2">
        {loading ? (
          <div className="space-y-3 pt-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="mb-1.5 h-3 w-40" />
                  <Skeleton className="h-2.5 w-56" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell"
            title="No notifications yet"
            body="You will get a live alert here when you receive money, when someone requests money, or when a fraud alert is raised."
            action={<Button onClick={() => navigate('/home')}>Back to home</Button>}
          />
        ) : (
          <div className="space-y-1.5">
            {items.map((item) => {
              const style = TYPE_STYLES[item.type] || TYPE_STYLES.info;
              return (
                <div
                  key={item.id}
                  className={`flex gap-3 rounded-2xl p-3 ${
                    item.read ? 'opacity-80' : 'bg-slate-50 dark:bg-white/5'
                  }`}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${style.ring}`}>
                    <Icon name={style.icon} className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold leading-snug text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {item.body}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">{dayTime(item.createdAt)}</p>
                  </div>
                  {!item.read ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" /> : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
