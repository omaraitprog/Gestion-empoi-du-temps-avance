import { useAuth, type AssignedRole } from '../auth/AuthContext';
import { Link } from 'react-router-dom';

const roleLabels: Record<AssignedRole['role'], string> = {
  admin: 'Administrateur',
  coordinator: 'Coordinateur',
  teacher: 'Enseignant',
  student: 'Étudiant',
};

function formatRole(assignment: AssignedRole): string {
  const label = roleLabels[assignment.role] ?? assignment.role;
  return assignment.department_name ? `${label} — ${assignment.department_name}` : label;
}

export default function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-10">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sky-700">Emplois du temps</p>
          <h1 className="mt-1 text-3xl font-semibold text-slate-900">
            Tableau de bord
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          Déconnexion
        </button>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
        <p className="text-slate-900">
          Bienvenue, <strong>{user?.name}</strong>.
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Page protégée servie par le frontend React, authentifiée via l’API
          Laravel + Sanctum.
        </p>
        <dl className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          <div>
            <dt className="font-medium text-slate-800">E-mail</dt>
            <dd>{user?.email}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-800">Droits</dt>
            <dd>
              {user?.roles.length
                ? user.roles.map(formatRole).join(', ')
                : 'Aucun droit attribué'}
            </dd>
          </div>
        </dl>
      </section>
      {user?.roles.some((role) => role.role === 'admin') && (
        <section className="mt-5 rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Démarrer la configuration</h2>
          <p className="mt-1 text-sm text-slate-600">Créez les départements, filières, années et parcours annuels.</p>
          <Link to="/admin/referentiels" className="mt-4 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">Gérer les référentiels</Link>
        </section>
      )}
      {user?.roles.some((role) => role.role === 'coordinator') && (
        <section className="mt-5 rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Référentiels de mon département</h2>
          <p className="mt-1 text-sm text-slate-600">Consultation des parcours et ressources liés à votre département.</p>
          <Link to="/coordinateur/referentiels" className="mt-4 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">Consulter les référentiels</Link>
        </section>
      )}
    </div>
  );
}
