import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { hasRole } from '../lib/roles';

export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-slate-600">Chargement…</div>;
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!hasRole(user, 'admin')) return <Navigate to="/app" replace />;

  return children;
}

export function useCanWrite() {
  const { user } = useAuth();
  return hasRole(user, 'admin');
}
