import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import AcademicReferencesPage from './pages/AcademicReferencesPage';
import CoordinatorReferencesPage from './pages/CoordinatorReferencesPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        Chargement…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-slate-600">Chargement…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.roles.some((role) => role.role === 'admin')) return <Navigate to="/" replace />;
  return children;
}

function CoordinatorRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-slate-600">Chargement…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.roles.some((role) => role.role === 'coordinator')) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/referentiels" element={<AdminRoute><AcademicReferencesPage /></AdminRoute>} />
      <Route path="/coordinateur/referentiels" element={<CoordinatorRoute><CoordinatorReferencesPage /></CoordinatorRoute>} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
