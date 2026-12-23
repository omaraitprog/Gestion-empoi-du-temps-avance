import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';
import { ConfirmDialog, FormField, StatusBadge } from '../components/admin/AdminComponents';
import PageHeader from '../components/ui/PageHeader';
import FilterTabs from '../components/ui/FilterTabs';
import CollapsibleList from '../components/ui/CollapsibleList';
import Button from '../components/ui/Button';
import { flattenGroupTree, groupTitle } from '../lib/groups';
import { groupSubtitle, moduleSubtitle, roomTypeLabel, trackLabel } from '../lib/labels';

type Department = { id: number; name: string; active: boolean };
type Program = {
  id: number;
  department_id: number;
  code: string;
  name: string;
  active: boolean;
  department: { id: number; name: string };
};
type AcademicYear = { id: number; label: string; starts_on: string | null; ends_on: string | null; active: boolean };
type AnnualTrack = {
  id: number;
  program_id: number;
  academic_year_id: number;
  semester: number;
  regime: string;
  active: boolean;
  program: { id: number; code: string; name: string };
  academic_year: { id: number; label: string };
};
type References = {
  departments: Department[];
  programs: Program[];
  academic_years: AcademicYear[];
  annual_tracks: AnnualTrack[];
  regimes: string[];
};
type StaffAccount = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  roles: { role: string; department_id: number | null; department_name: string | null }[];
};
type Group = {
  id: number;
  annual_track_id: number;
  parent_id: number | null;
  name: string;
  kind: string;
  size: number | null;
  active: boolean;
  parent: { id: number; name: string } | null;
};
type Module = {
  id: number;
  code: string | null;
  title: string;
  active: boolean;
  annual_tracks: { id: number }[];
  teachers: { id: number; name: string }[];
};
type Room = { id: number; name: string; building: string | null; capacity: number; type: string; active: boolean };
type Resources = { groups: Group[]; modules: Module[]; rooms: Room[] };
type EditField = {
  name: string;
  label: string;
  value: string | number | null;
  type?: 'text' | 'number' | 'date' | 'password' | 'select' | 'multi';
  options?: { value: string | number; label: string }[];
};

type TabId =
  | 'departments'
  | 'programs'
  | 'years'
  | 'tracks'
  | 'groups'
  | 'modules'
  | 'rooms'
  | 'staff';

async function submit(path: string, payload: Record<string, unknown>) {
  return api.post(path, payload);
}

const inputClass =
  'min-w-0 w-full rounded-xl border border-[var(--color-line)] bg-white px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-sea)] focus:ring-2 focus:ring-[var(--color-sea)]/20';

const LIST_LIMIT = 4;

