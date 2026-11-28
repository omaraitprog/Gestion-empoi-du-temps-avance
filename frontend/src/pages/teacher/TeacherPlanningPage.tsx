import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import SessionList from '../../components/calendar/SessionList';
import OnlineLinkPanel from '../../components/OnlineLinkPanel';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { myPublishedSessions } from '../../lib/teacherScope';

export default function TeacherPlanningPage() {
  const { user } = useAuth();
  const [view, setView] = useState<'week' | 'list'>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const mine = useMemo(() => myPublishedSessions(user), [user]);
  const selected = mine.find((item) => item.id === selectedId);
  const programs = [...new Set(mine.map((item) => item.program))];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--color-sea)]">Enseignant</p>
          <h1 className="font-display mt-1 text-3xl font-semibold">Mon planning</h1>
          <p className="mt-2 text-sm text-slate-500">
            Séances publiées de <strong>{user?.name}</strong>, tous parcours confondus. Même calendrier que la vue publique.
          </p>
        </div>
        <Link to="/app/avis/proposer">
          <Button type="button" variant="secondary">Proposer un avis</Button>
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button type="button" variant={view === 'week' ? 'primary' : 'secondary'} className="!py-2" onClick={() => setView('week')}>
          Vue semaine
        </Button>
        <Button type="button" variant={view === 'list' ? 'primary' : 'secondary'} className="!py-2" onClick={() => setView('list')}>
          Vue liste
        </Button>
        <Badge tone="sea">{mine.length} séance(s)</Badge>
        {programs.map((code) => (
          <Badge key={code} tone="neutral">{code}</Badge>
        ))}
      </div>

      {mine.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Aucune séance publiée pour vous"
            description="Dès qu’une version contenant vos enseignements sera publiée, elle apparaîtra ici."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="min-w-0">
            {view === 'week' ? (
              <div className="overflow-x-auto">
                <div className="min-w-[720px]">
                  <WeekCalendar occurrences={mine} onSelect={(item) => setSelectedId(item.id)} />
                </div>
              </div>
            ) : (
              <SessionList occurrences={mine} onSelect={(item) => setSelectedId(item.id)} />
            )}
          </div>
          <aside className="surface rounded-2xl p-4">
            <h2 className="text-sm font-semibold">Détail</h2>
            {selected ? (
              <div className="mt-3 space-y-3">
                <dl className="space-y-2 text-sm">
                  <div>
                    <dt className="text-slate-500">Module</dt>
                    <dd className="font-medium">{selected.module}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Parcours</dt>
                    <dd>{selected.program}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Horaire</dt>
                    <dd>
                      {selected.date} · {selected.start}–{selected.end}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Groupes</dt>
                    <dd>{selected.groups.join(', ')}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lieu</dt>
                    <dd>{selected.online ? 'En ligne' : selected.room}</dd>
                  </div>
                </dl>
                {selected.online && (
                  <OnlineLinkPanel
                    onlineUrl={selected.onlineUrl}
                    teacher={selected.teachers.join(', ')}
                    program={selected.program}
                  />
                )}
                <Link
                  to="/app/avis/proposer"
                  className="inline-flex text-sm font-medium text-[var(--color-sea-deep)] hover:underline"
                >
                  Proposer un avis sur cette séance
                </Link>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Sélectionnez une de vos séances.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
