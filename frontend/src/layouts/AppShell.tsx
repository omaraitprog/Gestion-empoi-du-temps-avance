import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { formatRole, hasRole } from '../lib/roles';
import { MenuIcon } from '../components/ui/MenuIcon';
import { IconBell, IconSearch, navIconFor } from '../components/ui/NavIcons';

type NavItem = { to: string; label: string; end?: boolean };

export default function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator');
  const isTeacher = hasRole(user, 'teacher');
  const studentOnly =
    Boolean(user) && hasRole(user, 'student') && !isAdmin && !isCoordinator && !isTeacher;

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

  if (studentOnly) {
    return <Navigate to="/calendrier" replace />;
  }

  const links: NavItem[] = [{ to: '/app', label: 'Tableau de bord', end: true }];

  if (isAdmin) {
    links.push(
      { to: '/admin/comptes', label: 'Comptes personnel' },
      { to: '/admin/referentiels', label: 'Référentiels' },
      { to: '/admin/solver', label: 'Générer brouillons' },
      { to: '/app/seances/nouvelle', label: 'Séances' },
      { to: '/app/versions', label: 'Versions' },
      { to: '/app/avis/validation', label: 'File des avis' },
      { to: '/app/periodes', label: 'Périodes' },
      { to: '/app/salles-libres', label: 'Salles libres' },
    );
  }

  if (isCoordinator && !isAdmin) {
    links.push(
      { to: '/coordinateur/referentiels', label: 'Référentiels' },
      { to: '/app/seances/nouvelle', label: 'Saisie séance' },
      { to: '/app/versions', label: 'Versions' },
      { to: '/app/avis/validation', label: 'File des avis' },
      { to: '/app/periodes', label: 'Soutenances' },
      { to: '/app/salles-libres', label: 'Salles libres' },
      { to: '/app/indisponibilites-departement', label: 'Indisponibilités dép.' },
    );
  }

  if (isTeacher) {
    links.push(
      { to: '/app/mon-planning', label: 'Mon planning' },
      { to: '/app/indisponibilites', label: 'Mes indisponibilités' },
      { to: '/app/avis/proposer', label: 'Proposer un avis' },
    );
  }

  const roleLabel = isAdmin
    ? 'Administration'
    : isCoordinator
      ? 'Espace coordinateur'
      : isTeacher
        ? 'Espace enseignant'
        : 'Espace personnel';

  function closeMenu() {
    setMenuOpen(false);
  }

  const initials =
    user?.name
      ?.split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() ?? '?';

  function renderNav(mobile = false) {
    return (
      <>
        {links.map((link) => {
          const Icon = navIconFor(link.to);
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={closeMenu}
              className={({ isActive }) =>
                mobile
                  ? `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition ${
                      isActive
                        ? 'bg-white font-semibold text-[var(--color-sea)]'
                        : 'text-white/85 hover:bg-white/12'
                    }`
                  : `group relative flex items-center gap-3 py-3 pl-5 pr-4 text-sm transition ${
                      isActive
                        ? 'font-semibold text-[var(--color-sea)]'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                    }`
              }
            >
              {({ isActive }) => (
                <>
                  {!mobile && isActive && (
                    <span className="absolute inset-y-1 left-0 right-0 rounded-l-none rounded-r-full bg-white shadow-[0_8px_20px_rgba(15,40,120,0.18)]" />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span>{link.label}</span>
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
        <NavLink
          to="/calendrier"
          onClick={closeMenu}
          className={`mt-4 flex items-center gap-3 px-5 py-3 text-sm text-white/70 transition hover:bg-white/10 hover:text-white ${
            mobile ? 'rounded-2xl' : ''
          }`}
        >
          {(() => {
            const Icon = navIconFor('/calendrier');
            return (
              <>
                <Icon className="h-[18px] w-[18px]" />
                Calendrier public
              </>
            );
          })()}
        </NavLink>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-foam)]">
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between bg-[var(--color-sidebar)] px-4 py-3 text-white lg:hidden">
        <div>
          <p className="text-base font-semibold tracking-tight">EST Agadir</p>
          <p className="text-[11px] text-white/70">{roleLabel}</p>
        </div>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-white/25 p-2.5 text-white"
          aria-expanded={menuOpen}
          aria-controls="staff-mobile-menu"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <MenuIcon open={menuOpen} />
        </button>
      </div>

      <div
        className={`fixed inset-0 z-50 lg:hidden ${menuOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        aria-hidden={!menuOpen}
      >
        <button
          type="button"
          className={`absolute inset-0 bg-black/45 transition ${menuOpen ? 'opacity-100' : 'opacity-0'}`}
          aria-label="Fermer le menu"
          onClick={closeMenu}
        />
        <aside
          id="staff-mobile-menu"
          className={`absolute left-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col bg-[var(--color-sidebar)] text-white shadow-xl transition-transform duration-200 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between px-5 py-5">
            <div>
              <p className="text-lg font-semibold tracking-tight">EST Agadir</p>
              <p className="mt-1 text-xs text-white/70">{roleLabel}</p>
            </div>
            <button
              type="button"
              className="rounded-xl border border-white/25 p-2.5"
              aria-label="Fermer le menu"
              onClick={closeMenu}
            >
              <MenuIcon open />
            </button>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">{renderNav(true)}</nav>
          <div className="border-t border-white/15 px-5 py-4">
            <p className="text-sm font-medium text-white">{user?.name}</p>
            <p className="mt-0.5 text-xs text-white/65">
              {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit attribué'}
            </p>
            <button
              type="button"
              onClick={() => {
                closeMenu();
                void logout();
              }}
              className="mt-3 w-full rounded-xl border border-white/25 px-3 py-2 text-sm text-white/90 hover:bg-white/10"
            >
              Déconnexion
            </button>
          </div>
        </aside>
      </div>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[250px] flex-col bg-[var(--color-sidebar)] text-white lg:flex">
        <div className="px-6 py-7">
          <p className="text-xl font-semibold tracking-tight">EST Agadir</p>
          <p className="mt-1 text-xs text-white/65">{roleLabel}</p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto pb-4 pr-3">{renderNav(false)}</nav>
        <div className="border-t border-white/15 px-6 py-5">
          <p className="text-sm font-medium text-white">{user?.name}</p>
          <p className="mt-0.5 text-xs text-white/65">
            {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit attribué'}
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-3 w-full rounded-xl border border-white/25 px-3 py-2 text-sm text-white/90 hover:bg-white/10"
          >
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="pt-[4.25rem] lg:pl-[250px] lg:pt-0">
        <header className="sticky top-0 z-30 hidden items-center justify-end gap-3 bg-[var(--color-foam)]/90 px-8 py-4 backdrop-blur-md lg:flex">
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-white hover:text-[var(--color-sea)]"
            aria-label="Notifications"
          >
            <IconBell className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-white hover:text-[var(--color-sea)]"
            aria-label="Recherche"
          >
            <IconSearch className="h-5 w-5" />
          </button>
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-sea)] text-sm font-semibold text-white shadow-md shadow-[var(--color-sea)]/30"
            title={user?.name}
            aria-label={user?.name}
          >
            {initials}
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:pb-10" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