export default function AcademicReferencesPage() {
  const client = useQueryClient();
  const [error, setError] = useState('');
  const [tab, setTab] = useState<TabId>('departments');
  const [showForm, setShowForm] = useState(false);
  const [moduleProgramId, setModuleProgramId] = useState<number | ''>('');

  const references = useQuery({
    queryKey: ['admin-academic-references'],
    queryFn: async () => (await api.get<References>('/api/admin/references')).data,
  });
  const staff = useQuery({
    queryKey: ['admin-staff'],
    queryFn: async () => (await api.get<{ data: StaffAccount[] }>('/api/admin/staff')).data.data,
  });
  const resources = useQuery({
    queryKey: ['admin-resources'],
    queryFn: async () => (await api.get<Resources>('/api/admin/references/resources')).data,
  });
  const create = useMutation({
    mutationFn: ({ path, payload }: { path: string; payload: Record<string, unknown> }) => submit(path, payload),
    onSuccess: async () => {
      setError('');
      setShowForm(false);
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin-academic-references'] }),
        client.invalidateQueries({ queryKey: ['admin-staff'] }),
        client.invalidateQueries({ queryKey: ['admin-resources'] }),
      ]);
    },
    onError: (e: unknown) => {
      const response = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response
        ?.data;
      setError(Object.values(response?.errors ?? {}).flat()[0] ?? response?.message ?? 'Enregistrement impossible.');
    },
  });

  const toggle = useMutation({
    mutationFn: ({ path, active }: { path: string; active: boolean }) => api.patch(path, { active }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin-academic-references'] }),
        client.invalidateQueries({ queryKey: ['admin-staff'] }),
        client.invalidateQueries({ queryKey: ['admin-resources'] }),
      ]);
    },
    onError: () => setError('La modification du statut a échoué.'),
  });

  const edit = useMutation({
    mutationFn: ({
      path,
      payload,
      method = 'patch',
    }: {
      path: string;
      payload: Record<string, unknown>;
      method?: 'patch' | 'put' | 'post';
    }) => api[method](path, payload),
    onSuccess: async () => {
      setError('');
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin-academic-references'] }),
        client.invalidateQueries({ queryKey: ['admin-staff'] }),
        client.invalidateQueries({ queryKey: ['admin-resources'] }),
      ]);
    },
    onError: (e: unknown) => {
      const response = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response
        ?.data;
      setError(Object.values(response?.errors ?? {}).flat()[0] ?? response?.message ?? 'Modification impossible.');
    },
  });

  const data = references.data;
  const activePrograms = useMemo(() => data?.programs.filter((item) => item.active) ?? [], [data?.programs]);
  const activeYears = useMemo(() => data?.academic_years.filter((item) => item.active) ?? [], [data?.academic_years]);

  function handle(event: FormEvent<HTMLFormElement>, path: string, values: (form: FormData) => Record<string, unknown>) {
    event.preventDefault();
    const form = event.currentTarget;
    create.mutate({ path, payload: values(new FormData(form)) }, { onSuccess: () => form.reset() });
  }

  function changeTab(id: TabId) {
    setTab(id);
    setShowForm(false);
  }

  const selectedModuleProgramId = moduleProgramId || data?.programs[0]?.id || '';
  const moduleTrackIds = new Set(
    (data?.annual_tracks ?? [])
      .filter((track) => track.program_id === selectedModuleProgramId)
      .map((track) => track.id),
  );
  const visibleModules = (resources.data?.modules ?? []).filter((module) =>
    module.annual_tracks.some((track) => moduleTrackIds.has(track.id)),
  );

  const counts: Record<TabId, number> = {
    departments: data?.departments.length ?? 0,
    programs: data?.programs.length ?? 0,
    years: data?.academic_years.length ?? 0,
    tracks: data?.annual_tracks.length ?? 0,
    groups: resources.data?.groups.length ?? 0,
    modules: visibleModules.length,
    rooms: resources.data?.rooms.length ?? 0,
    staff: staff.data?.length ?? 0,
  };

  const tabLabels: Record<TabId, string> = {
    departments: 'Départements',
    programs: 'Filières',
    years: 'Années',
    tracks: 'Parcours',
    groups: 'Groupes',
    modules: 'Modules',
    rooms: 'Salles',
    staff: 'Personnel',
  };

  return (
    <div>
      <PageHeader
        title="Référentiels"
        countLabel={
          tab === 'groups'
            ? `${counts.groups} groupes`
            : tab === 'modules'
              ? `${counts.modules} module${counts.modules > 1 ? 's' : ''}`
              : `${counts[tab]} ${tabLabels[tab].toLowerCase()} · aperçu limité, déployez pour tout voir.`
        }
        description="Départements, filières, années, parcours, groupes, modules, salles et personnel."
        actions={
          <Button type="button" onClick={() => setShowForm((value) => !value)}>
            {showForm ? 'Fermer le formulaire' : 'Ajouter'}
          </Button>
        }
      />

      <div className="mt-6">
        <FilterTabs
          tabs={[
            { id: 'departments', label: 'Départements' },
            { id: 'programs', label: 'Filières' },
            { id: 'years', label: 'Années' },
            { id: 'tracks', label: 'Parcours' },
            { id: 'groups', label: 'Groupes' },
            { id: 'modules', label: 'Modules' },
            { id: 'rooms', label: 'Salles' },
            { id: 'staff', label: 'Personnel' },
          ]}
          value={tab}
          onChange={changeTab}
        />
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {references.isPending && <p className="mt-6 text-sm text-slate-400">Chargement des référentiels…</p>}
      {references.isError && (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">
          Impossible de charger les référentiels. Vérifiez votre session administrateur.
        </p>
      )}

      {data && (
        <div className="surface mt-6 rounded-2xl p-5">
          {tab === 'departments' && (
            <>
              {showForm && (
                <form
                  className="mb-5 flex flex-wrap gap-2"
                  onSubmit={(e) => handle(e, '/api/admin/references/departments', (f) => ({ name: f.get('name') }))}
                >
                  <input className={`${inputClass} flex-1`} name="name" required placeholder="Nom du département" aria-label="Nom du département" />
                  <Button type="submit" disabled={create.isPending}>
                    Ajouter
                  </Button>
                </form>
              )}
              <CollapsibleList
                items={data.departments}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucun département."
                renderItem={(item) => (
                  <Row
                    title={item.name}
                    actions={
                      <>
                        <EditButton
                          title="Modifier le département"
                          fields={[{ name: 'name', label: 'Nom', value: item.name }]}
                          busy={edit.isPending}
                          onSave={(payload) => edit.mutate({ path: `/api/admin/references/departments/${item.id}`, payload })}
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() => toggle.mutate({ path: `/api/admin/references/departments/${item.id}`, active: !item.active })}
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

          {tab === 'programs' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_1.5fr_auto]"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/references/programs', (f) => ({
                      department_id: Number(f.get('department_id')),
                      code: f.get('code'),
                      name: f.get('name'),
                    }))
                  }
                >
                  <select className={inputClass} name="department_id" required aria-label="Département">
                    {data.departments.filter((x) => x.active).map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                  <input className={inputClass} name="code" required placeholder="Code" aria-label="Code de la filière" />
                  <input className={inputClass} name="name" required placeholder="Nom de la filière" aria-label="Nom de la filière" />
                  <Button type="submit" disabled={create.isPending || !data.departments.some((x) => x.active)}>
                    Ajouter
                  </Button>
                </form>
              )}
              <CollapsibleList
                items={data.programs}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucune filière."
                renderItem={(item) => (
                  <Row
                    title={
                      <>
                        <strong>{item.code}</strong> · {item.name}
                      </>
                    }
                    subtitle={item.department.name}
                    actions={
                      <>
                        <EditButton
                          title="Modifier la filière"
                          fields={[
                            {
                              name: 'department_id',
                              label: 'Département',
                              value: item.department_id,
                              type: 'select',
                              options: data.departments.map((x) => ({ value: x.id, label: x.name })),
                            },
                            { name: 'code', label: 'Code', value: item.code },
                            { name: 'name', label: 'Nom', value: item.name },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) => edit.mutate({ path: `/api/admin/references/programs/${item.id}`, payload })}
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() => toggle.mutate({ path: `/api/admin/references/programs/${item.id}`, active: !item.active })}
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

          {tab === 'years' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/references/academic-years', (f) => ({
                      label: f.get('label'),
                      starts_on: f.get('starts_on') || null,
                      ends_on: f.get('ends_on') || null,
                    }))
                  }
                >
                  <input className={inputClass} name="label" required placeholder="2026-2027" aria-label="Libellé de l’année" />
                  <input className={inputClass} type="date" name="starts_on" aria-label="Date de début" />
                  <input className={inputClass} type="date" name="ends_on" aria-label="Date de fin" />
                  <Button type="submit" disabled={create.isPending}>
                    Ajouter
                  </Button>
                </form>
              )}
              <CollapsibleList
                items={data.academic_years}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucune année universitaire."
                renderItem={(item) => (
                  <Row
                    title={item.label}
                    subtitle={`${item.starts_on ?? 'Dates à préciser'}${item.ends_on ? ` — ${item.ends_on}` : ''}`}
                    actions={
                      <>
                        <EditButton
                          title="Modifier l’année"
                          fields={[
                            { name: 'label', label: 'Libellé', value: item.label },
                            { name: 'starts_on', label: 'Date de début', value: item.starts_on, type: 'date' },
                            { name: 'ends_on', label: 'Date de fin', value: item.ends_on, type: 'date' },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) =>
                            edit.mutate({ path: `/api/admin/references/academic-years/${item.id}`, payload })
                          }
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() =>
                            toggle.mutate({ path: `/api/admin/references/academic-years/${item.id}`, active: !item.active })
                          }
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

          {tab === 'tracks' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/references/annual-tracks', (f) => ({
                      program_id: Number(f.get('program_id')),
                      academic_year_id: Number(f.get('academic_year_id')),
                      semester: Number(f.get('semester')),
                      regime: f.get('regime'),
                    }))
                  }
                >
                  <select className={inputClass} name="program_id" required aria-label="Filière">
                    {activePrograms.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.code} · {x.name}
                      </option>
                    ))}
                  </select>
                  <select className={inputClass} name="academic_year_id" required aria-label="Année universitaire">
                    {activeYears.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                  <select className={inputClass} name="semester" aria-label="Semestre">
                    {[1, 2, 3, 4, 5, 6].map((x) => (
                      <option key={x} value={x}>
                        Semestre {x}
                      </option>
                    ))}
                  </select>
                  <select className={inputClass} name="regime" aria-label="Régime">
                    <option value="initial">Formation initiale</option>
                    <option value="arranged">Temps aménagé</option>
                  </select>
                  <Button
                    type="submit"
                    className="sm:col-span-2"
                    disabled={create.isPending || !activePrograms.length || !activeYears.length}
                  >
                    Ajouter le parcours
                  </Button>
                </form>
              )}
              <CollapsibleList
                items={data.annual_tracks}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucun parcours annuel."
                renderItem={(item) => (
                  <Row
                    title={
                      <>
                        <strong>{item.program.code}</strong> · S{item.semester} · {item.academic_year.label}
                      </>
                    }
                    subtitle={item.regime === 'initial' ? 'Formation initiale' : 'Temps aménagé'}
                    actions={
                      <>
                        <EditButton
                          title="Modifier le parcours annuel"
                          fields={[
                            {
                              name: 'program_id',
                              label: 'Filière',
                              value: item.program_id,
                              type: 'select',
                              options: data.programs.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })),
                            },
                            {
                              name: 'academic_year_id',
                              label: 'Année',
                              value: item.academic_year_id,
                              type: 'select',
                              options: data.academic_years.map((x) => ({ value: x.id, label: x.label })),
                            },
                            {
                              name: 'semester',
                              label: 'Semestre',
                              value: item.semester,
                              type: 'select',
                              options: [1, 2, 3, 4, 5, 6].map((x) => ({ value: x, label: `Semestre ${x}` })),
                            },
                            {
                              name: 'regime',
                              label: 'Régime',
                              value: item.regime,
                              type: 'select',
                              options: [
                                { value: 'initial', label: 'Formation initiale' },
                                { value: 'arranged', label: 'Temps aménagé' },
                              ],
                            },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) =>
                            edit.mutate({ path: `/api/admin/references/annual-tracks/${item.id}`, payload })
                          }
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() =>
                            toggle.mutate({ path: `/api/admin/references/annual-tracks/${item.id}`, active: !item.active })
                          }
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

          {tab === 'groups' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/references/groups', (f) => ({
                      annual_track_id: Number(f.get('annual_track_id')),
                      parent_id: f.get('parent_id') ? Number(f.get('parent_id')) : null,
                      name: f.get('name'),
                      kind: f.get('kind'),
                      size: f.get('size') ? Number(f.get('size')) : null,
                    }))
                  }
                >
                  <select className={inputClass} name="annual_track_id" required aria-label="Parcours annuel">
                    {data.annual_tracks
                      .filter((x) => x.active)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.program.code} · S{x.semester} · {x.academic_year.label}
                        </option>
                      ))}
                  </select>
                  <select className={inputClass} name="parent_id" aria-label="Groupe parent">
                    <option value="">Sans parent (promotion)</option>
                    {flattenGroupTree(
                      (resources.data?.groups ?? []).filter((x) => x.active),
                      data.annual_tracks.map((track) => track.id),
                    ).map(({ group: x }) => (
                      <option key={x.id} value={x.id}>
                        {[groupTitle(x.name, x.kind), groupTrackLabel(x.annual_track_id, data.annual_tracks)]
                          .filter(Boolean)
                          .join(' · ')}
                      </option>
                    ))}
                  </select>
                  <input className={inputClass} name="name" required placeholder="Nom du groupe" aria-label="Nom du groupe" />
                  <select className={inputClass} name="kind" aria-label="Type">
                    <option value="promotion">Promotion</option>
                    <option value="section">Section</option>
                    <option value="td">TD</option>
                    <option value="tp">TP</option>
                  </select>
                  <input className={inputClass} name="size" type="number" min="0" placeholder="Effectif facultatif" aria-label="Effectif" />
                  <Button type="submit" disabled={create.isPending || !data.annual_tracks.some((x) => x.active)}>
                    Ajouter
                  </Button>
                </form>
              )}
              {(resources.data?.groups ?? []).length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-slate-400">
                  Aucun groupe.
                </p>
              ) : (
                <div className="space-y-5">
                  {data.annual_tracks.map((track) => {
                    const rows = flattenGroupTree(
                      (resources.data?.groups ?? []).filter((group) => group.annual_track_id === track.id),
                      [track.id],
                    );
                    if (rows.length === 0) return null;
                    return (
                      <section key={track.id}>
                        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {trackLabel(track.program.code, track.semester)}
                          {track.regime === 'arranged' ? ' · Temps aménagé' : ' · Formation initiale'}
                        </h2>
                        <ul className="mt-2 divide-y divide-[var(--color-line)]">
                          {rows.map(({ group: item, depth }) => (
                            <li key={item.id}>
                  <Row
                    style={{ paddingLeft: `${depth * 16}px` }}
                    title={groupTitle(item.name, item.kind)}
                    subtitle={groupSubtitle({
                      kind: item.kind,
                      parentName: item.parent?.name,
                      size: item.size,
                      includeParent: depth === 0,
                    })}
                    actions={
                      <>
                        <EditButton
                          title="Modifier le groupe"
                          fields={[
                            {
                              name: 'annual_track_id',
                              label: 'Parcours annuel',
                              value: item.annual_track_id,
                              type: 'select',
                              options: data.annual_tracks.map((x) => ({
                                value: x.id,
                                label: `${x.program.code} · S${x.semester} · ${x.academic_year.label}`,
                              })),
                            },
                            {
                              name: 'parent_id',
                              label: 'Groupe parent (laisser vide pour aucun)',
                              value: item.parent_id,
                              type: 'select',
                              options: [
                                { value: '', label: 'Aucun parent' },
                                ...flattenGroupTree(
                                  (resources.data?.groups ?? []).filter((x) => x.id !== item.id),
                                  data.annual_tracks.map((track) => track.id),
                                ).map(({ group: x }) => ({
                                  value: x.id,
                                  label: [groupTitle(x.name, x.kind), groupTrackLabel(x.annual_track_id, data.annual_tracks)]
                                    .filter(Boolean)
                                    .join(' · '),
                                })),
                              ],
                            },
                            { name: 'name', label: 'Nom', value: item.name },
                            {
                              name: 'kind',
                              label: 'Type',
                              value: item.kind,
                              type: 'select',
                              options: [
                                { value: 'promotion', label: 'Promotion' },
                                { value: 'section', label: 'Section' },
                                { value: 'td', label: 'TD' },
                                { value: 'tp', label: 'TP' },
                              ],
                            },
                            { name: 'size', label: 'Effectif', value: item.size, type: 'number' },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) => edit.mutate({ path: `/api/admin/references/groups/${item.id}`, payload })}
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() => toggle.mutate({ path: `/api/admin/references/groups/${item.id}`, active: !item.active })}
                        />
                      </>
                    }
                  />
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'modules' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/references/modules', (f) => ({
                      code: f.get('code') || null,
                      title: f.get('title'),
                      annual_track_ids: f.getAll('annual_track_ids').map(Number),
                      teacher_ids: f.getAll('teacher_ids').map(Number),
                    }))
                  }
                >
                  <input className={inputClass} name="code" placeholder="Code facultatif" aria-label="Code du module" />
                  <input className={inputClass} name="title" required placeholder="Intitulé du module" aria-label="Intitulé du module" />
                  <select className={inputClass} name="annual_track_ids" multiple size={3} aria-label="Parcours associés">
                    {data.annual_tracks.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.program.code} · S{x.semester} · {x.academic_year.label}
                      </option>
                    ))}
                  </select>
                  <select className={inputClass} name="teacher_ids" multiple size={4} aria-label="Enseignants affectés">
                    {(staff.data ?? [])
                      .filter((person) => person.active && person.roles.some((role) => role.role === 'teacher'))
                      .map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                  </select>
                  <Button type="submit" disabled={create.isPending}>
                    Ajouter
                  </Button>
                </form>
              )}
              <label className="mb-4 block max-w-md space-y-1.5">
                <span className="text-sm font-medium text-[var(--color-ink-soft)]">Filière</span>
                <select
                  className={inputClass}
                  aria-label="Filière des modules"
                  value={selectedModuleProgramId}
                  onChange={(event) => setModuleProgramId(event.target.value ? Number(event.target.value) : '')}
                >
                  {data.programs.map((program) => (
                    <option key={program.id} value={program.id}>
                      {program.code} · {program.name}
                    </option>
                  ))}
                </select>
              </label>
              <CollapsibleList
                items={visibleModules}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucun module pour cette filière."
                renderItem={(item) => (
                  <Row
                    title={item.title}
                    subtitle={[
                      moduleSubtitle({
                        code: item.code,
                        trackLabels: item.annual_tracks
                          .map((linked) => data.annual_tracks.find((track) => track.id === linked.id))
                          .filter((track): track is NonNullable<typeof track> => Boolean(track))
                          .map((track) => trackLabel(track.program.code, track.semester)),
                      }),
                      (item.teachers ?? []).length > 0
                        ? (item.teachers ?? []).map((teacher) => teacher.name).join(', ')
                        : 'aucun enseignant affecté',
                    ].join(' · ')}
                    actions={
                      <>
                        <EditButton
                          title="Modifier le module"
                          fields={[
                            { name: 'code', label: 'Code facultatif', value: item.code },
                            { name: 'title', label: 'Intitulé', value: item.title },
                            {
                              name: 'annual_track_ids',
                              label: 'Parcours associés',
                              value: item.annual_tracks.map((x) => x.id).join(','),
                              type: 'multi',
                              options: data.annual_tracks.map((x) => ({
                                value: x.id,
                                label: `${x.program.code} · S${x.semester} · ${x.academic_year.label}`,
                              })),
                            },
                            {
                              name: 'teacher_ids',
                              label: 'Enseignants affectés',
                              value: (item.teachers ?? []).map((teacher) => teacher.id).join(','),
                              type: 'multi',
                              options: (staff.data ?? [])
                                .filter((person) => person.active && person.roles.some((role) => role.role === 'teacher'))
                                .map((person) => ({ value: person.id, label: person.name })),
                            },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) => edit.mutate({ path: `/api/admin/references/modules/${item.id}`, payload })}
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() => toggle.mutate({ path: `/api/admin/references/modules/${item.id}`, active: !item.active })}
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

          {tab === 'rooms' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/references/rooms', (f) => ({
                      name: f.get('name'),
                      building: f.get('building') || null,
                      capacity: Number(f.get('capacity')),
                      type: f.get('type'),
                    }))
                  }
                >
                  <input className={inputClass} name="name" required placeholder="Nom de la salle" aria-label="Nom de la salle" />
                  <input className={inputClass} name="building" placeholder="Bâtiment (facultatif)" aria-label="Bâtiment" />
                  <input className={inputClass} name="capacity" type="number" min="0" required placeholder="Capacité" aria-label="Capacité" />
                  <select className={inputClass} name="type" aria-label="Type de salle">
                    <option value="amphi">Amphithéâtre</option>
                    <option value="classroom">Salle</option>
                    <option value="computer">Informatique</option>
                    <option value="lab">Laboratoire</option>
                  </select>
                  <Button type="submit" className="sm:col-span-2" disabled={create.isPending}>
                    Ajouter
                  </Button>
                </form>
              )}
              <CollapsibleList
                items={resources.data?.rooms ?? []}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucune salle."
                renderItem={(item) => (
                  <Row
                    title={`${item.name} · ${item.capacity} places`}
                    subtitle={`${item.building ?? 'Bâtiment non précisé'} · ${roomTypeLabel(item.type)}`}
                    actions={
                      <>
                        <EditButton
                          title="Modifier la salle"
                          fields={[
                            { name: 'name', label: 'Nom', value: item.name },
                            { name: 'building', label: 'Bâtiment', value: item.building },
                            { name: 'capacity', label: 'Capacité', value: item.capacity, type: 'number' },
                            {
                              name: 'type',
                              label: 'Type de salle',
                              value: item.type,
                              type: 'select',
                              options: [
                                { value: 'amphi', label: 'Amphithéâtre' },
                                { value: 'classroom', label: 'Salle' },
                                { value: 'computer', label: 'Informatique' },
                                { value: 'lab', label: 'Laboratoire' },
                              ],
                            },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) => edit.mutate({ path: `/api/admin/references/rooms/${item.id}`, payload })}
                        />
                        <StatusButton
                          active={item.active}
                          busy={toggle.isPending}
                          onClick={() => toggle.mutate({ path: `/api/admin/references/rooms/${item.id}`, active: !item.active })}
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

          {tab === 'staff' && (
            <>
              {showForm && (
                <form
                  className="mb-5 grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) =>
                    handle(e, '/api/admin/staff', (f) => ({
                      name: f.get('name'),
                      email: f.get('email'),
                      password: f.get('password'),
                      role: f.get('role'),
                      department_id: f.get('department_id') ? Number(f.get('department_id')) : null,
                    }))
                  }
                >
                  <input className={inputClass} name="name" required placeholder="Nom complet" aria-label="Nom complet" />
                  <input className={inputClass} name="email" type="email" required placeholder="nom@uiz.ac.ma" aria-label="Adresse e-mail" />
                  <input
                    className={inputClass}
                    name="password"
                    type="password"
                    minLength={12}
                    required
                    placeholder="Mot de passe initial (12 caractères minimum)"
                    aria-label="Mot de passe initial"
                  />
                  <select className={inputClass} name="role" aria-label="Rôle">
                    <option value="teacher">Enseignant</option>
                    <option value="coordinator">Coordinateur</option>
                  </select>
                  <select className={inputClass} name="department_id" aria-label="Département (coordinateur)">
                    <option value="">Aucun département</option>
                    {data.departments.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" disabled={create.isPending}>
                    Créer le compte
                  </Button>
                </form>
              )}
              <CollapsibleList
                items={staff.data ?? []}
                limit={LIST_LIMIT}
                getKey={(item) => item.id}
                empty="Aucun compte personnel."
                renderItem={(person) => (
                  <Row
                    title={`${person.name} · ${person.email}`}
                    subtitle={person.roles
                      .map((role) =>
                        role.role === 'coordinator'
                          ? `Coordinateur · ${role.department_name ?? 'sans département'}`
                          : 'Enseignant',
                      )
                      .join(', ')}
                    actions={
                      <>
                        <EditButton
                          title="Modifier le compte"
                          fields={[
                            { name: 'name', label: 'Nom complet', value: person.name },
                            { name: 'email', label: 'Adresse e-mail', value: person.email },
                            { name: 'password', label: 'Nouveau mot de passe (facultatif)', value: '', type: 'password' },
                            {
                              name: 'role',
                              label: 'Rôle',
                              value: person.roles.find((role) => ['teacher', 'coordinator'].includes(role.role))?.role ?? 'teacher',
                              type: 'select',
                              options: [
                                { value: 'teacher', label: 'Enseignant' },
                                { value: 'coordinator', label: 'Coordinateur' },
                              ],
                            },
                            {
                              name: 'department_id',
                              label: 'Département',
                              value:
                                person.roles.find((role) => ['teacher', 'coordinator'].includes(role.role))?.department_id ?? '',
                              type: 'select',
                              options: [
                                { value: '', label: 'Aucun département' },
                                ...data.departments.map((x) => ({ value: x.id, label: x.name })),
                              ],
                            },
                          ]}
                          busy={edit.isPending}
                          onSave={(payload) => edit.mutate({ path: `/api/admin/staff/${person.id}`, payload })}
                        />
                        <StatusButton
                          active={person.active}
                          busy={toggle.isPending}
                          onClick={() => toggle.mutate({ path: `/api/admin/staff/${person.id}`, active: !person.active })}
                        />
                      </>
                    }
                  />
                )}
              />
            </>
          )}

        </div>
      )}
    </div>
  );
}

