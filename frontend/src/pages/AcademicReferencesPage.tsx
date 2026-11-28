import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';
import { ConfirmDialog, FormField, StatusBadge } from '../components/admin/AdminComponents';

type Department = { id: number; name: string; active: boolean };
type Program = { id: number; department_id: number; code: string; name: string; active: boolean; department: { id: number; name: string } };
type AcademicYear = { id: number; label: string; starts_on: string | null; ends_on: string | null; active: boolean };
type AnnualTrack = { id: number; program_id: number; academic_year_id: number; semester: number; regime: string; active: boolean; program: { id: number; code: string; name: string }; academic_year: { id: number; label: string } };
type References = { departments: Department[]; programs: Program[]; academic_years: AcademicYear[]; annual_tracks: AnnualTrack[]; regimes: string[] };
type StaffAccount = { id: number; name: string; email: string; active: boolean; roles: { role: string; department_id: number | null; department_name: string | null }[] };
type Group = { id: number; annual_track_id: number; parent_id: number | null; name: string; kind: string; size: number | null; active: boolean; parent: { id: number; name: string } | null };
type Module = { id: number; code: string | null; title: string; active: boolean; annual_tracks: { id: number }[] };
type Room = { id: number; name: string; building: string | null; capacity: number; type: string; active: boolean };
type Resources = { groups: Group[]; modules: Module[]; rooms: Room[] };
type GridSlot = { id: number; weekday: number; starts_at: string; ends_at: string };
type ScheduleGrid = { id: number; regime: string; name: string; slots: GridSlot[] };
type EditField = { name: string; label: string; value: string | number | null; type?: 'text' | 'number' | 'date' | 'password' | 'select' | 'multi'; options?: { value: string | number; label: string }[] };

async function submit(path: string, payload: Record<string, unknown>) {
  return api.post(path, payload);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-semibold text-slate-900">{title}</h2>{children}</section>;
}

const inputClass = 'min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const buttonClass = 'rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50';

