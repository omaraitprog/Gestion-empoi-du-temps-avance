import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import SessionList from '../../components/calendar/SessionList';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import type { DemoOccurrence } from '../../data/demo';

type ApiOccurrence = {
  id: string;
  date: string;
  start: string;
  end: string;
  module: string;
  type: string;
  teachers: { id: string; name: string }[];
  groups: { id: string; name: string }[];
  room: { id: string; name: string } | null;
  online: boolean;
  program: string;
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

function toDemoOccurrence(item: ApiOccurrence): DemoOccurrence {
  return {
    id: `${item.id}-${item.date}`,
    date: item.date,
    start: item.start,
    end: item.end,
    module: item.module,
    type: item.type,
    teachers: item.teachers.map((teacher) => teacher.name),
    groups: item.groups.map((group) => group.name),
    room: item.room?.name ?? null,
    online: item.online,
    program: item.program,
  };
}

export default function TeacherPlanningPage() {
  const { user } = useAuth();
  const [view, setView] = useState<'week' | 'list'>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState(() => mondayOf());

  const from = formatDate(weekStart);
  const to = formatDate(addDays(weekStart, 6));

  const planning = useQuery({
    queryKey: ['teacher-planning', from, to],
    queryFn: async () =>
      (
        await api.get<{ occurrences: ApiOccurrence[] }>(`/api/teacher/planning?from=${from}&to=${to}`)
      ).data,
  });

  const mine = useMemo(
    () => (planning.data?.occurrences ?? []).map(toDemoOccurrence),
    [planning.data?.occurrences],
  );
  const selected = mine.find((item) => item.id === selectedId);
  const programs = [...new Set(mine.map((item) => item.program))];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--color-sea)]">Enseignant</p>
          <h1 className="font-display mt-1 text-3xl font-semibold">Mon planning</h1>
          <p className="mt-2 text-sm text-slate-500">
            Séances publiées de <strong>{user?.name}</strong>, tous parcours confondus.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setWeekStart((current) => addDays(current, -7))}>
            Semaine précédente
          </Button>
          <Button type="button" variant="secondary" onClick={() => setWeekStart((current) => addDays(current, 7))}>
            Semaine suivante
          </Button>
          <Link to="/app/avis/proposer">
            <Button type="button" variant="secondary">
              Proposer un avis
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button type="button" variant={view === 'week' ? 'primary' : 'secondary'} className="!py-2" onClick={() => setView('week')}>
          Vue semaine
        </Button>
        <Button type="button" variant={view === 'list' ? 'primary' : 'secondary'} className="!py-2" onClick={() => setView('list')}>
          Vue liste
        </Button>
        <Badge tone="sea">
          {from} → {to} · {mine.length} séance(s)
        </Badge>
        {programs.map((code) => (
          <Badge key={code} tone="neutral">
            {code}
          </Badge>
        ))}
      </div>

      {planning.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger votre planning. Vérifiez que votre compte a le rôle enseignant.
        </p>
      )}

      {planning.isLoading ? (
        <p className="mt-8 text-sm text-slate-500">Chargement…</p>
      ) : mine.length === 0 ? (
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
                  <WeekCalendar
                    occurrences={mine}
                    weekStart={weekStart}
                    selectedId={selectedId}
                    onSelect={(item) => setSelectedId(item.id)}
                  />
                </div>
              </div>
            ) : (
              <SessionList
                occurrences={mine}
                selectedId={selectedId}
                onSelect={(item) => setSelectedId(item.id)}
              />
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