function Row({
  title,
  subtitle,
  actions,
  style,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div style={style} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium text-[var(--color-ink)]">{title}</p>
        {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

function StatusButton({ active, busy, onClick }: { active: boolean; busy: boolean; onClick: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const action = active ? 'désactiver' : 'réactiver';
  return (
    <>
      <span className="inline-flex items-center gap-2">
        <StatusBadge active={active} />
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirm(true)}
          className="shrink-0 rounded-xl border border-[var(--color-line)] px-3 py-1.5 text-xs text-slate-600 hover:bg-[var(--color-sea-light)] hover:text-[var(--color-sea)]"
        >
          {active ? 'Désactiver' : 'Réactiver'}
        </button>
      </span>
      <ConfirmDialog
        open={confirm}
        title={`${active ? 'Désactiver' : 'Réactiver'} ce référentiel ?`}
        message={`Confirmer l’action : ${action}. Vous pourrez toujours changer son statut ensuite.`}
        busy={busy}
        confirmLabel={active ? 'Désactiver' : 'Réactiver'}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          onClick();
          setConfirm(false);
        }}
      />
    </>
  );
}

function groupTrackLabel(trackId: number, tracks: AnnualTrack[]): string | null {
  const track = tracks.find((item) => item.id === trackId);
  return track ? trackLabel(track.program.code, track.semester) : null;
}

function EditButton({
  title,
  fields,
  busy,
  onSave,
}: {
  title: string;
  fields: EditField[];
  busy: boolean;
  onSave: (payload: Record<string, unknown>) => void;
}) {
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

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-[var(--color-line)] px-3 py-1.5 text-xs text-slate-600 hover:bg-[var(--color-sea-light)] hover:text-[var(--color-sea)]"
      >
        Modifier
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <form onSubmit={save} className="surface-elevated w-full max-w-lg space-y-3 rounded-2xl p-6" aria-label={title}>
            <h2 className="text-lg font-semibold text-[var(--color-ink)]">{title}</h2>
            {fields.map((field) => (
              <FormField key={field.name} label={field.label}>
                {field.type === 'select' || field.type === 'multi' ? (
                  <select
                    className={`${inputClass} mt-1 w-full`}
                    name={field.name}
                    defaultValue={
                      field.type === 'multi'
                        ? String(field.value ?? '')
                            .split(',')
                            .filter(Boolean)
                        : String(field.value ?? '')
                    }
                    multiple={field.type === 'multi'}
                    size={field.type === 'multi' ? 4 : undefined}
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={`${inputClass} mt-1 w-full`}
                    name={field.name}
                    type={field.type ?? 'text'}
                    defaultValue={field.value ?? ''}
                    min={field.type === 'number' ? 0 : undefined}
                    minLength={field.type === 'password' ? 12 : undefined}
                  />
                )}
              </FormField>
            ))}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={busy}>
                Enregistrer
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

