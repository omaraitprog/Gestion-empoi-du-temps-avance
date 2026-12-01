import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { hasRole } from '../lib/roles';

type Props = {
  announcementId?: string | null;
  onlineUrl?: string | null;
  teacher: string;
  program: string;
};

export function canViewOnlineLink(user: ReturnType<typeof useAuth>['user']): boolean {
  return Boolean(user && hasRole(user, 'student'));
}

/**
 * Lien de séance en ligne : visible seulement pour un étudiant connecté (US-27).
 * Affiche enseignant + filière, jamais le groupe.
 */
export default function OnlineLinkPanel({ announcementId, onlineUrl, teacher, program }: Props) {
  const { user } = useAuth();
  const location = useLocation();
  const allowed = canViewOnlineLink(user);
  const next = encodeURIComponent(`${location.pathname}${location.search}`);

  const linkQuery = useQuery({
    queryKey: ['online-link', announcementId],
    enabled: Boolean(allowed && announcementId && !onlineUrl),
    queryFn: async () =>
      (await api.get<{ online_url: string }>(`/api/student/announcements/${announcementId}/online-link`)).data,
    retry: false,
  });

  const resolvedUrl = onlineUrl || linkQuery.data?.online_url || null;

  return (
    <div className="rounded-xl bg-[var(--color-sand)] px-4 py-3 text-sm">
      <p className="text-xs uppercase tracking-wide text-slate-500">Séance en ligne</p>
      <p className="mt-1 font-medium text-[var(--color-ink)]">
        {teacher} · {program}
      </p>

      {allowed && resolvedUrl ? (
        <a
          href={resolvedUrl}
          className="mt-3 inline-flex font-medium text-[var(--color-sea-deep)] underline-offset-2 hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          Ouvrir le lien de la séance
        </a>
      ) : allowed && linkQuery.isLoading ? (
        <p className="mt-3 text-slate-600">Chargement du lien…</p>
      ) : allowed && (linkQuery.isError || !resolvedUrl) ? (
        <p className="mt-3 text-slate-600">Aucun lien n’a été publié pour cette séance.</p>
      ) : (
        <p className="mt-3 text-slate-600">
          Lien réservé aux étudiants connectés.{' '}
          <Link
            to={`/connexion-etudiant?next=${next}`}
            className="font-medium text-[var(--color-sea-deep)] underline-offset-2 hover:underline"
          >
            Se connecter pour voir le lien
          </Link>
        </p>
      )}
    </div>
  );
}
