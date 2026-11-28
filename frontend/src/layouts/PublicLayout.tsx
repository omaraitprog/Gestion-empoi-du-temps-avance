import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { hasRole, primaryWorkspace } from '../lib/roles';

const links = [
  { to: '/calendrier', label: 'Calendrier' },
  { to: '/avis', label: 'Avis' },
  { to: '/planning-ds', label: 'Planning des DS' },
];

export default function PublicLayout() {
  const { user, logout } = useAuth();
  const staff = user && (hasRole(user, 'admin') || hasRole(user, 'coordinator') || hasRole(user, 'teacher'));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)]/80 bg-[var(--color-foam)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-8">
            <NavLink to="/calendrier" className="group">
              <p className="font-display text-xl font-semibold tracking-tight text-[var(--color-ink)] transition group-hover:text-[var(--color-sea)]">
                EST Agadir
              </p>
              <p className="text-xs text-slate-500">Emplois du temps</p>
            </NavLink>
            <nav className="hidden items-center gap-1 md:flex">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm transition ${
                      isActive
                        ? 'bg-[var(--color-sea-light)] font-medium text-[var(--color-sea-deep)]'
                        : 'text-slate-600 hover:bg-[var(--color-sand-deep)]/50'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                {hasRole(user, 'student') && (
                  <span className="hidden rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-xs font-medium text-[var(--color-sea-deep)] sm:inline">
                    Étudiant · {user.email}
                    {user.demo ? ' (démo)' : ''}
                  </span>
                )}
                {staff && (
                  <NavLink
                    to={primaryWorkspace(user)}
                    className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-sea-deep)] hover:bg-[var(--color-sea-light)]"
                  >
                    Espace personnel
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm hover:bg-[var(--color-sand)]"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/connexion-etudiant"
                  className="rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-[var(--color-sand-deep)]/50"
                >
                  Étudiant
                </NavLink>
                <NavLink
                  to="/login"
                  className="rounded-xl bg-[var(--color-ink)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--color-ink-soft)]"
                >
                  Personnel
                </NavLink>
              </>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-[var(--color-line)]/60 px-4 py-2 md:hidden">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${
                  isActive ? 'bg-[var(--color-sea-light)] text-[var(--color-sea-deep)]' : 'text-slate-600'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <Outlet />

      <footer className="mt-16 border-t border-[var(--color-line)] py-8 text-center text-sm text-slate-500">
        École Supérieure de Technologie d’Agadir — consultation des emplois du temps publiés
      </footer>
    </div>
  );
}
