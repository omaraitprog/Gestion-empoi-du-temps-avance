import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import SessionList from '../../components/calendar/SessionList';
import { formatWeekLabel, sessionTone } from '../../components/calendar/sessionStyles';
import OnlineLinkPanel from '../../components/OnlineLinkPanel';
import Button from '../../components/ui/Button';
import FilterTabs from '../../components/ui/FilterTabs';
import { Field, Select } from '../../components/ui/Field';
import type { DemoOccurrence } from '../../data/demo';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import StudentOfferingBinder from '../../components/StudentOfferingBinder';

const FILTER_KEY = 'esta_public_filters';

type Offering = {
  id: string;
  code: string;
  name: string;
  semester: number;
  version: { id: string; number: number; effective_from: string | null };
  groups: { id: string; name: string; kind: string }[];
};

type Suspension = {
  id: string;
  type: string;
  label: string;
  start_date: string;
  end_date: string;
};

type TimetablePayload = {
  version: { id: string; number: number; effective_from: string | null };
  occurrences: ApiOccurrence[];
  suspensions?: Suspension[];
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
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

/** Date locale YYYY-MM-DD (évite le décalage UTC de toISOString). */
function formatDate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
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
  const { user } = useAuth();
  const isStudent = hasRole(user, 'student');
  const studentOfferingId = user?.student_offering?.id ?? '';
  const saved = loadFilters();
  const [offeringId, setOfferingId] = useState(saved.offering ?? '');
  const [group, setGroup] = useState(saved.group ?? '');
  const [teacher, setTeacher] = useState(saved.teacher ?? '');
  const [room, setRoom] = useState(saved.room ?? '');
  const [view, setView] = useState<'week' | 'list'>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState(() => mondayOf());
  const [filtersOpen, setFiltersOpen] = useState(false);

  const from = formatDate(weekStart);
  const to = formatDate(addDays(weekStart, 6));

  const offerings = useQuery({
    queryKey: ['public-offerings'],
    queryFn: async () => (await api.get<{ data: Offering[] }>('/api/public/offerings')).data.data,
  });

  // Après migrate:fresh les ULID changent — invalider le filtre localStorage obsolète.
  useEffect(() => {
    if (!offerings.data?.length) return;
    if (isStudent) {
      if (studentOfferingId) {
        setOfferingId(studentOfferingId);
        persist({ offering: studentOfferingId, group, teacher, room });
      }
      return;
    }
    const known = new Set(offerings.data.map((item) => item.id));
    if (offeringId && !known.has(offeringId)) {
      const fallback = offerings.data[0].id;
      setOfferingId(fallback);
      setGroup('');
      setTeacher('');
      setRoom('');
      persist({ offering: fallback, group: '', teacher: '', room: '' });
      return;
    }
    if (!offeringId) {
      const fallback = offerings.data[0].id;
      setOfferingId(fallback);
      persist({ offering: fallback, group, teacher, room });
    }
  }, [offerings.data, offeringId, group, teacher, room, isStudent, studentOfferingId]);

  const activeOfferingId = useMemo(() => {
    if (isStudent) return studentOfferingId;
    if (!offerings.data?.length) return '';
    if (offeringId && offerings.data.some((item) => item.id === offeringId)) return offeringId;
    return offerings.data[0].id;
  }, [offeringId, offerings.data, isStudent, studentOfferingId]);

  const selectedOffering = offerings.data?.find((item) => item.id === activeOfferingId) ?? offerings.data?.[0];

  const timetable = useQuery({
    queryKey: ['public-timetable', activeOfferingId, group, teacher, room, from, to],
    enabled: Boolean(activeOfferingId) && Boolean(offerings.data?.some((item) => item.id === activeOfferingId)),
    retry: 1,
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

  const suspensions = timetable.data?.suspensions ?? [];
  const coursesSuspended = suspensions.length > 0 && occurrences.length === 0;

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

  function clearSecondaryFilters() {
    setGroup('');
    setTeacher('');
    setRoom('');
    persist({ offering: activeOfferingId, group: '', teacher: '', room: '' });
  }

  const selected = occurrences.find((item) => item.id === selectedId);
  const published = timetable.data?.version ?? selectedOffering?.version;
  const pdfVersionId = timetable.data?.version?.id ?? selectedOffering?.version?.id;
  const canDownloadPdf = Boolean(activeOfferingId && pdfVersionId);
  const activeFilterCount = [group, teacher, room].filter(Boolean).length;
  const isCurrentWeek = formatDate(weekStart) === formatDate(mondayOf());

  if (isStudent && offerings.data && !studentOfferingId) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)]">Emplois du temps</h1>
        <StudentOfferingBinder offerings={offerings.data} />
      </div>
    );
  }

  if (isStudent && studentOfferingId && offerings.data && !offerings.data.some((item) => item.id === studentOfferingId)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)]">Emplois du temps</h1>
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Votre filière ({user?.student_offering?.code ?? 'parcours'}) n’a pas encore de version publiée.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* En-tête compact */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-[2rem]">
            Emplois du temps
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Consultation publique · versions publiées EST Agadir
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canDownloadPdf && (
            <a
              href={`/api/public/pdf/${activeOfferingId}/${pdfVersionId}`}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--color-line)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)] shadow-sm transition hover:border-[var(--color-sea)]/40 hover:text-[var(--color-sea)]"
            >
              PDF
            </a>
          )}
          {activeOfferingId && (
            <a
              href={`/api/public/ical?${new URLSearchParams({
                offering: activeOfferingId,
                from,
                to,
                ...(group ? { group } : {}),
                ...(teacher ? { teacher } : {}),
                ...(room ? { room } : {}),
              }).toString()}`}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--color-line)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)] shadow-sm transition hover:border-[var(--color-sea)]/40 hover:text-[var(--color-sea)]"
            >
              iCal
            </a>
          )}
          <Button type="button" variant="secondary" onClick={() => setFiltersOpen((value) => !value)}>
            Filtres{activeFilterCount ? ` (${activeFilterCount})` : ''}
          </Button>
        </div>
      </div>

      {/* Bandeau parcours + semaine */}
      <section className="mt-6 rounded-2xl bg-white p-4 shadow-[0_4px_20px_rgba(26,35,50,0.05)] sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_auto] lg:items-end">
          <Field label="Parcours publié">
            {isStudent ? (
              <p className="rounded-xl border border-[var(--color-line)] bg-[var(--color-foam)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]">
                {selectedOffering
                  ? `${selectedOffering.code} — ${selectedOffering.name} · S${selectedOffering.semester}`
                  : 'Filière enregistrée'}
              </p>
            ) : (
              <Select
                value={activeOfferingId}
                onChange={(e) => {
                  setOfferingId(e.target.value);
                  setGroup('');
                  setTeacher('');
                  setRoom('');
                  setSelectedId(null);
                  persist({ offering: e.target.value, group: '', teacher: '', room: '' });
                }}
              >
                {(offerings.data ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.name} · S{item.semester}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
            <div className="text-sm">
              <p className="font-semibold text-[var(--color-ink)]">{formatWeekLabel(weekStart)}</p>
              <p className="text-xs text-slate-400">
                Version {published?.number ?? '—'}
                {published?.effective_from ? ` · effet ${published.effective_from}` : ''}
                {' · '}
                {occurrences.length} séance{occurrences.length > 1 ? 's' : ''}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-foam)] p-1">
              <button
                type="button"
                aria-label="Semaine précédente"
                onClick={() => {
                  setWeekStart((current) => addDays(current, -7));
                  setSelectedId(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-[var(--color-sea)]"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekStart(mondayOf());
                  setSelectedId(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isCurrentWeek
                    ? 'bg-[var(--color-sea)] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-[var(--color-sea)]'
                }`}
              >
                Cette semaine
              </button>
              <button
                type="button"
                aria-label="Semaine suivante"
                onClick={() => {
                  setWeekStart((current) => addDays(current, 7));
                  setSelectedId(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-[var(--color-sea)]"
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {filtersOpen && (
          <div className="mt-4 border-t border-[var(--color-line)] pt-4">
            <div className="grid gap-3 sm:grid-cols-3">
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
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearSecondaryFilters}
                className="mt-3 text-sm font-medium text-[var(--color-sea)] hover:underline"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        )}

        {offerings.isError && (
          <p className="mt-3 text-sm text-red-800" role="alert">
            Impossible de charger les parcours publiés.
          </p>
        )}
        {timetable.isError && (
          <p className="mt-3 text-sm text-red-800" role="alert">
            Impossible de charger l’emploi du temps publié. Vérifiez que le backend tourne
            (`php artisan serve`) puis rechargez la page.
          </p>
        )}
        {suspensions.length > 0 && (
          <div className="mt-4 space-y-2" role="status">
            {suspensions.map((period) => (
              <div
                key={period.id}
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
              >
                <span className="font-semibold">
                  {period.type === 'ds'
                    ? 'Semaine de DS'
                    : period.type === 'retake'
                      ? 'Semaine de rattrapages'
                      : period.label}
                </span>
                {' — '}
                {period.label} ({period.start_date} → {period.end_date}). Les cours habituels sont
                suspendus sur cette période.
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Légende + onglets de vue */}
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <FilterTabs
          tabs={[
            { id: 'week', label: 'Semaine' },
            { id: 'list', label: 'Liste' },
          ]}
          value={view}
          onChange={(id) => setView(id)}
        />
        <div className="flex flex-wrap items-center gap-3 pb-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-sea)]" /> Cours
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> TD
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> TP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#93b4ff]" /> En ligne
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {timetable.isLoading ? (
            <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white px-4 py-16 text-center text-sm text-slate-400">
              Chargement de la semaine…
            </div>
          ) : coursesSuspended ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-14 text-center">
              <p className="text-base font-semibold text-amber-950">Aucun cours cette semaine</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-amber-900/80">
                La version publiée est bien active, mais les séances récurrentes sont masquées
                pendant les DS / rattrapages. Naviguez vers une autre semaine (par ex. mi-novembre)
                ou consultez le planning des DS.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const earliest = suspensions
                      .map((s) => new Date(`${s.start_date}T00:00:00`))
                      .sort((a, b) => a.getTime() - b.getTime())[0];
                    const target = earliest
                      ? mondayOf(addDays(earliest, -7))
                      : addDays(weekStart, -7);
                    setWeekStart(target);
                    setSelectedId(null);
                  }}
                  className="rounded-xl bg-[var(--color-sea)] px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-[var(--color-sea-deep)]"
                >
                  Voir une semaine de cours
                </button>
                <a
                  href="/planning-ds"
                  className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm font-medium text-amber-950 hover:bg-amber-50"
                >
                  Planning des DS
                </a>
              </div>
            </div>
          ) : view === 'week' ? (
            <div className="overflow-x-auto">
              <div className="min-w-[760px]">
                <WeekCalendar
                  occurrences={occurrences}
                  weekStart={weekStart}
                  selectedId={selectedId}
                  onSelect={(item) => setSelectedId(item.id)}
                />
              </div>
            </div>
          ) : (
            <SessionList
              occurrences={occurrences}
              selectedId={selectedId}
              onSelect={(item) => setSelectedId(item.id)}
            />
          )}
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-2xl bg-white p-5 shadow-[0_4px_20px_rgba(26,35,50,0.05)]">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Détail de la séance</h2>
            {selected ? (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-lg font-semibold text-[var(--color-ink)]">{selected.module}</p>
                  <span
                    className={`mt-2 inline-flex rounded-lg px-2.5 py-1 text-xs font-medium ${
                      sessionTone(selected.type, selected.online).chip
                    }`}
                  >
                    {selected.online ? 'En ligne' : selected.type}
                  </span>
                </div>
                <dl className="space-y-3 text-sm">
                  <DetailRow label="Horaire" value={`${selected.date} · ${selected.start}–${selected.end}`} />
                  <DetailRow label="Parcours" value={selected.program} />
                  <DetailRow label="Enseignants" value={selected.teachers.join(', ') || '—'} />
                  <DetailRow label="Groupes" value={selected.groups.join(', ') || '—'} />
                  <DetailRow label="Lieu" value={selected.online ? 'En ligne' : selected.room ?? '—'} />
                </dl>
                {selected.online && (
                  <OnlineLinkPanel
                    onlineUrl={selected.onlineUrl}
                    teacher={selected.teachers.join(', ')}
                    program={selected.program}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-sm text-slate-400 hover:text-[var(--color-sea)]"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-[var(--color-foam)] px-4 py-6 text-center text-sm text-slate-400">
                Sélectionnez une séance dans la grille ou la liste pour afficher ses détails.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--color-line)] pb-3 last:border-b-0 last:pb-0">
      <dt className="shrink-0 text-slate-400">{label}</dt>
      <dd className="text-right font-medium text-[var(--color-ink)]">{value}</dd>
    </div>
  );
}
