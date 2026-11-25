import { useAuth } from '../auth/AuthContext';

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
            <dt className="font-medium text-slate-800">Rôle</dt>
            <dd>{user?.role ?? '—'}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
