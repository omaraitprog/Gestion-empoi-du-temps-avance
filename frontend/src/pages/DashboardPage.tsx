import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { formatRole, hasRole } from '../lib/roles';
import { myAnnouncements, myPublishedSessions } from '../lib/teacherScope';
import {
  coordinatorDepartment,
  departmentAnnouncements,
  departmentVersions,
} from '../lib/coordinatorScope';
import { demoAnnouncements, demoVersions } from '../data/demo';
import Badge from '../components/ui/Badge';

type Card = { to: string; title: string; description: string; meta?: string };

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator');
  const isTeacher = hasRole(user, 'teacher');
  const teacherOnly = isTeacher && !isAdmin && !isCoordinator;
  const coordinatorOnly = isCoordinator && !isAdmin;
  const adminOnly = isAdmin;

  const coordVersions = departmentVersions(user);
  const coordDrafts = coordVersions.filter((v) => v.status === 'draft').length;
  const coordPublished = coordVersions.filter((v) => v.status === 'published');
  const coordPendingAvis = departmentAnnouncements(user).filter((a) => a.status === 'proposed').length;

  const submitted = demoVersions.filter((v) => v.status === 'submitted').length;
  const pendingAvis = demoAnnouncements.filter((a) => a.status === 'proposed').length;
  const mySessions = myPublishedSessions(user);
  const myAvis = myAnnouncements(user);
  const myPending = myAvis.filter((a) => a.status === 'proposed').length;

  const cards: Card[] = [];

  if (isAdmin) {
    cards.push(
      { to: '/admin/comptes', title: 'Comptes personnel', description: 'Créer, modifier, désactiver ou réactiver (jamais supprimer).' },
      { to: '/admin/referentiels', title: 'Référentiels', description: 'Départements, programmes, années, parcours, groupes, modules, salles, grilles.' },
      { to: '/app/versions', title: 'Versions à publier', description: 'Publier (motif + date d’effet) ou refuser.', meta: `${submitted} en attente` },
      { to: '/app/avis/validation', title: 'File des avis', description: 'Valider tout avis, y compris inter-départements.', meta: `${pendingAvis} proposés` },
      { to: '/app/seances/nouvelle', title: 'Séances', description: 'Toutes séances + partagées inter-départements.' },
      { to: '/app/periodes', title: 'Périodes', description: 'DS, rattrapages (école) et toutes soutenances.' },
    );
  }

  if (isCoordinator) {
    cards.push(
      { to: '/coordinateur/referentiels', title: 'Référentiels', description: 'Structure du département en lecture seule.' },
      { to: '/app/seances/nouvelle', title: 'Saisie de séance', description: 'Formulaire complet — enregistrement bloqué si conflit.' },
      { to: '/app/versions', title: 'Brouillons', description: 'Créer et soumettre une version (sans publier).', meta: `${coordDrafts} brouillon(s)` },
      { to: '/app/avis/validation', title: 'Avis à valider', description: 'Valider ou refuser (sauf inter-départements).', meta: `${coordPendingAvis} en file` },
      { to: '/app/periodes', title: 'Soutenances', description: 'Réserver la période du département.' },
      { to: '/app/indisponibilites-departement', title: 'Indisponibilités', description: 'Consultation des enseignants du département.' },
    );
  }

  if (isTeacher) {
    cards.push(
      { to: '/app/mon-planning', title: 'Mon planning', description: 'Séances publiées, tous parcours confondus.', meta: `${mySessions.length} séances` },
      { to: '/app/indisponibilites', title: 'Indisponibilités', description: 'Plages hebdomadaires ou datées — vos données uniquement.' },
      { to: '/app/avis/proposer', title: 'Proposer un avis', description: 'En ligne, annulation, report, rattrapage, salle.', meta: myPending ? `${myPending} en attente` : undefined },
    );
  }

  if (!cards.length) {
    cards.push({ to: '/calendrier', title: 'Calendrier public', description: 'Aucun droit métier n’est attribué à ce compte.' });
  }

  const unique = cards.filter((card, index) => cards.findIndex((c) => c.to === card.to) === index);

  return (
    <div>
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {adminOnly
          ? 'Administration'
          : coordinatorOnly
            ? `Espace coordinateur — ${coordinatorDepartment(user) ?? ''}`
            : teacherOnly
              ? 'Espace enseignant'
              : 'Espace personnel'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold text-[var(--color-ink)]">Tableau de bord</h1>
      <p className="mt-2 text-sm text-slate-500">
        Bienvenue, {user?.name}. {user?.roles.length ? user.roles.map(formatRole).join(' · ') : 'Aucun droit.'}
        {user?.demo ? ' · session démonstration' : ''}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {unique.map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="surface-elevated group rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-[var(--color-sea)]/35"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-sea-deep)]">{card.title}</h2>
              {card.meta && (
                <span className="rounded-md bg-[var(--color-sea-light)] px-2 py-0.5 text-xs font-medium text-[var(--color-sea-deep)]">
                  {card.meta}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-slate-500">{card.description}</p>
          </Link>
        ))}
      </div>

      {coordinatorOnly ? (
        <section className="surface mt-8 rounded-2xl p-5">
          <h2 className="font-semibold">Dernières publications du département</h2>
          <ul className="mt-3 divide-y divide-[var(--color-line)]">
            {coordPublished.length === 0 && (
              <li className="py-3 text-sm text-slate-500">Aucune version publiée.</li>
            )}
            {coordPublished.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium">
                  {v.program} · v{v.number}
                </span>
                <span className="text-slate-500">
                  effet {v.effectiveFrom} — {v.reason}
                </span>
              </li>
            ))}
          </ul>
          {coordDrafts > 0 && (
            <p className="mt-3 text-sm">
              <Badge tone="warn">{coordDrafts} brouillon(s)</Badge>{' '}
              <Link to="/app/versions" className="font-medium text-[var(--color-sea-deep)] hover:underline">
                à compléter
              </Link>
            </p>
          )}
        </section>
      ) : teacherOnly ? (
        <section className="surface mt-8 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Mes avis récents</h2>
            <Link to="/app/avis/proposer" className="text-sm font-medium text-[var(--color-sea-deep)] hover:underline">
              Proposer un avis
            </Link>
          </div>
          {myAvis.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Aucun avis pour le moment.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--color-line)]">
              {myAvis.slice(0, 5).map((avis) => (
                <li key={avis.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span className="max-w-xl truncate">{avis.body}</span>
                  <Badge tone={avis.status === 'validated' ? 'success' : avis.status === 'rejected' ? 'danger' : 'warn'}>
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
            {demoVersions.filter((v) => v.status === 'published').map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium">
                  {v.program} · v{v.number}
                </span>
                <span className="text-slate-500">
                  effet {v.effectiveFrom} — {v.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
