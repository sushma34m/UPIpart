import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PhoneFrame from './components/PhoneFrame';
import ToastHost from './components/ToastHost';
import { AppProvider, useApp } from './lib/store';

import Splash from './pages/Splash';
import Login from './pages/Login';
import Home from './pages/Home';
import Pay from './pages/Pay';
import Scan from './pages/Scan';
import MyQR from './pages/MyQR';
import RequestMoney from './pages/RequestMoney';
import History from './pages/History';
import TxnDetail from './pages/TxnDetail';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Demo from './pages/Demo';

function RequireUser({ children }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Shell() {
  const location = useLocation();
  return (
    <PhoneFrame>
      <ToastHost />
      <div key={location.pathname} className="flex h-full min-h-0 animate-page flex-col">
        <Routes>
          <Route path="/" element={<Navigate to="/splash" replace />} />
          <Route path="/splash" element={<Splash />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/home"
            element={
              <RequireUser>
                <Home />
              </RequireUser>
            }
          />
          <Route
            path="/pay"
            element={
              <RequireUser>
                <Pay />
              </RequireUser>
            }
          />
          <Route
            path="/scan"
            element={
              <RequireUser>
                <Scan />
              </RequireUser>
            }
          />
          <Route
            path="/qr"
            element={
              <RequireUser>
                <MyQR />
              </RequireUser>
            }
          />
          <Route
            path="/request"
            element={
              <RequireUser>
                <RequestMoney />
              </RequireUser>
            }
          />
          <Route
            path="/history"
            element={
              <RequireUser>
                <History />
              </RequireUser>
            }
          />
          <Route
            path="/history/:txnId"
            element={
              <RequireUser>
                <TxnDetail />
              </RequireUser>
            }
          />
          <Route
            path="/notifications"
            element={
              <RequireUser>
                <Notifications />
              </RequireUser>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireUser>
                <Profile />
              </RequireUser>
            }
          />
          <Route path="/demo" element={<Demo />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </div>
    </PhoneFrame>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
