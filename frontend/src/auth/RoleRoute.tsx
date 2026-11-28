import { Navigate } from 'react-router-dom';
import { useAuth, type AssignedRole } from './AuthContext';
import { hasRole } from '../lib/roles';

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center text-slate-600">
      Chargement…
    </div>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function RoleRoute({
  roles,
  children,
}: {
  roles: AssignedRole['role'][];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.some((role) => hasRole(user, role))) return <Navigate to="/app" replace />;
  return children;
}
