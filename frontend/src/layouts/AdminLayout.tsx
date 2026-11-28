import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const links = [
  { to: '/admin', label: 'Tableau de bord', end: true },
  { to: '/admin/annees-universitaires', label: 'Années' },
  { to: '/admin/facultes', label: 'Facultés' },
  { to: '/admin/departements', label: 'Départements' },
  { to: '/admin/filieres', label: 'Filières' },
  { to: '/admin/niveaux', label: 'Niveaux' },
  { to: '/admin/groupes', label: 'Groupes' },
  { to: '/admin/semestres', label: 'Semestres' },
  { to: '/admin/modules', label: 'Modules' },
  { to: '/admin/module-charges', label: 'Charges' },
  { to: '/admin/salles', label: 'Salles' },
  { to: '/admin/enseignants', label: 'Enseignants' },
  { to: '/admin/etudiants', label: 'Étudiants' },
  { to: '/admin/surveillants', label: 'Surveillants' },
  { to: '/admin/enseignant-modules', label: 'Affectations' },
  { to: '/admin/creneaux', label: 'Créneaux' },
  { to: '/admin/jours-bloques', label: 'Jours bloqués' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-slate-200 bg-white/90 lg:border-b-0 lg:border-r">
        <div className="px-4 py-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
            Emplois du temps
          </p>
          <p className="mt-1 text-sm text-slate-500">Administration</p>
        </div>
        <nav className="max-h-[70vh] space-y-0.5 overflow-y-auto px-2 pb-4 lg:max-h-none">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm ${
                  isActive
                    ? 'bg-sky-50 font-medium text-sky-800'
                    : 'text-slate-600 hover:bg-slate-50'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur">
          <div className="text-sm text-slate-600">
            {user?.name} · {user?.roles.map((r) => r.role).join(', ') || 'sans rôle'}
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            Déconnexion
          </button>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
