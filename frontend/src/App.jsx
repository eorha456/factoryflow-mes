import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ItemsPage from './pages/ItemsPage';
import PartnersPage from './pages/PartnersPage';
import BomPage from './pages/BomPage';
import InventoryPage from './pages/InventoryPage';
import ProductionPage from './pages/ProductionPage';

function RequireAuth() {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();
  const [slowInit, setSlowInit] = useState(false);

  useEffect(() => {
    if (!initializing) {
      setSlowInit(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlowInit(true), 4000);
    return () => window.clearTimeout(timer);
  }, [initializing]);

  if (initializing) {
    return (
      <div className="auth-shell">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2 className="auth-brand-title" style={{ fontSize: 22 }}>
            FactoryFlow
          </h2>
          <p className="meta-text" style={{ marginTop: 10 }}>
            로그인 세션을 확인하는 중입니다...
          </p>
          {slowInit && (
            <div className="cold-start-banner" style={{ marginTop: 14, textAlign: 'left' }}>
              <strong>무료 클라우드 서버가 절전 상태에서 깨어나는 중입니다.</strong>
              <span>최초 접속 시 최대 40~60초 정도 소요될 수 있습니다.</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<Layout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/items" element={<ItemsPage />} />
                <Route path="/partners" element={<PartnersPage />} />
                <Route path="/boms" element={<BomPage />} />
                <Route path="/inventories" element={<InventoryPage />} />
                <Route path="/production" element={<ProductionPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}
