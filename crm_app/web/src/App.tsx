import { useCallback, useEffect, useState } from 'react';
import { Layout, NAV } from './components/Layout';
import type { RouteId } from './components/Layout';
import { useAuth } from './lib/auth';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Students from './pages/Students';
import Documents from './pages/Documents';
import Fees from './pages/Fees';
import Support from './pages/Support';
import Audit from './pages/Audit';
import Security from './pages/Security';

const VALID: RouteId[] = ['overview', 'students', 'documents', 'fees', 'support', 'audit', 'security'];

const readHash = (): RouteId => {
  const raw = window.location.hash.replace('#/', '');
  return (VALID as string[]).includes(raw) ? (raw as RouteId) : 'overview';
};

export default function App() {
  const { user, loading, can } = useAuth();
  const [route, setRoute] = useState<RouteId>(readHash);

  useEffect(() => {
    const onHashChange = () => setRoute(readHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: RouteId) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
  }, []);

  useEffect(() => {
    if (!user) return;
    const allowed = NAV.filter((item) => can(item.capability)).map((item) => item.id);
    if (allowed.length && !allowed.includes(route)) navigate(allowed[0]);
  }, [user, can, route, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 text-sm text-ink-muted">
        <Spinner /> Loading console…
      </div>
    );
  }

  if (!user) return <Login />;

  return (
    <Layout route={route} onNavigate={navigate}>
      {route === 'overview' && <Overview onOpenStudent={() => navigate('students')} />}
      {route === 'students' && <Students />}
      {route === 'documents' && <Documents />}
      {route === 'fees' && <Fees />}
      {route === 'support' && <Support />}
      {route === 'audit' && <Audit />}
      {route === 'security' && <Security />}
    </Layout>
  );
}
