import { useMemo, useState } from 'react';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import SessionList from '../../components/calendar/SessionList';
import OnlineLinkPanel from '../../components/OnlineLinkPanel';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Select } from '../../components/ui/Field';
import { demoGroups, demoOccurrences, demoPrograms, demoRooms, demoTeachers, demoVersions } from '../../data/demo';

const FILTER_KEY = 'esta_public_filters';

function loadFilters() {
  try {
    const raw = localStorage.getItem(FILTER_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export default function TimetablePage() {
  const saved = loadFilters();
  const [program, setProgram] = useState(saved.program ?? '01HXGLIN');
  const [group, setGroup] = useState(saved.group ?? '');
  const [teacher, setTeacher] = useState(saved.teacher ?? '');
  const [room, setRoom] = useState(saved.room ?? '');
  const [view, setView] = useState<'week' | 'list'>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedProgram = demoPrograms.find((item) => item.id === program);
  const published = demoVersions.find((item) => item.program === selectedProgram?.code && item.status === 'published');
  const groups = demoGroups.filter((item) => item.programId === program);

  const occurrences = useMemo(() => {
    if (!selectedProgram) return demoOccurrences;
    return demoOccurrences.filter((item) => {
      const matchProgram = item.program === selectedProgram.code || item.groups.includes(selectedProgram.code);
      if (!matchProgram) return false;
      if (group && !item.groups.includes(group)) return false;
      if (teacher && !item.teachers.includes(teacher)) return false;
      if (room && item.room !== room) return false;
      return true;
    });
  }, [group, room, selectedProgram, teacher]);

  function persist(next: Record<string, string>) {
    localStorage.setItem(FILTER_KEY, JSON.stringify(next));
  }

  const selected = occurrences.find((item) => item.id === selectedId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <section className="mb-8 grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-sea)]">Consultation publique</p>
          <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-5xl">Emplois du temps</h1>
          <p className="mt-3 max-w-xl text-base text-slate-600">Parcourez les versions publiées de l’EST Agadir. Aucun compte n’est requis pour consulter le planning.</p>
        </div>
        <div className="surface-elevated rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">{selectedProgram?.code} · S{selectedProgram?.semester}</p>
              <p className="text-xs text-slate-500">Version {published?.number ?? '—'} · effet {published?.effectiveFrom ?? '—'}</p>
            </div>
            <Button variant="secondary" type="button" onClick={() => window.alert('Export PDF branché à l’API de publication.')}>Télécharger en PDF</Button>
          </div>
        </div>
      </section>

      <section className="surface mb-6 rounded-2xl p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Parcours">
            <Select value={program} onChange={(e) => { setProgram(e.target.value); setGroup(''); persist({ program: e.target.value, group: '', teacher, room }); }}>
              {demoPrograms.map((item) => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}
            </Select>
          </Field>
          <Field label="Groupe">
            <Select value={group} onChange={(e) => { setGroup(e.target.value); persist({ program, group: e.target.value, teacher, room }); }}>
              <option value="">Tous les groupes</option>
              {groups.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
            </Select>
          </Field>
          <Field label="Enseignant">
            <Select value={teacher} onChange={(e) => { setTeacher(e.target.value); persist({ program, group, teacher: e.target.value, room }); }}>
              <option value="">Tous</option>
              {demoTeachers.map((name) => <option key={name} value={name}>{name}</option>)}
            </Select>
          </Field>
          <Field label="Salle">
            <Select value={room} onChange={(e) => { setRoom(e.target.value); persist({ program, group, teacher, room: e.target.value }); }}>
              <option value="">Toutes</option>
              {demoRooms.map((name) => <option key={name} value={name}>{name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant={view === 'week' ? 'primary' : 'secondary'} onClick={() => setView('week')} className="!py-2">Vue semaine</Button>
          <Button type="button" variant={view === 'list' ? 'primary' : 'secondary'} onClick={() => setView('list')} className="!py-2">Vue liste</Button>
          <Badge tone="sea">{occurrences.length} séance(s)</Badge>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        {view === 'week' ? (
          <div className="min-w-0 overflow-x-auto">
            <div className="min-w-[720px]"><WeekCalendar occurrences={occurrences} onSelect={(item) => setSelectedId(item.id)} /></div>
          </div>
        ) : (
          <SessionList occurrences={occurrences} onSelect={(item) => setSelectedId(item.id)} />
        )}
        <aside className="surface rounded-2xl p-4">
          <h2 className="text-sm font-semibold">Détail</h2>
          {selected ? (
            <div className="mt-3 space-y-3">
              <dl className="space-y-2 text-sm">
                <div><dt className="text-slate-500">Module</dt><dd className="font-medium">{selected.module}</dd></div>
                <div><dt className="text-slate-500">Horaire</dt><dd>{selected.date} · {selected.start}–{selected.end}</dd></div>
                <div><dt className="text-slate-500">Enseignants</dt><dd>{selected.teachers.join(', ')}</dd></div>
                <div><dt className="text-slate-500">Groupes</dt><dd>{selected.groups.join(', ')}</dd></div>
                <div><dt className="text-slate-500">Lieu</dt><dd>{selected.online ? 'En ligne' : selected.room}</dd></div>
              </dl>
              {selected.online && (
                <OnlineLinkPanel
                  onlineUrl={selected.onlineUrl}
                  teacher={selected.teachers.join(', ')}
                  program={selected.program}
                />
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