export default function AcademicReferencesPage() {
  const client = useQueryClient();
  const [error, setError] = useState('');
  const references = useQuery({
    queryKey: ['admin-academic-references'],
    queryFn: async () => (await api.get<References>('/api/admin/references')).data,
  });
  const staff = useQuery({ queryKey: ['admin-staff'], queryFn: async () => (await api.get<{ data: StaffAccount[] }>('/api/admin/staff')).data.data });
  const resources = useQuery({ queryKey: ['admin-resources'], queryFn: async () => (await api.get<Resources>('/api/admin/references/resources')).data });
  const grids = useQuery({ queryKey: ['admin-schedule-grids'], queryFn: async () => (await api.get<{ data: ScheduleGrid[] }>('/api/admin/schedule-grids')).data.data });
  const create = useMutation({
    mutationFn: ({ path, payload }: { path: string; payload: Record<string, unknown> }) => submit(path, payload),
    onSuccess: async () => { setError(''); await Promise.all([client.invalidateQueries({ queryKey: ['admin-academic-references'] }), client.invalidateQueries({ queryKey: ['admin-staff'] }), client.invalidateQueries({ queryKey: ['admin-resources'] })]); },
    onError: (e: unknown) => {
      const response = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data;
      setError(Object.values(response?.errors ?? {}).flat()[0] ?? response?.message ?? 'Enregistrement impossible.');
    },
  });
  const toggle = useMutation({
    mutationFn: ({ path, active }: { path: string; active: boolean }) => api.patch(path, { active }),
    onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ['admin-academic-references'] }), client.invalidateQueries({ queryKey: ['admin-staff'] }), client.invalidateQueries({ queryKey: ['admin-resources'] })]); },
    onError: () => setError('La modification du statut a échoué.'),
  });
  const edit = useMutation({
    mutationFn: ({ path, payload, method = 'patch' }: { path: string; payload: Record<string, unknown>; method?: 'patch' | 'put' | 'post' }) => api[method](path, payload),
    onSuccess: async () => { setError(''); await Promise.all([client.invalidateQueries({ queryKey: ['admin-academic-references'] }), client.invalidateQueries({ queryKey: ['admin-staff'] }), client.invalidateQueries({ queryKey: ['admin-resources'] }), client.invalidateQueries({ queryKey: ['admin-schedule-grids'] })]); },
    onError: (e: unknown) => { const response = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data; setError(Object.values(response?.errors ?? {}).flat()[0] ?? response?.message ?? 'Modification impossible.'); },
  });
  const data = references.data;
  const activePrograms = useMemo(() => data?.programs.filter((item) => item.active) ?? [], [data?.programs]);
  const activeYears = useMemo(() => data?.academic_years.filter((item) => item.active) ?? [], [data?.academic_years]);

  function handle(event: FormEvent<HTMLFormElement>, path: string, values: (form: FormData) => Record<string, unknown>) {
    event.preventDefault();
    const form = event.currentTarget;
    create.mutate({ path, payload: values(new FormData(form)) }, { onSuccess: () => form.reset() });
  }

  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
    <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div><Link to="/app" className="text-sm font-medium text-sky-800 hover:underline">← Tableau de bord</Link><p className="mt-4 text-sm font-medium text-sky-700">Administration</p><h1 className="mt-1 text-3xl font-semibold text-slate-950">Référentiels académiques</h1><p className="mt-2 text-sm text-slate-600">Départements, filières, années universitaires et parcours annuels.</p></div>
    </header>
    {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {references.isPending && <p className="text-slate-600">Chargement des référentiels…</p>}
    {references.isError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">Impossible de charger les référentiels. Vérifiez votre session administrateur.</p>}
    {data && <div className="grid gap-5 lg:grid-cols-2">
      <Section title="Groupes hiérarchiques">
        <form className="mb-4 grid gap-2 sm:grid-cols-2" onSubmit={(e) => handle(e, '/api/admin/references/groups', (f) => ({ annual_track_id: Number(f.get('annual_track_id')), parent_id: f.get('parent_id') ? Number(f.get('parent_id')) : null, name: f.get('name'), kind: f.get('kind'), size: f.get('size') ? Number(f.get('size')) : null }))}>
          <select className={inputClass} name="annual_track_id" required aria-label="Parcours annuel">{data.annual_tracks.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.program.code} · S{x.semester} · {x.academic_year.label}</option>)}</select><select className={inputClass} name="parent_id" aria-label="Groupe parent"><option value="">Sans parent (promotion)</option>{resources.data?.groups.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><input className={inputClass} name="name" required placeholder="Nom du groupe" aria-label="Nom du groupe"/><select className={inputClass} name="kind" aria-label="Type"><option value="promotion">Promotion</option><option value="section">Section</option><option value="td">TD</option><option value="tp">TP</option></select><input className={inputClass} name="size" type="number" min="0" placeholder="Effectif facultatif" aria-label="Effectif"/><button className={buttonClass} disabled={create.isPending || !data.annual_tracks.some((x) => x.active)}>Ajouter</button>
        </form>
        {resources.data?.groups.map((item) => <div key={item.id} style={{ paddingLeft: `${groupDepth(item, resources.data?.groups ?? []) * 18}px` }} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2 text-sm"><span>{item.name} · {groupKindLabel(item.kind)}{item.parent ? ` · parent : ${item.parent.name}` : ''}<span className="block text-xs text-slate-500">{item.size === null ? 'Effectif non renseigné' : `${item.size} étudiants`}</span></span><div className="flex gap-2"><EditButton title="Modifier le groupe" fields={[{ name: 'annual_track_id', label: 'Parcours annuel', value: item.annual_track_id, type: 'select', options: data.annual_tracks.map((x) => ({ value: x.id, label: `${x.program.code} · S${x.semester} · ${x.academic_year.label}` })) }, { name: 'parent_id', label: 'Groupe parent (laisser vide pour aucun)', value: item.parent_id, type: 'select', options: [{ value: '', label: 'Aucun parent' }, ...(resources.data?.groups.filter((x) => x.id !== item.id).map((x) => ({ value: x.id, label: x.name })) ?? [])] }, { name: 'name', label: 'Nom', value: item.name }, { name: 'kind', label: 'Type', value: item.kind, type: 'select', options: [{ value: 'promotion', label: 'Promotion' }, { value: 'section', label: 'Section' }, { value: 'td', label: 'TD' }, { value: 'tp', label: 'TP' }] }, { name: 'size', label: 'Effectif', value: item.size, type: 'number' }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/groups/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/groups/${item.id}`, active: !item.active })}/></div></div>)}
      </Section>
      <Section title="Modules">
        <form className="mb-4 grid gap-2 sm:grid-cols-2" onSubmit={(e) => handle(e, '/api/admin/references/modules', (f) => ({ code: f.get('code') || null, title: f.get('title'), annual_track_ids: f.getAll('annual_track_ids').map(Number) }))}><input className={inputClass} name="code" placeholder="Code facultatif" aria-label="Code du module"/><input className={inputClass} name="title" required placeholder="Intitulé du module" aria-label="Intitulé du module"/><select className={inputClass} name="annual_track_ids" multiple size={3} aria-label="Parcours associés">{data.annual_tracks.map((x) => <option key={x.id} value={x.id}>{x.program.code} · S{x.semester} · {x.academic_year.label}</option>)}</select><button className={buttonClass} disabled={create.isPending}>Ajouter</button></form>
        {resources.data?.modules.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2 text-sm"><span>{item.code ? <><strong>{item.code}</strong> · </> : null}{item.title}</span><div className="flex gap-2"><EditButton title="Modifier le module" fields={[{ name: 'code', label: 'Code facultatif', value: item.code }, { name: 'title', label: 'Intitulé', value: item.title }, { name: 'annual_track_ids', label: 'Parcours associés', value: item.annual_tracks.map((x) => x.id).join(','), type: 'multi', options: data.annual_tracks.map((x) => ({ value: x.id, label: `${x.program.code} · S${x.semester} · ${x.academic_year.label}` })) }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/modules/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/modules/${item.id}`, active: !item.active })}/></div></div>)}
      </Section>
      <Section title="Salles">
        <form className="mb-4 grid gap-2 sm:grid-cols-2" onSubmit={(e) => handle(e, '/api/admin/references/rooms', (f) => ({ name: f.get('name'), building: f.get('building') || null, capacity: Number(f.get('capacity')), type: f.get('type') }))}><input className={inputClass} name="name" required placeholder="Nom de la salle" aria-label="Nom de la salle"/><input className={inputClass} name="building" placeholder="Bâtiment (facultatif)" aria-label="Bâtiment"/><input className={inputClass} name="capacity" type="number" min="0" required placeholder="Capacité" aria-label="Capacité"/><select className={inputClass} name="type" aria-label="Type de salle"><option value="amphi">Amphithéâtre</option><option value="classroom">Salle</option><option value="computer">Informatique</option><option value="lab">Laboratoire</option></select><button className={`${buttonClass} sm:col-span-2`} disabled={create.isPending}>Ajouter</button></form>
        {resources.data?.rooms.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2 text-sm"><span>{item.name} · {item.capacity} places<span className="block text-xs text-slate-500">{item.building ?? 'Bâtiment non précisé'} · {item.type}</span></span><div className="flex gap-2"><EditButton title="Modifier la salle" fields={[{ name: 'name', label: 'Nom', value: item.name }, { name: 'building', label: 'Bâtiment', value: item.building }, { name: 'capacity', label: 'Capacité', value: item.capacity, type: 'number' }, { name: 'type', label: 'Type de salle', value: item.type, type: 'select', options: [{ value: 'amphi', label: 'Amphithéâtre' }, { value: 'classroom', label: 'Salle' }, { value: 'computer', label: 'Informatique' }, { value: 'lab', label: 'Laboratoire' }] }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/rooms/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/rooms/${item.id}`, active: !item.active })}/></div></div>)}
      </Section>
      <Section title="Comptes du personnel">
        <form className="mb-4 grid gap-2 sm:grid-cols-2" onSubmit={(e) => handle(e, '/api/admin/staff', (f) => ({ name: f.get('name'), email: f.get('email'), password: f.get('password'), role: f.get('role'), department_id: f.get('department_id') ? Number(f.get('department_id')) : null }))}>
          <input className={inputClass} name="name" required placeholder="Nom complet" aria-label="Nom complet"/><input className={inputClass} name="email" type="email" required placeholder="nom@uiz.ac.ma" aria-label="Adresse e-mail"/><input className={inputClass} name="password" type="password" minLength={12} required placeholder="Mot de passe initial (12 caractères minimum)" aria-label="Mot de passe initial"/><select className={inputClass} name="role" aria-label="Rôle"><option value="teacher">Enseignant</option><option value="coordinator">Coordinateur</option></select><select className={inputClass} name="department_id" aria-label="Département (coordinateur)"><option value="">Aucun département</option>{data.departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button className={buttonClass} disabled={create.isPending}>Créer le compte</button>
        </form>
        {staff.data?.map((person) => <div key={person.id} className="flex items-center justify-between gap-3 border-t border-slate-100 py-2 text-sm"><span>{person.name} · {person.email}<span className="block text-xs text-slate-500">{person.roles.map((role) => role.role === 'coordinator' ? `Coordinateur · ${role.department_name ?? 'sans département'}` : 'Enseignant').join(', ')}</span></span><div className="flex gap-2"><EditButton title="Modifier le compte" fields={[{ name: 'name', label: 'Nom complet', value: person.name }, { name: 'email', label: 'Adresse e-mail', value: person.email }, { name: 'password', label: 'Nouveau mot de passe (facultatif)', value: '', type: 'password' }, { name: 'role', label: 'Rôle', value: person.roles.find((role) => ['teacher', 'coordinator'].includes(role.role))?.role ?? 'teacher', type: 'select', options: [{ value: 'teacher', label: 'Enseignant' }, { value: 'coordinator', label: 'Coordinateur' }] }, { name: 'department_id', label: 'Département', value: person.roles.find((role) => ['teacher', 'coordinator'].includes(role.role))?.department_id ?? '', type: 'select', options: [{ value: '', label: 'Aucun département' }, ...data.departments.map((x) => ({ value: x.id, label: x.name }))] }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/staff/${person.id}`, payload })}/><StatusButton active={person.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/staff/${person.id}`, active: !person.active })}/></div></div>)}
      </Section>
      <Section title="Départements">
        <form className="mb-4 flex gap-2" onSubmit={(e) => handle(e, '/api/admin/references/departments', (f) => ({ name: f.get('name') }))}><input className={`${inputClass} flex-1`} name="name" required placeholder="Nom du département" aria-label="Nom du département"/><button className={buttonClass} disabled={create.isPending}>Ajouter</button></form>
        <ul className="divide-y divide-slate-100">{data.departments.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{item.name}</span><div className="flex gap-2"><EditButton title="Modifier le département" fields={[{ name: 'name', label: 'Nom', value: item.name }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/departments/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/departments/${item.id}`, active: !item.active })}/></div></li>)}</ul>
      </Section>
      <Section title="Filières">
        <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_1.5fr_1.5fr_auto]" onSubmit={(e) => handle(e, '/api/admin/references/programs', (f) => ({ department_id: Number(f.get('department_id')), code: f.get('code'), name: f.get('name') }))}>
          <select className={inputClass} name="department_id" required aria-label="Département">{data.departments.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><input className={inputClass} name="code" required placeholder="Code" aria-label="Code de la filière"/><input className={inputClass} name="name" required placeholder="Nom de la filière" aria-label="Nom de la filière"/><button className={buttonClass} disabled={create.isPending || !data.departments.some((x) => x.active)}>Ajouter</button>
        </form>
        <ul className="divide-y divide-slate-100">{data.programs.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span><strong>{item.code}</strong> · {item.name}<span className="block text-xs text-slate-500">{item.department.name}</span></span><div className="flex gap-2"><EditButton title="Modifier la filière" fields={[{ name: 'department_id', label: 'Département', value: item.department_id, type: 'select', options: data.departments.map((x) => ({ value: x.id, label: x.name })) }, { name: 'code', label: 'Code', value: item.code }, { name: 'name', label: 'Nom', value: item.name }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/programs/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/programs/${item.id}`, active: !item.active })}/></div></li>)}</ul>
      </Section>
      <Section title="Années universitaires">
        <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => handle(e, '/api/admin/references/academic-years', (f) => ({ label: f.get('label'), starts_on: f.get('starts_on') || null, ends_on: f.get('ends_on') || null }))}><input className={inputClass} name="label" required placeholder="2026-2027" aria-label="Libellé de l’année"/><input className={inputClass} type="date" name="starts_on" aria-label="Date de début"/><input className={inputClass} type="date" name="ends_on" aria-label="Date de fin"/><button className={buttonClass} disabled={create.isPending}>Ajouter</button></form>
        <ul className="divide-y divide-slate-100">{data.academic_years.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{item.label}<span className="block text-xs text-slate-500">{item.starts_on ?? 'Dates à préciser'}{item.ends_on ? ` — ${item.ends_on}` : ''}</span></span><div className="flex gap-2"><EditButton title="Modifier l’année" fields={[{ name: 'label', label: 'Libellé', value: item.label }, { name: 'starts_on', label: 'Date de début', value: item.starts_on, type: 'date' }, { name: 'ends_on', label: 'Date de fin', value: item.ends_on, type: 'date' }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/academic-years/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/academic-years/${item.id}`, active: !item.active })}/></div></li>)}</ul>
      </Section>
      <Section title="Parcours annuels">
        <form className="mb-4 grid gap-2 sm:grid-cols-2" onSubmit={(e) => handle(e, '/api/admin/references/annual-tracks', (f) => ({ program_id: Number(f.get('program_id')), academic_year_id: Number(f.get('academic_year_id')), semester: Number(f.get('semester')), regime: f.get('regime') }))}>
          <select className={inputClass} name="program_id" required aria-label="Filière">{activePrograms.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select><select className={inputClass} name="academic_year_id" required aria-label="Année universitaire">{activeYears.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select><select className={inputClass} name="semester" aria-label="Semestre">{[1, 2, 3, 4, 5, 6].map((x) => <option key={x} value={x}>Semestre {x}</option>)}</select><select className={inputClass} name="regime" aria-label="Régime"><option value="initial">Formation initiale</option><option value="arranged">Temps aménagé</option></select><button className={`${buttonClass} sm:col-span-2`} disabled={create.isPending || !activePrograms.length || !activeYears.length}>Ajouter le parcours</button>
        </form>
        <ul className="divide-y divide-slate-100">{data.annual_tracks.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span><strong>{item.program.code}</strong> · S{item.semester} · {item.academic_year.label}<span className="block text-xs text-slate-500">{item.regime === 'initial' ? 'Formation initiale' : 'Temps aménagé'}</span></span><div className="flex gap-2"><EditButton title="Modifier le parcours annuel" fields={[{ name: 'program_id', label: 'Filière', value: item.program_id, type: 'select', options: data.programs.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) }, { name: 'academic_year_id', label: 'Année', value: item.academic_year_id, type: 'select', options: data.academic_years.map((x) => ({ value: x.id, label: x.label })) }, { name: 'semester', label: 'Semestre', value: item.semester, type: 'select', options: [1,2,3,4,5,6].map((x) => ({ value: x, label: `Semestre ${x}` })) }, { name: 'regime', label: 'Régime', value: item.regime, type: 'select', options: [{ value: 'initial', label: 'Formation initiale' }, { value: 'arranged', label: 'Temps aménagé' }] }]} busy={edit.isPending} onSave={(payload) => edit.mutate({ path: `/api/admin/references/annual-tracks/${item.id}`, payload })}/><StatusButton active={item.active} busy={toggle.isPending} onClick={() => toggle.mutate({ path: `/api/admin/references/annual-tracks/${item.id}`, active: !item.active })}/></div></li>)}</ul>
      </Section>
    </div>}
    <div className="mt-5"><ScheduleGridsSection grids={grids.data ?? []} busy={edit.isPending} onSave={(id, payload) => edit.mutate({ path: id ? `/api/admin/schedule-grids/${id}` : '/api/admin/schedule-grids', payload, method: id ? 'put' : 'post' })} />{grids.isError && <p role="alert" className="mt-2 text-sm text-red-800">Impossible de charger les grilles horaires.</p>}</div>
  </main>;
}

function StatusButton({ active, busy, onClick }: { active: boolean; busy: boolean; onClick: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const action = active ? 'désactiver' : 'réactiver';
  return <><span className="inline-flex items-center gap-2"><StatusBadge active={active}/><button type="button" disabled={busy} onClick={() => setConfirm(true)} className="shrink-0 rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50">{active ? 'Désactiver' : 'Réactiver'}</button></span><ConfirmDialog open={confirm} title={`${active ? 'Désactiver' : 'Réactiver'} ce référentiel ?`} message={`Confirmer l’action : ${action}. Vous pourrez toujours changer son statut ensuite.`} busy={busy} confirmLabel={active ? 'Désactiver' : 'Réactiver'} onCancel={() => setConfirm(false)} onConfirm={() => { onClick(); setConfirm(false); }}/></>;
}

function groupKindLabel(kind: string): string {
  return ({ promotion: 'Promotion', section: 'Section', td: 'Groupe TD', tp: 'Groupe TP' } as Record<string, string>)[kind] ?? kind;
}

function groupDepth(group: Group, groups: Group[]): number {
  let depth = 0;
  let parentId = group.parent_id;
  const visited = new Set<number>([group.id]);
  while (parentId !== null && !visited.has(parentId)) {
    visited.add(parentId);
    depth++;
    parentId = groups.find((item) => item.id === parentId)?.parent_id ?? null;
  }
  return depth;
}

function EditButton({ title, fields, busy, onSave }: { title: string; fields: EditField[]; busy: boolean; onSave: (payload: Record<string, unknown>) => void }) {
  const [open, setOpen] = useState(false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.type === 'multi') payload[field.name] = form.getAll(field.name).map(Number);
      else {
        const value = form.get(field.name);
        if (field.type === 'password' && value === '') continue;
        payload[field.name] = field.type === 'number' ? (value === '' ? null : Number(value)) : value === '' ? null : value;
      }
    }
    onSave(payload);
    setOpen(false);
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50">Modifier</button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <form onSubmit={save} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-xl" aria-label={title}>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {fields.map((field) => <FormField key={field.name} label={field.label}>
          {field.type === 'select' || field.type === 'multi' ? <select className={`${inputClass} mt-1 w-full`} name={field.name} defaultValue={field.type === 'multi' ? String(field.value ?? '').split(',').filter(Boolean) : String(field.value ?? '')} multiple={field.type === 'multi'} size={field.type === 'multi' ? 4 : undefined}>
            {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select> : <input className={`${inputClass} mt-1 w-full`} name={field.name} type={field.type ?? 'text'} defaultValue={field.value ?? ''} min={field.type === 'number' ? 0 : undefined} minLength={field.type === 'password' ? 12 : undefined} />}
        </FormField>)}
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Annuler</button><button className={buttonClass} disabled={busy}>Enregistrer</button></div>
      </form>
    </div>}
  </>;
}

function ScheduleGridsSection({ grids, busy, onSave }: { grids: ScheduleGrid[]; busy: boolean; onSave: (id: number, payload: Record<string, unknown>) => void }) {
  const dayNames = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  return <Section title="Grilles horaires suggérées">
    <p className="mb-4 text-sm text-slate-600">Ces plages aident à saisir les séances. Elles ne bloquent ni ne déterminent les conflits.</p>
    <div className="grid gap-4 lg:grid-cols-2">{grids.map((grid) => <GridEditor key={grid.id} grid={grid} dayNames={dayNames} busy={busy} onSave={(payload) => onSave(grid.id, payload)} />)}</div>
    {grids.length === 0 && <p className="text-sm text-slate-600">Aucune grille n’est configurée. Lancez le seeder local pour créer les deux grilles de départ.</p>}
  </Section>;
}

function GridEditor({ grid, dayNames, busy, onSave }: { grid: ScheduleGrid; dayNames: string[]; busy: boolean; onSave: (payload: Record<string, unknown>) => void }) {
  const [text, setText] = useState(grid.slots.map((slot) => `${slot.weekday},${slot.starts_at.slice(0, 5)},${slot.ends_at.slice(0, 5)}`).join('\n'));
  const [name, setName] = useState(grid.name);
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const slots = text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const [weekday, starts_at, ends_at] = line.split(',').map((part) => part.trim());
        if (!/^[1-7]$/.test(weekday ?? '') || !/^\d{2}:\d{2}$/.test(starts_at ?? '') || !/^\d{2}:\d{2}$/.test(ends_at ?? '')) throw new Error('Chaque ligne doit contenir : jour,début,fin.');
        return { weekday: Number(weekday), starts_at, ends_at };
      });
      if (!slots.length) throw new Error('Ajoutez au moins une plage horaire.');
      setError('');
      onSave({ regime: grid.regime, name, slots });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Vérifiez le format des plages.'); }
  }
  return <form onSubmit={submit} className="rounded-xl border border-slate-200 p-4">
    <label className="block text-sm font-medium text-slate-700">Nom de la grille<input className={`${inputClass} mt-1 w-full`} value={name} onChange={(event) => setName(event.target.value)} required /></label>
    <label className="mt-3 block text-sm font-medium text-slate-700">Plages (jour,début,fin — jour : 1 lundi à 7 dimanche)<textarea className={`${inputClass} mt-1 min-h-40 w-full font-mono`} value={text} onChange={(event) => setText(event.target.value)} required /></label>
    <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-slate-500">{dayNames.slice(1).map((day, index) => <span key={day}>{index + 1} : {day}</span>)}</div>
    {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
    <button className={`${buttonClass} mt-3`} disabled={busy}>Enregistrer la grille</button>
  </form>;
}
