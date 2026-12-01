import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import SessionList from '../../components/calendar/SessionList';
import OnlineLinkPanel from '../../components/OnlineLinkPanel';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Select } from '../../components/ui/Field';
import type { DemoOccurrence } from '../../data/demo';

const FILTER_KEY = 'esta_public_filters';

type Offering = {
  id: string;
  code: string;
  name: string;
  semester: number;
  version: { id: string; number: number; effective_from: string | null };
  groups: { id: string; name: string; kind: string }[];
};

type TimetablePayload = {
  version: { id: string; number: number; effective_from: string | null };
  occurrences: ApiOccurrence[];
};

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

type RoomOption = { id: string; name: string };
type TeacherOption = { id: string; name: string };

function loadFilters() {
  try {
    const raw = localStorage.getItem(FILTER_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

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

export default function TimetablePage() {
  const saved = loadFilters();
  const [offeringId, setOfferingId] = useState(saved.offering ?? '');
  const [group, setGroup] = useState(saved.group ?? '');
  const [teacher, setTeacher] = useState(saved.teacher ?? '');
  const [room, setRoom] = useState(saved.room ?? '');
  const [view, setView] = useState<'week' | 'list'>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState(() => mondayOf());

  const from = formatDate(weekStart);
  const to = formatDate(addDays(weekStart, 6));

  const offerings = useQuery({
    queryKey: ['public-offerings'],
    queryFn: async () => (await api.get<{ data: Offering[] }>('/api/public/offerings')).data.data,
  });

  const activeOfferingId = offeringId || offerings.data?.[0]?.id || '';
  const selectedOffering = offerings.data?.find((item) => item.id === activeOfferingId) ?? offerings.data?.[0];

  const timetable = useQuery({
    queryKey: ['public-timetable', activeOfferingId, group, teacher, room, from, to],
    enabled: Boolean(activeOfferingId),
    queryFn: async () => {
      const params = new URLSearchParams({
        offering: activeOfferingId,
        from,
        to,
      });
      if (group) params.set('group', group);
      if (teacher) params.set('teacher', teacher);
      if (room) params.set('room', room);
      return (await api.get<TimetablePayload>(`/api/public/timetable?${params.toString()}`)).data;
    },
  });

  const occurrences = useMemo(
    () => (timetable.data?.occurrences ?? []).map(toDemoOccurrence),
    [timetable.data?.occurrences],
  );

  const teacherOptions = useMemo(() => {
    const map = new Map<string, TeacherOption>();
    for (const item of timetable.data?.occurrences ?? []) {
      for (const teacherItem of item.teachers) map.set(teacherItem.id, teacherItem);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [timetable.data?.occurrences]);

  const roomOptions = useMemo(() => {
    const map = new Map<string, RoomOption>();
    for (const item of timetable.data?.occurrences ?? []) {
      if (item.room) map.set(item.room.id, item.room);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [timetable.data?.occurrences]);

  function persist(next: Record<string, string>) {
    localStorage.setItem(FILTER_KEY, JSON.stringify(next));
  }

  const selected = occurrences.find((item) => item.id === selectedId);
  const published = timetable.data?.version ?? selectedOffering?.version;
  const pdfVersionId = timetable.data?.version?.id ?? selectedOffering?.version?.id;
  const canDownloadPdf = Boolean(activeOfferingId && pdfVersionId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <section className="mb-8 grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-sea)]">Consultation publique</p>
          <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-5xl">Emplois du temps</h1>
          <p className="mt-3 max-w-xl text-base text-slate-600">
            Parcourez les versions publiées de l’EST Agadir. Aucun compte n’est requis pour consulter le planning.
          </p>
        </div>
        <div className="surface-elevated rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">
                {selectedOffering?.code ?? '—'} · S{selectedOffering?.semester ?? '—'}
              </p>
              <p className="text-xs text-slate-500">
                Version {published?.number ?? '—'} · effet {published?.effective_from ?? '—'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canDownloadPdf && (
                <a
                  href={`/api/public/pdf/${activeOfferingId}/${pdfVersionId}`}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:border-[var(--color-sea)]/40"
                >
                  Télécharger PDF
                </a>
              )}
              <Button type="button" variant="secondary" onClick={() => setWeekStart((current) => addDays(current, -7))}>
                Semaine précédente
              </Button>
              <Button type="button" variant="secondary" onClick={() => setWeekStart((current) => addDays(current, 7))}>
                Semaine suivante
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="surface mb-6 rounded-2xl p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Parcours">
            <Select
              value={activeOfferingId}
              onChange={(e) => {
                setOfferingId(e.target.value);
                setGroup('');
                setTeacher('');
                setRoom('');
                persist({ offering: e.target.value, group: '', teacher: '', room: '' });
              }}
            >
              {(offerings.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} — {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Groupe">
            <Select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                persist({ offering: activeOfferingId, group: e.target.value, teacher, room });
              }}
            >
              <option value="">Tous les groupes</option>
              {(selectedOffering?.groups ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Enseignant">
            <Select
              value={teacher}
              onChange={(e) => {
                setTeacher(e.target.value);
                persist({ offering: activeOfferingId, group, teacher: e.target.value, room });
              }}
            >
              <option value="">Tous</option>
              {teacherOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Salle">
            <Select
              value={room}
              onChange={(e) => {
                setRoom(e.target.value);
                persist({ offering: activeOfferingId, group, teacher, room: e.target.value });
              }}
            >
              <option value="">Toutes</option>
              {roomOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant={view === 'week' ? 'primary' : 'secondary'} onClick={() => setView('week')} className="!py-2">
            Vue semaine
          </Button>
          <Button type="button" variant={view === 'list' ? 'primary' : 'secondary'} onClick={() => setView('list')} className="!py-2">
            Vue liste
          </Button>
          <Badge tone="sea">
            {from} → {to} · {occurrences.length} séance(s)
          </Badge>
        </div>
        {offerings.isError && (
          <p className="mt-3 text-sm text-red-800" role="alert">
            Impossible de charger les parcours publiés.
          </p>
        )}
        {timetable.isError && (
          <p className="mt-3 text-sm text-red-800" role="alert">
            Impossible de charger l’emploi du temps publié.
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        {view === 'week' ? (
          <div className="min-w-0 overflow-x-auto">
            <div className="min-w-[720px]">
              <WeekCalendar occurrences={occurrences} onSelect={(item) => setSelectedId(item.id)} />
            </div>
          </div>
        ) : (
          <SessionList occurrences={occurrences} onSelect={(item) => setSelectedId(item.id)} />
        )}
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
                  <dt className="text-slate-500">Horaire</dt>
                  <dd>
                    {selected.date} · {selected.start}–{selected.end}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Enseignants</dt>
                  <dd>{selected.teachers.join(', ')}</dd>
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
                <OnlineLinkPanel onlineUrl={selected.onlineUrl} teacher={selected.teachers.join(', ')} program={selected.program} />
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Cliquez une séance pour afficher le détail.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
