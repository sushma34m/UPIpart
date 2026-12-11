import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { api, API_BASE } from './api';
import { money } from './format';
import { haptic } from './haptics';

const AppContext = createContext(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('paydemo:user') || 'null');
  } catch {
    return null;
  }
};

export function AppProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [theme, setTheme] = useState(() => localStorage.getItem('paydemo:theme') || 'light');
  const [toasts, setToasts] = useState([]);
  const [version, setVersion] = useState(0);
  const [connected, setConnected] = useState(false);
  const [unread, setUnread] = useState(0);
  const [socket, setSocket] = useState(null);

  const userRef = useRef(user);
  userRef.current = user;

  const pushToast = useCallback((message, type = 'info', options = {}) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((current) => [...current.slice(-2), { id, message, type, title: options.title }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, options.duration || 4200);
    if (type === 'success') haptic(18);
    else if (type === 'error') haptic([20, 40, 20]);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('paydemo:theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0f14' : '#1a73e8');
  }, [theme]);

  useEffect(() => {
    const client = io(API_BASE || undefined, {
      transports: ['websocket', 'polling'],
      reconnectionDelayMax: 4000,
    });
    setSocket(client);

    client.on('connect', () => {
      setConnected(true);
      if (userRef.current) client.emit('join', userRef.current.upi);
    });
    client.on('disconnect', () => setConnected(false));

    client.on('transaction', (txn) => {
      const me = userRef.current;
      setVersion((v) => v + 1);
      if (!me) return;
      if (txn.toUpi === me.upi && txn.status === 'SUCCESS' && txn.source !== 'auto' && txn.source !== 'seed') {
        pushToast(`From ${txn.fromName}${txn.note ? ' • ' + txn.note : ''}`, 'success', {
          title: `Received ${money(txn.amount)}`,
          duration: 5000,
        });
      }
    });

    client.on('notification', (item) => {
      const me = userRef.current;
      if (me && item.upi === me.upi) setUnread((count) => count + 1);
    });

    client.on('request:new', (request) => {
      const me = userRef.current;
      setVersion((v) => v + 1);
      if (me && request.toUpi === me.upi) {
        pushToast(request.note || 'Tap to approve or decline', 'request', {
          title: `${request.fromName} requested ${money(request.amount)}`,
          duration: 6000,
        });
      }
    });

    client.on('request:update', () => setVersion((v) => v + 1));
    client.on('reset', () => {
      setVersion((v) => v + 1);
      pushToast('Demo data is back to the seed state.', 'info', { title: 'Reset done' });
    });

    client.on('fraud:alert', (alert) => {
      setVersion((v) => v + 1);
      pushToast(`${alert.name} (${alert.bank}) — ${alert.reason}`, 'error', {
        title: alert.blocked ? 'Account frozen' : 'Account flagged',
        duration: 6500,
      });
    });

    client.on('interbank:alert', (alert) => {
      const me = userRef.current;
      setVersion((v) => v + 1);
      if (me && alert.toUpi === me.upi) {
        pushToast(alert.message, 'warning', { title: 'Inter-bank alert', duration: 7000 });
      }
    });

    return () => {
      client.close();
    };
  }, [pushToast]);

  useEffect(() => {
    if (user && socket) socket.emit('join', user.upi);
    setUnread(0);
  }, [user, socket]);

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    api
      .notifications(user.upi)
      .then((data) => {
        if (alive) setUnread(data.unread);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, version]);

  const login = useCallback(async (upi, pin) => {
    const data = await api.login(upi, pin);
    localStorage.setItem('paydemo:user', JSON.stringify(data.user));
    setUser(data.user);
    setVersion((v) => v + 1);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('paydemo:user');
    setUser(null);
  }, []);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const value = useMemo(
    () => ({
      user,
      login,
      logout,
      theme,
      toggleTheme,
      toast: pushToast,
      toasts,
      version,
      refresh,
      connected,
      unread,
      socket,
    }),
    [user, login, logout, theme, toggleTheme, pushToast, toasts, version, refresh, connected, unread, socket],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
