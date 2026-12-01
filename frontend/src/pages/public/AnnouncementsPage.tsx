import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import OnlineLinkPanel from '../../components/OnlineLinkPanel';
import Badge from '../../components/ui/Badge';
import { announcementTypeLabels } from '../../data/demo';

type PublicAnnouncement = {
  id: string;
  type: keyof typeof announcementTypeLabels;
  body: string;
  occurrence_date: string;
  teacher: string;
  program: string;
};

export default function AnnouncementsPage() {
  const query = useQuery({
    queryKey: ['public-announcements'],
    queryFn: async () => (await api.get<{ data: PublicAnnouncement[] }>('/api/public/announcements')).data.data,
  });

  const published = query.data ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-sea)]">Avis</p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-[var(--color-ink)]">Annonces publiées</h1>
      <p className="mt-3 text-slate-600">
        Le texte est public. Le lien d’une séance en ligne n’est visible qu’après connexion étudiante
        (enseignant et filière affichés, jamais le groupe).
      </p>

      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les avis publiés.
        </p>
      )}

      <ul className="mt-8 space-y-4">
        {published.length === 0 && !query.isLoading && (
          <li className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-slate-500">
            Aucun avis validé pour le moment.
          </li>
        )}
        {published.map((item) => (
          <li key={item.id} className="surface-elevated rounded-2xl p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="sea">{announcementTypeLabels[item.type]}</Badge>
              <span className="text-xs text-slate-500">{item.occurrence_date}</span>
            </div>
            <p className="mt-3 text-[var(--color-ink)]">{item.body}</p>
            <p className="mt-2 text-sm text-slate-500">
              {item.teacher} · {item.program}
            </p>

            {item.type === 'online' && (
              <div className="mt-4">
                <OnlineLinkPanel announcementId={item.id} teacher={item.teacher} program={item.program} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
