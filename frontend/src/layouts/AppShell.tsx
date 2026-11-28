import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { formatRole, hasRole } from '../lib/roles';

type NavItem = { to: string; label: string; end?: boolean };

export default function AppShell() {
  const { user, logout } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator');
  const isTeacher = hasRole(user, 'teacher');

  const links: NavItem[] = [
    { to: '/app', label: 'Tableau de bord', end: true },
  ];

  if (isAdmin) {
    links.push(
      { to: '/admin/comptes', label: 'Comptes personnel' },
      { to: '/admin/referentiels', label: 'Référentiels' },
      { to: '/app/seances/nouvelle', label: 'Séances' },
      { to: '/app/versions', label: 'Versions' },
      { to: '/app/avis/validation', label: 'File des avis' },
      { to: '/app/periodes', label: 'Périodes' },
    );
  }

  if (isCoordinator && !isAdmin) {
    links.push(
      { to: '/coordinateur/referentiels', label: 'Référentiels' },
      { to: '/app/seances/nouvelle', label: 'Saisie séance' },
      { to: '/app/versions', label: 'Versions' },
      { to: '/app/avis/validation', label: 'File des avis' },
      { to: '/app/periodes', label: 'Soutenances' },
      { to: '/app/indisponibilites-departement', label: 'Indisponibilités' },
    );
  }

  if (isTeacher) {
    links.push(
      { to: '/app/mon-planning', label: 'Mon planning' },
      { to: '/app/indisponibilites', label: 'Indisponibilités' },
      { to: '/app/avis/proposer', label: 'Proposer un avis' },
    );
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-[var(--color-line)] bg-[var(--color-ink)] text-white lg:border-b-0">
        <div className="px-5 py-6">
          <p className="font-display text-lg font-semibold">EST Agadir</p>
          <p className="mt-1 text-xs text-white/55">
            {isAdmin
              ? 'Administration'
              : isCoordinator
                ? 'Espace coordinateur'
                : isTeacher
                  ? 'Espace enseignant'
                  : 'Espace personnel'}
          </p>
        </div>
        <nav className="space-y-0.5 px-3 pb-6">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `block rounded-xl px-3 py-2.5 text-sm transition ${
                  isActive ? 'bg-white/12 font-medium text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
          <NavLink
            to="/calendrier"
            className="mt-4 block rounded-xl px-3 py-2.5 text-sm text-teal-200/90 hover:bg-white/8"
          >
            Voir le calendrier public
          </NavLink>
        </nav>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] bg-white/70 px-4 py-3 backdrop-blur sm:px-6">
          <div>
            <p className="text-sm font-medium text-[var(--color-ink)]">{user?.name}</p>
            <p className="text-xs text-slate-500">
              {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit attribué'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm hover:bg-[var(--color-sand)]"
          >
            Déconnexion
          </button>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
