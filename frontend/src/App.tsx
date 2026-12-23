import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, RoleRoute } from './auth/RoleRoute';
import AppShell from './layouts/AppShell';
import PublicLayout from './layouts/PublicLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdminReferencesPage from './pages/admin/AdminReferencesPage';
import StaffAccountsPage from './pages/admin/StaffAccountsPage';
import SolverAlgorithmPage from './pages/admin/SolverAlgorithmPage';
import CoordinatorReferencesPage from './pages/CoordinatorReferencesPage';
import TimetablePage from './pages/public/TimetablePage';
import AnnouncementsPage from './pages/public/AnnouncementsPage';
import ExamPlanningPage from './pages/public/ExamPlanningPage';
import FreeRoomsPage from './pages/public/FreeRoomsPage';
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
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/connexion-etudiant" element={<StudentLoginPage />} />
        <Route path="/calendrier" element={<TimetablePage />} />
        <Route path="/avis" element={<AnnouncementsPage />} />
        <Route path="/planning-ds" element={<ExamPlanningPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/app" element={<DashboardPage />} />
        <Route
          path="/app/mon-planning"
          element={
            <RoleRoute roles={['teacher']}>
              <TeacherPlanningPage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/indisponibilites"
          element={
            <RoleRoute roles={['teacher']}>
              <UnavailabilityPage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/avis/proposer"
          element={
            <RoleRoute roles={['teacher']}>
              <ProposeAnnouncementPage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/seances/nouvelle"
          element={
            <RoleRoute roles={['admin', 'coordinator']}>
              <SessionFormPage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/versions"
          element={
            <RoleRoute roles={['admin', 'coordinator']}>
              <VersionsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/avis/validation"
          element={
            <RoleRoute roles={['admin', 'coordinator']}>
              <AnnouncementsQueuePage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/periodes"
          element={
            <RoleRoute roles={['admin', 'coordinator']}>
              <PeriodsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/app/salles-libres"
          element={
            <RoleRoute roles={['admin', 'coordinator']}>
              <FreeRoomsPage />
            </RoleRoute>
          }
        />
        <Route path="/salles-libres" element={<Navigate to="/app/salles-libres" replace />} />
        <Route
          path="/app/indisponibilites-departement"
          element={
            <RoleRoute roles={['coordinator', 'admin']}>
              <DepartmentUnavailabilitiesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/referentiels"
          element={
            <RoleRoute roles={['admin']}>
              <AdminReferencesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/comptes"
          element={
            <RoleRoute roles={['admin']}>
              <StaffAccountsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/solver"
          element={
            <RoleRoute roles={['admin']}>
              <SolverAlgorithmPage />
            </RoleRoute>
          }
        />
        <Route
          path="/coordinateur/referentiels"
          element={
            <RoleRoute roles={['coordinator', 'admin']}>
              <CoordinatorReferencesPage />
            </RoleRoute>
          }
        />
      </Route>

      <Route path="/" element={<Navigate to="/calendrier" replace />} />
      <Route path="*" element={<Navigate to="/calendrier" replace />} />
    </Routes>
  );
}
