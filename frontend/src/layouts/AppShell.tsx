import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { formatRole, hasRole } from '../lib/roles';
import { MenuIcon } from '../components/ui/MenuIcon';

type NavItem = { to: string; label: string; end?: boolean };

export default function AppShell() {
  const { user, logout } = useAuth();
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

  const navLinks = (
    <>
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          onClick={closeMenu}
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
        onClick={closeMenu}
        className="mt-4 block rounded-xl px-3 py-2.5 text-sm text-teal-200/90 hover:bg-white/8"
      >
        Voir le calendrier public
      </NavLink>
    </>
  );

  return (
    <div className="min-h-screen bg-[var(--color-foam)]">
      {/* Barre mobile : logo + bouton menu uniquement */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-white/10 bg-[var(--color-ink)] px-4 py-3 text-white lg:hidden">
        <div>
          <p className="font-display text-base font-semibold">EST Agadir</p>
          <p className="text-[11px] text-white/55">{roleLabel}</p>
        </div>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-white/20 p-2.5 text-white"
          aria-expanded={menuOpen}
          aria-controls="staff-mobile-menu"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <MenuIcon open={menuOpen} />
        </button>
      </div>

      {/* Tiroir mobile */}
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
          className={`absolute left-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col bg-[var(--color-ink)] text-white shadow-xl transition-transform duration-200 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between px-5 py-5">
            <div>
              <p className="font-display text-lg font-semibold">EST Agadir</p>
              <p className="mt-1 text-xs text-white/55">{roleLabel}</p>
            </div>
            <button
              type="button"
              className="rounded-xl border border-white/20 p-2.5"
              aria-label="Fermer le menu"
              onClick={closeMenu}
            >
              <MenuIcon open />
            </button>
          </div>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">{navLinks}</nav>
          <div className="border-t border-white/10 px-5 py-4">
            <p className="text-sm font-medium text-white">{user?.name}</p>
            <p className="mt-0.5 text-xs text-white/55">
              {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit attribué'}
            </p>
            <button
              type="button"
              onClick={() => {
                closeMenu();
                void logout();
              }}
              className="mt-3 w-full rounded-xl border border-white/20 px-3 py-2 text-sm text-white/90 hover:bg-white/10"
            >
              Déconnexion
            </button>
          </div>
        </aside>
      </div>

      {/* Sidebar desktop fixe */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col bg-[var(--color-ink)] text-white lg:flex">
        <div className="px-5 py-6">
          <p className="font-display text-lg font-semibold">EST Agadir</p>
          <p className="mt-1 text-xs text-white/55">{roleLabel}</p>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">{navLinks}</nav>
        <div className="border-t border-white/10 px-5 py-4">
          <p className="text-sm font-medium text-white">{user?.name}</p>
          <p className="mt-0.5 text-xs text-white/55">
            {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit attribué'}
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-3 w-full rounded-xl border border-white/20 px-3 py-2 text-sm text-white/90 hover:bg-white/10"
          >
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="pt-[4.25rem] lg:pl-[260px] lg:pt-0">
        <header className="sticky top-0 z-30 hidden items-center justify-between gap-3 border-b border-[var(--color-line)] bg-[var(--color-foam)]/95 px-6 py-3 backdrop-blur-md lg:flex">
          <div>
            <p className="text-sm font-medium text-[var(--color-ink)]">{user?.name}</p>
            <p className="text-xs text-slate-500">
              {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit attribué'}
            </p>
          </div>
          <p className="text-xs text-slate-400">{roleLabel}</p>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
