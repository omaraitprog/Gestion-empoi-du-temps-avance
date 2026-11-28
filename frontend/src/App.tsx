import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, RoleRoute } from './auth/RoleRoute';
import AppShell from './layouts/AppShell';
import PublicLayout from './layouts/PublicLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdminReferencesPage from './pages/admin/AdminReferencesPage';
import StaffAccountsPage from './pages/admin/StaffAccountsPage';
import CoordinatorReferencesPage from './pages/CoordinatorReferencesPage';
import TimetablePage from './pages/public/TimetablePage';
import AnnouncementsPage from './pages/public/AnnouncementsPage';
import ExamPlanningPage from './pages/public/ExamPlanningPage';
import StudentLoginPage from './pages/student/StudentLoginPage';
import TeacherPlanningPage from './pages/teacher/TeacherPlanningPage';
import UnavailabilityPage from './pages/teacher/UnavailabilityPage';
import ProposeAnnouncementPage from './pages/teacher/ProposeAnnouncementPage';
import SessionFormPage from './pages/staff/SessionFormPage';
import VersionsPage from './pages/staff/VersionsPage';
import AnnouncementsQueuePage from './pages/staff/AnnouncementsQueuePage';
import PeriodsPage from './pages/staff/PeriodsPage';
import DepartmentUnavailabilitiesPage from './pages/coordinator/DepartmentUnavailabilitiesPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/connexion-etudiant" element={<PublicLayout />}>
        <Route index element={<StudentLoginPage />} />
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="/calendrier" element={<TimetablePage />} />
        <Route path="/avis" element={<AnnouncementsPage />} />
        <Route path="/planning-ds" element={<ExamPlanningPage />} />
      </Route>

      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route
          path="mon-planning"
          element={<RoleRoute roles={['teacher', 'admin']}><TeacherPlanningPage /></RoleRoute>}
        />
        <Route
          path="indisponibilites"
          element={<RoleRoute roles={['teacher', 'admin']}><UnavailabilityPage /></RoleRoute>}
        />
        <Route
          path="avis/proposer"
          element={<RoleRoute roles={['teacher', 'admin']}><ProposeAnnouncementPage /></RoleRoute>}
        />
        <Route
          path="seances/nouvelle"
          element={<RoleRoute roles={['admin', 'coordinator']}><SessionFormPage /></RoleRoute>}
        />
        <Route
          path="versions"
          element={<RoleRoute roles={['admin', 'coordinator']}><VersionsPage /></RoleRoute>}
        />
        <Route
          path="avis/validation"
          element={<RoleRoute roles={['admin', 'coordinator']}><AnnouncementsQueuePage /></RoleRoute>}
        />
        <Route
          path="periodes"
          element={<RoleRoute roles={['admin', 'coordinator']}><PeriodsPage /></RoleRoute>}
        />
        <Route
          path="indisponibilites-departement"
          element={<RoleRoute roles={['coordinator', 'admin']}><DepartmentUnavailabilitiesPage /></RoleRoute>}
        />
      </Route>

      <Route
        path="/admin/referentiels"
        element={<RoleRoute roles={['admin']}><AdminReferencesPage /></RoleRoute>}
      />
      <Route
        path="/admin/comptes"
        element={<RoleRoute roles={['admin']}><StaffAccountsPage /></RoleRoute>}
      />
      <Route
        path="/coordinateur/referentiels"
        element={<RoleRoute roles={['coordinator', 'admin']}><CoordinatorReferencesPage /></RoleRoute>}
      />

      <Route path="/" element={<Navigate to="/calendrier" replace />} />
      <Route path="*" element={<Navigate to="/calendrier" replace />} />
    </Routes>
  );
}
