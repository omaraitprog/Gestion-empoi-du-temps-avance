import OnlineLinkPanel from '../../components/OnlineLinkPanel';
import Badge from '../../components/ui/Badge';
import { announcementTypeLabels, demoAnnouncements } from '../../data/demo';

export default function AnnouncementsPage() {
  const published = demoAnnouncements.filter((item) => item.status === 'validated');

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-sea)]">Avis</p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-[var(--color-ink)]">Annonces publiées</h1>
      <p className="mt-3 text-slate-600">
        Le texte est public. Le lien d’une séance en ligne n’est visible qu’après connexion étudiante
        (enseignant et filière affichés, jamais le groupe).
      </p>

      <ul className="mt-8 space-y-4">
        {published.map((item) => (
          <li key={item.id} className="surface-elevated rounded-2xl p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="sea">{announcementTypeLabels[item.type]}</Badge>
              <span className="text-xs text-slate-500">{item.occurrenceDate}</span>
            </div>
            <p className="mt-3 text-[var(--color-ink)]">{item.body}</p>
            {/* US-27 : enseignant + filière uniquement */}
            <p className="mt-2 text-sm text-slate-500">
              {item.teacher} · {item.program}
            </p>

            {item.type === 'online' && (
              <div className="mt-4">
                <OnlineLinkPanel
                  onlineUrl={item.onlineUrl}
                  teacher={item.teacher}
                  program={item.program}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
