import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { hasRole, primaryWorkspace } from '../lib/roles';
import { MenuIcon } from '../components/ui/MenuIcon';

const links = [
  { to: '/calendrier', label: 'Calendrier' },
  { to: '/avis', label: 'Avis' },
  { to: '/planning-ds', label: 'Planning des DS' },
];

export default function PublicLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const staff = user && (hasRole(user, 'admin') || hasRole(user, 'coordinator') || hasRole(user, 'teacher'));
  const student = user && hasRole(user, 'student');

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="min-h-screen">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--color-line)]/80 bg-[var(--color-foam)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <NavLink to="/calendrier" className="group" onClick={closeMenu}>
            <p className="text-xl font-semibold tracking-tight text-[var(--color-ink)] transition group-hover:text-[var(--color-sea)]">
              EST Agadir
            </p>
            <p className="text-xs text-slate-400">Emplois du temps</p>
          </NavLink>

          <nav className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm transition ${
                    isActive
                      ? 'bg-[var(--color-sea-light)] font-semibold text-[var(--color-sea)]'
                      : 'text-slate-500 hover:bg-white hover:text-[var(--color-sea)]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                {student && (
                  <span className="rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-xs font-medium text-[var(--color-sea-deep)]">
                    Étudiant · {user.email}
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
                  className="rounded-xl bg-[var(--color-sea)] px-3.5 py-2 text-sm font-medium text-white shadow-md shadow-[var(--color-sea)]/25 hover:bg-[var(--color-sea-deep)]"
                >
                  Personnel
                </NavLink>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-xl border border-[var(--color-line)] bg-white p-2.5 text-[var(--color-ink)] md:hidden"
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MenuIcon open={menuOpen} />
          </button>
        </div>
      </header>

      {/* Panneau mobile */}
      <div
        className={`fixed inset-0 z-50 md:hidden ${menuOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        aria-hidden={!menuOpen}
      >
        <button
          type="button"
          className={`absolute inset-0 bg-[var(--color-ink)]/40 transition ${menuOpen ? 'opacity-100' : 'opacity-0'}`}
          aria-label="Fermer le menu"
          onClick={closeMenu}
        />
        <aside
          id="public-mobile-menu"
          className={`absolute right-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col border-l border-[var(--color-line)] bg-[var(--color-foam)] shadow-xl transition-transform duration-200 ${
            menuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[var(--color-line)] px-4 py-4">
            <div>
              <p className="font-display text-lg font-semibold text-[var(--color-ink)]">Menu</p>
              <p className="text-xs text-slate-500">Navigation</p>
            </div>
            <button
              type="button"
              className="rounded-xl border border-[var(--color-line)] bg-white p-2.5"
              aria-label="Fermer le menu"
              onClick={closeMenu}
            >
              <MenuIcon open />
            </button>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `block rounded-xl px-3 py-3 text-sm ${
                    isActive
                      ? 'bg-[var(--color-sea-light)] font-medium text-[var(--color-sea-deep)]'
                      : 'text-slate-700 hover:bg-[var(--color-sand-deep)]/50'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="space-y-2 border-t border-[var(--color-line)] p-4">
            {user ? (
              <>
                {student && (
                  <p className="rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-xs font-medium text-[var(--color-sea-deep)]">
                    Étudiant · {user.email}
                  </p>
                )}
                {staff && (
                  <NavLink
                    to={primaryWorkspace(user)}
                    onClick={closeMenu}
                    className="block rounded-xl bg-[var(--color-sea-light)] px-3 py-3 text-center text-sm font-medium text-[var(--color-sea-deep)]"
                  >
                    Espace personnel
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void logout();
                  }}
                  className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-3 text-sm"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/connexion-etudiant"
                  onClick={closeMenu}
                  className="block rounded-xl border border-[var(--color-line)] bg-white px-3 py-3 text-center text-sm"
                >
                  Connexion étudiant
                </NavLink>
                <NavLink
                  to="/login"
                  onClick={closeMenu}
                  className="block rounded-xl bg-[var(--color-sea)] px-3 py-3 text-center text-sm font-medium text-white shadow-md shadow-[var(--color-sea)]/25"
                >
                  Connexion personnel
                </NavLink>
              </>
            )}
          </div>
        </aside>
      </div>

      <div className="h-[4.5rem]" aria-hidden />

      <Outlet />

      <footer className="mt-16 border-t border-[var(--color-line)] py-8 text-center text-sm text-slate-500">
        École Supérieure de Technologie d’Agadir — consultation des emplois du temps publiés
      </footer>
    </div>
  );
}
