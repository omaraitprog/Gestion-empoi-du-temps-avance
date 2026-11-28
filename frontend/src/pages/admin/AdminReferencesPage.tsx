import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import AcademicReferencesPage from '../AcademicReferencesPage';
import {
  REFS_STORAGE_KEY,
  demoAdminGrids,
  demoAdminGroups,
  demoAdminModules,
  demoAdminPrograms,
  demoAdminRooms,
  demoAdminTracks,
  demoAdminYears,
  demoDepartments,
  type DemoDepartment,
  type DemoGroup,
  type DemoModule,
  type DemoProgram,
  type DemoRoom,
  type DemoTrack,
  type DemoYear,
} from '../../data/adminDemo';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Field';

type RefsState = {
  departments: DemoDepartment[];
  programs: DemoProgram[];
  years: DemoYear[];
  tracks: DemoTrack[];
  groups: DemoGroup[];
  modules: DemoModule[];
  rooms: DemoRoom[];
};

function loadRefs(): RefsState {
  try {
    const raw = localStorage.getItem(REFS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as RefsState;
  } catch {
    // ignore
  }
  return {
    departments: [...demoDepartments],
    programs: [...demoAdminPrograms],
    years: [...demoAdminYears],
    tracks: [...demoAdminTracks],
    groups: [...demoAdminGroups],
    modules: [...demoAdminModules],
    rooms: [...demoAdminRooms],
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="surface rounded-2xl p-5">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** CRUD démo local quand la session admin n’a pas d’API (US-04→US-09). */
function DemoReferences() {
  const [refs, setRefs] = useState(loadRefs);

  useEffect(() => {
    localStorage.setItem(REFS_STORAGE_KEY, JSON.stringify(refs));
  }, [refs]);

  function addDepartment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get('name'));
    setRefs((prev) => ({ ...prev, departments: [...prev.departments, { id: Date.now(), name, active: true }] }));
    e.currentTarget.reset();
  }

  function addProgram(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setRefs((prev) => ({
      ...prev,
      programs: [
        ...prev.programs,
        {
          id: Date.now(),
          department_id: Number(form.get('department_id')),
          code: String(form.get('code')),
          name: String(form.get('name')),
          active: true,
        },
      ],
    }));
    e.currentTarget.reset();
  }

  function addYear(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const label = String(new FormData(e.currentTarget).get('label'));
    setRefs((prev) => ({ ...prev, years: [...prev.years, { id: Date.now(), label, active: true }] }));
    e.currentTarget.reset();
  }

  function addTrack(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setRefs((prev) => ({
      ...prev,
      tracks: [
        ...prev.tracks,
        {
          id: Date.now(),
          program_id: Number(form.get('program_id')),
          academic_year_id: Number(form.get('academic_year_id')),
          semester: Number(form.get('semester')),
          regime: String(form.get('regime')) as 'initial' | 'flexible',
          active: true,
        },
      ],
    }));
    e.currentTarget.reset();
  }

  function addGroup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setRefs((prev) => ({
      ...prev,
      groups: [
        ...prev.groups,
        {
          id: Date.now(),
          annual_track_id: Number(form.get('annual_track_id')),
          parent_id: form.get('parent_id') ? Number(form.get('parent_id')) : null,
          name: String(form.get('name')),
          kind: String(form.get('kind')) as DemoGroup['kind'],
          size: form.get('size') ? Number(form.get('size')) : null,
          active: true,
        },
      ],
    }));
    e.currentTarget.reset();
  }

  function addModule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setRefs((prev) => ({
      ...prev,
      modules: [
        ...prev.modules,
        {
          id: Date.now(),
          code: String(form.get('code') || '') || null,
          title: String(form.get('title')),
          active: true,
        },
      ],
    }));
    e.currentTarget.reset();
  }

  function addRoom(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setRefs((prev) => ({
      ...prev,
      rooms: [
        ...prev.rooms,
        {
          id: Date.now(),
          name: String(form.get('name')),
          building: String(form.get('building') || '') || null,
          capacity: Number(form.get('capacity')),
          type: String(form.get('type')) as DemoRoom['type'],
          active: true,
        },
      ],
    }));
    e.currentTarget.reset();
  }

  function toggle(key: 'departments' | 'programs' | 'modules' | 'rooms', id: number) {
    setRefs((prev) => ({
      ...prev,
      [key]: prev[key].map((item) => (item.id === id ? { ...item, active: !item.active } : item)),
    }));
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/app" className="text-sm font-medium text-[var(--color-sea-deep)] hover:underline">
        ← Tableau de bord
      </Link>
      <p className="mt-4 text-sm font-medium text-[var(--color-sea)]">Administration</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Référentiels académiques</h1>
      <p className="mt-2 text-sm text-slate-500">
        CRUD départements, programmes, années, parcours, groupes, modules, salles et grilles (US-04→US-09).
      </p>
      <p className="mt-3 rounded-xl bg-[var(--color-sand)] px-3 py-2 text-sm text-slate-600">
        Mode démonstration — données locales. Branchez l’API admin pour la persistance serveur.
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Section title="Départements">
          <form className="mb-3 flex gap-2" onSubmit={addDepartment}>
            <Input name="name" required placeholder="Nom" className="flex-1" />
            <Button type="submit">Ajouter</Button>
          </form>
          <ul className="divide-y divide-[var(--color-line)]">
            {refs.departments.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2 text-sm">
                <span>{d.name}</span>
                <button type="button" className="text-[var(--color-sea-deep)] hover:underline" onClick={() => toggle('departments', d.id)}>
                  {d.active ? 'Désactiver' : 'Réactiver'}
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Programmes / filières">
          <form className="mb-3 grid gap-2 sm:grid-cols-2" onSubmit={addProgram}>
            <Select name="department_id" required>
              {refs.departments.filter((d) => d.active).map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </Select>
            <Input name="code" required placeholder="Code" />
            <Input name="name" required placeholder="Nom" className="sm:col-span-2" />
            <Button type="submit" className="sm:col-span-2">Ajouter</Button>
          </form>
          <ul className="divide-y divide-[var(--color-line)]">
            {refs.programs.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                <span><strong>{p.code}</strong> · {p.name}</span>
                <button type="button" className="text-[var(--color-sea-deep)] hover:underline" onClick={() => toggle('programs', p.id)}>
                  {p.active ? 'Désactiver' : 'Réactiver'}
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Années universitaires">
          <form className="mb-3 flex gap-2" onSubmit={addYear}>
            <Input name="label" required placeholder="2026-2027" className="flex-1" />
            <Button type="submit">Ajouter</Button>
          </form>
          <ul className="divide-y divide-[var(--color-line)]">
            {refs.years.map((y) => (
              <li key={y.id} className="flex items-center justify-between py-2 text-sm">
                <span>{y.label}</span>
                <Badge tone={y.active ? 'success' : 'neutral'}>{y.active ? 'Active' : 'Inactive'}</Badge>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Parcours annuels">
          <form className="mb-3 grid gap-2 sm:grid-cols-2" onSubmit={addTrack}>
            <Select name="program_id" required>
              {refs.programs.filter((p) => p.active).map((p) => (
                <option key={p.id} value={p.id}>{p.code}</option>
              ))}
            </Select>
            <Select name="academic_year_id" required>
              {refs.years.map((y) => (
                <option key={y.id} value={y.id}>{y.label}</option>
              ))}
            </Select>
            <Select name="semester" defaultValue="5">
              {[1, 2, 3, 4, 5, 6].map((s) => (
                <option key={s} value={s}>S{s}</option>
              ))}
            </Select>
            <Select name="regime" defaultValue="initial">
              <option value="initial">Formation initiale</option>
              <option value="flexible">Temps aménagé</option>
            </Select>
            <Button type="submit" className="sm:col-span-2">Ajouter</Button>
          </form>
          <ul className="divide-y divide-[var(--color-line)]">
            {refs.tracks.map((t) => {
              const program = refs.programs.find((p) => p.id === t.program_id);
              return (
                <li key={t.id} className="py-2 text-sm">
                  {program?.code} · S{t.semester} · {t.regime === 'initial' ? 'Initiale' : 'Aménagé'}
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Groupes (arbre)">
          <form className="mb-3 grid gap-2 sm:grid-cols-2" onSubmit={addGroup}>
            <Select name="annual_track_id" required>
              {refs.tracks.map((t) => {
                const program = refs.programs.find((p) => p.id === t.program_id);
                return <option key={t.id} value={t.id}>{program?.code} S{t.semester}</option>;
              })}
            </Select>
            <Select name="parent_id">
              <option value="">Sans parent</option>
              {refs.groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </Select>
            <Input name="name" required placeholder="Nom" />
            <Select name="kind" defaultValue="td">
              <option value="promotion">Promotion</option>
              <option value="section">Section</option>
              <option value="td">TD</option>
              <option value="tp">TP</option>
            </Select>
            <Input name="size" type="number" min={0} placeholder="Effectif" />
            <Button type="submit">Ajouter</Button>
          </form>
          <ul className="space-y-1 text-sm">
            {refs.groups.map((g) => {
              const parent = refs.groups.find((x) => x.id === g.parent_id);
              return (
                <li key={g.id} className={parent ? 'pl-4' : ''}>
                  {parent ? '↳ ' : ''}
                  {g.name} · {g.kind}
                  {g.size != null ? ` · ${g.size}` : ''}
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Modules">
          <form className="mb-3 grid gap-2 sm:grid-cols-2" onSubmit={addModule}>
            <Input name="code" placeholder="Code facultatif" />
            <Input name="title" required placeholder="Intitulé" />
            <Button type="submit" className="sm:col-span-2">Ajouter</Button>
          </form>
          <ul className="divide-y divide-[var(--color-line)]">
            {refs.modules.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <span>{m.code ? <strong>{m.code} · </strong> : null}{m.title}</span>
                <button type="button" className="text-[var(--color-sea-deep)] hover:underline" onClick={() => toggle('modules', m.id)}>
                  {m.active ? 'Désactiver' : 'Réactiver'}
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Salles">
          <form className="mb-3 grid gap-2 sm:grid-cols-2" onSubmit={addRoom}>
            <Input name="name" required placeholder="Nom" />
            <Input name="building" placeholder="Bâtiment" />
            <Input name="capacity" type="number" min={1} required placeholder="Capacité" />
            <Select name="type" defaultValue="classroom">
              <option value="amphi">Amphi</option>
              <option value="classroom">Salle</option>
              <option value="computer">Info</option>
              <option value="lab">Labo</option>
            </Select>
            <Button type="submit" className="sm:col-span-2">Ajouter</Button>
          </form>
          <ul className="divide-y divide-[var(--color-line)]">
            {refs.rooms.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                <span>{r.name} · {r.capacity} places · {r.type}</span>
                <button type="button" className="text-[var(--color-sea-deep)] hover:underline" onClick={() => toggle('rooms', r.id)}>
                  {r.active ? 'Désactiver' : 'Réactiver'}
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Grilles horaires (suggestions)">
          {demoAdminGrids.map((grid) => (
            <div key={grid.id} className="mb-3 rounded-xl bg-[var(--color-sand)]/70 p-3 text-sm">
              <p className="font-medium">{grid.name}</p>
              <ul className="mt-2 space-y-1 text-slate-600">
                {grid.slots.map((slot, i) => (
                  <li key={i}>
                    Jour {slot.weekday} · {slot.starts_at}–{slot.ends_at}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-xs text-slate-500">Les grilles suggèrent des plages ; elles ne contraignent pas les conflits.</p>
        </Section>
      </div>
    </main>
  );
}

export default function AdminReferencesPage() {
  const { user } = useAuth();
  if (user?.demo) return <DemoReferences />;
  return <AcademicReferencesPage />;
}
