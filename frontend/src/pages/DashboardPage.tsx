import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { formatRole, hasRole } from '../lib/roles';
import Badge from '../components/ui/Badge';

type Card = { to: string; title: string; description: string; meta?: string };

type ApiVersion = {
  id: string;
  program: string;
  number: number;
  status: 'draft' | 'submitted' | 'published' | 'archived';
  effective_from: string | null;
  reason: string | null;
};

type ApiAnnouncement = {
  id: string;
  body: string;
  status: 'proposed' | 'validated' | 'rejected';
  author?: { id: string; name: string };
};

function mondayOf(date = new Date()) {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator');
  const isTeacher = hasRole(user, 'teacher');
  const teacherOnly = isTeacher && !isAdmin && !isCoordinator;
  const coordinatorOnly = isCoordinator && !isAdmin;
  const adminOnly = isAdmin;
  const staffRoles = isAdmin || isCoordinator;

  const versions = useQuery({
    queryKey: ['dashboard-versions'],
    enabled: staffRoles,
    queryFn: async () => (await api.get<{ data: ApiVersion[] }>('/api/versions')).data.data,
  });

  const pendingAnnouncements = useQuery({
    queryKey: ['dashboard-announcements-proposed'],
    enabled: staffRoles,
    queryFn: async () =>
      (await api.get<{ data: ApiAnnouncement[] }>('/api/announcements?status=proposed')).data.data,
  });

  const weekFrom = formatDate(mondayOf());
  const weekTo = formatDate(addDays(mondayOf(), 6));

  const teacherPlanning = useQuery({
    queryKey: ['dashboard-teacher-planning', weekFrom, weekTo],
    enabled: isTeacher,
    queryFn: async () =>
      (
        await api.get<{ occurrences: unknown[] }>(
          `/api/teacher/planning?from=${weekFrom}&to=${weekTo}`,
        )
      ).data,
  });

  const myAnnouncements = useQuery({
    queryKey: ['dashboard-my-announcements'],
    enabled: teacherOnly,
    queryFn: async () => (await api.get<{ data: ApiAnnouncement[] }>('/api/announcements')).data.data,
  });

  const versionRows = versions.data ?? [];
  const submitted = versionRows.filter((v) => v.status === 'submitted').length;
  const drafts = versionRows.filter((v) => v.status === 'draft').length;
  const published = versionRows
    .filter((v) => v.status === 'published')
    .slice()
    .sort((a, b) => (b.effective_from ?? '').localeCompare(a.effective_from ?? ''))
    .slice(0, 5);
  const pendingAvis = pendingAnnouncements.data?.length ?? 0;
  const mySessionsCount = teacherPlanning.data?.occurrences?.length ?? 0;
  const myAvis = myAnnouncements.data ?? [];
  const myPending = myAvis.filter((a) => a.status === 'proposed').length;

  const coordDept =
    user?.roles.find((r) => r.role === 'coordinator')?.department_name ?? '';

  const cards: Card[] = [];

  if (isAdmin) {
    cards.push(
      {
        to: '/admin/comptes',
        title: 'Comptes personnel',
        description: 'Créer, modifier, désactiver ou réactiver (jamais supprimer).',
      },
      {
        to: '/admin/referentiels',
        title: 'Référentiels',
        description: 'Départements, programmes, années, parcours, groupes, modules, salles.',
      },
      {
        to: '/admin/solver',
        title: 'Solver algorithm',
        description: 'Générer des brouillons d’emploi du temps à partir d’une filière et de ses modules.',
      },
      {
        to: '/app/versions',
        title: 'Versions à publier',
        description: 'Publier (motif + date d’effet) ou refuser.',
        meta: versions.isPending ? '…' : `${submitted} en attente`,
      },
      {
        to: '/app/avis/validation',
        title: 'File des avis',
        description: 'Valider tout avis, y compris inter-départements.',
        meta: pendingAnnouncements.isPending ? '…' : `${pendingAvis} proposés`,
      },
      {
        to: '/app/seances/nouvelle',
        title: 'Séances',
        description: 'Toutes séances + partagées inter-départements.',
      },
      {
        to: '/app/periodes',
        title: 'Périodes',
        description: 'DS, rattrapages (école) et toutes soutenances.',
      },
    );
  }

  if (isCoordinator) {
    cards.push(
      {
        to: '/coordinateur/referentiels',
        title: 'Référentiels',
        description: 'Structure du département en lecture seule.',
      },
      {
        to: '/app/seances/nouvelle',
        title: 'Saisie de séance',
        description: 'Formulaire complet — enregistrement bloqué si conflit.',
      },
      {
        to: '/app/versions',
        title: 'Brouillons',
        description: 'Créer et soumettre une version (sans publier).',
        meta: versions.isPending ? '…' : `${drafts} brouillon(s)`,
      },
      {
        to: '/app/avis/validation',
        title: 'Avis à valider',
        description: 'Valider ou refuser (sauf inter-départements).',
        meta: pendingAnnouncements.isPending ? '…' : `${pendingAvis} en file`,
      },
      {
        to: '/app/periodes',
        title: 'Soutenances',
        description: 'Réserver la période du département.',
      },
      {
        to: '/app/indisponibilites-departement',
        title: 'Indisponibilités',
        description: 'Consultation des enseignants du département.',
      },
    );
  }

  if (isTeacher) {
    cards.push(
      {
        to: '/app/mon-planning',
        title: 'Mon planning',
        description: 'Séances publiées, tous parcours confondus.',
        meta: teacherPlanning.isPending ? '…' : `${mySessionsCount} cette semaine`,
      },
      {
        to: '/app/indisponibilites',
        title: 'Indisponibilités',
        description: 'Plages hebdomadaires ou datées — vos données uniquement.',
      },
      {
        to: '/app/avis/proposer',
        title: 'Proposer un avis',
        description: 'En ligne, annulation, report, rattrapage, salle.',
        meta: myPending ? `${myPending} en attente` : undefined,
      },
    );
  }

  if (!cards.length) {
    cards.push({
      to: '/calendrier',
      title: 'Calendrier public',
      description: 'Aucun droit métier n’est attribué à ce compte.',
    });
  }

  const unique = cards.filter((card, index) => cards.findIndex((c) => c.to === card.to) === index);
  const loadError =
    (staffRoles && (versions.isError || pendingAnnouncements.isError)) ||
    (teacherOnly && (teacherPlanning.isError || myAnnouncements.isError));

  const spaceLabel = adminOnly
    ? 'Administration'
    : coordinatorOnly
      ? `Espace coordinateur — ${coordDept}`
      : teacherOnly
        ? 'Espace enseignant'
        : 'Espace personnel';

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-[2rem]">
            Tableau de bord
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {spaceLabel} · Bienvenue, {user?.name}.{' '}
            {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit.'}
          </p>
        </div>
      </div>

      {loadError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Certaines données du tableau de bord n’ont pas pu être chargées. Vérifiez la connexion API.
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {unique.map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="data-row group block p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-sea)]">
                {card.title}
              </h2>
              {card.meta && (
                <span className="rounded-lg bg-[var(--color-sea-light)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-sea-deep)]">
                  {card.meta}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-slate-400">{card.description}</p>
          </Link>
        ))}
      </div>

      {coordinatorOnly ? (
        <section className="surface mt-8 rounded-2xl p-5">
          <h2 className="font-semibold">Dernières publications du département</h2>
          <ul className="mt-3 divide-y divide-[var(--color-line)]">
            {versions.isPending && <li className="py-3 text-sm text-slate-400">Chargement…</li>}
            {!versions.isPending && published.length === 0 && (
              <li className="py-3 text-sm text-slate-400">Aucune version publiée.</li>
            )}
            {published.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium">
                  {v.program} · v{v.number}
                </span>
                <span className="text-slate-400">
                  effet {v.effective_from ?? '—'} — {v.reason ?? '—'}
                </span>
              </li>
            ))}
          </ul>
          {drafts > 0 && (
            <p className="mt-3 text-sm">
              <Badge tone="warn">{drafts} brouillon(s)</Badge>{' '}
              <Link to="/app/versions" className="font-medium text-[var(--color-sea)] hover:underline">
                à compléter
              </Link>
            </p>
          )}
        </section>
      ) : teacherOnly ? (
        <section className="surface mt-8 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Mes avis récents</h2>
            <Link to="/app/avis/proposer" className="text-sm font-medium text-[var(--color-sea)] hover:underline">
              Proposer un avis
            </Link>
          </div>
          {myAnnouncements.isPending ? (
            <p className="mt-3 text-sm text-slate-400">Chargement…</p>
          ) : myAvis.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">Aucun avis pour le moment.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {myAvis.slice(0, 5).map((avis) => (
                <li key={avis.id} className="data-row flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span className="max-w-xl truncate">{avis.body}</span>
                  <Badge
                    tone={
                      avis.status === 'validated' ? 'success' : avis.status === 'rejected' ? 'danger' : 'warn'
                    }
                  >
                    {avis.status === 'validated' ? 'Validé' : avis.status === 'rejected' ? 'Refusé' : 'Proposé'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="surface mt-8 rounded-2xl p-5">
          <h2 className="font-semibold">Dernières publications</h2>
          <ul className="mt-3 divide-y divide-[var(--color-line)]">
            {versions.isPending && <li className="py-3 text-sm text-slate-400">Chargement…</li>}
            {!versions.isPending && published.length === 0 && (
              <li className="py-3 text-sm text-slate-400">Aucune version publiée.</li>
            )}
            {published.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium">
                  {v.program} · v{v.number}
                </span>
                <span className="text-slate-400">
                  effet {v.effective_from ?? '—'} — {v.reason ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
