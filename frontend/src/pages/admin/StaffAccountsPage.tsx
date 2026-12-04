import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import FilterTabs from '../../components/ui/FilterTabs';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import StatusDot from '../../components/ui/StatusDot';
import { IconSettings } from '../../components/ui/NavIcons';

type ApiStaff = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  roles: { role: string; department_id: number | null; department_name: string | null }[];
};

type ApiDepartment = { id: number; name: string };

type StaffRow = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  role: 'teacher' | 'coordinator';
  department_id: number | null;
  department_name: string | null;
};

type TabId = 'all' | 'active' | 'inactive' | 'coordinator' | 'teacher';

const PAGE_SIZE = 6;

function toRow(person: ApiStaff): StaffRow {
  const assignment = person.roles.find((r) => r.role === 'teacher' || r.role === 'coordinator');
  return {
    id: person.id,
    name: person.name,
    email: person.email,
    active: person.active,
    role: (assignment?.role as 'teacher' | 'coordinator') ?? 'teacher',
    department_id: assignment?.department_id ?? null,
    department_name: assignment?.department_name ?? null,
  };
}

function avatarTone(name: string) {
  const hues = ['#2f6bff', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6'];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash + name.charCodeAt(i) * (i + 1)) % hues.length;
  return hues[hash];
}

export default function StaffAccountsPage() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<'teacher' | 'coordinator'>('teacher');
  const [tab, setTab] = useState<TabId>('all');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

  const query = useQuery({
    queryKey: ['admin-staff'],
    queryFn: async () => (await api.get<{ data: ApiStaff[] }>('/api/admin/staff')).data.data,
    retry: false,
  });

  const departmentsQuery = useQuery({
    queryKey: ['admin-departments'],
    queryFn: async () => (await api.get<{ departments: ApiDepartment[] }>('/api/admin/references')).data.departments,
    retry: false,
  });

  const rows = (query.data ?? []).map(toRow);
  const departmentOptions = departmentsQuery.data ?? [];

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (tab === 'active') return row.active;
      if (tab === 'inactive') return !row.active;
      if (tab === 'coordinator') return row.role === 'coordinator';
      if (tab === 'teacher') return row.role === 'teacher';
      return true;
    });
  }, [rows, tab]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const apiCreate = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/api/admin/staff', payload),
    onSuccess: async () => {
      setError(null);
      setShowForm(false);
      await client.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: (e: unknown) => {
      const data = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response
        ?.data;
      setError(Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? 'Création impossible.');
    },
  });

  const apiPatch = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
      api.patch(`/api/admin/staff/${id}`, payload),
    onSuccess: async () => {
      setError(null);
      setEditing(null);
      setShowForm(false);
      await client.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: () => setError('Modification impossible.'),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') || '').trim().toLowerCase();
    if (!email.endsWith('@uiz.ac.ma') && !email.endsWith('@univ.local')) {
      setError('L’e-mail doit se terminer par @uiz.ac.ma (ou @univ.local pour l’admin seed).');
      return;
    }

    const departmentId = form.get('department_id') ? Number(form.get('department_id')) : null;
    const selectedRole = String(form.get('role')) as 'teacher' | 'coordinator';

    if (selectedRole === 'coordinator' && !departmentId) {
      setError('Un coordinateur doit être rattaché à un département.');
      return;
    }

    const payload = {
      name: String(form.get('name')),
      email,
      password: String(form.get('password') || ''),
      role: selectedRole,
      department_id: departmentId,
    };

    if (editing) {
      apiPatch.mutate({
        id: editing.id,
        payload: {
          name: payload.name,
          email: payload.email,
          ...(payload.password ? { password: payload.password } : {}),
          role: payload.role,
          department_id: payload.department_id,
        },
      });
      return;
    }

    if (!payload.password) {
      setError('Le mot de passe est obligatoire à la création.');
      return;
    }
    apiCreate.mutate(payload, { onSuccess: () => e.currentTarget.reset() });
  }

  function toggleActive(account: StaffRow) {
    apiPatch.mutate({ id: account.id, payload: { active: !account.active } });
  }

  return (
    <div>
      <PageHeader
        title="Comptes"
        countLabel={`${filtered.length} compte${filtered.length > 1 ? 's' : ''} trouvé${filtered.length > 1 ? 's' : ''}.`}
        description="Créer, modifier, désactiver ou réactiver. Domaine exigé : @uiz.ac.ma."
        actions={
          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setRole('teacher');
              setShowForm((v) => !v);
            }}
          >
            {showForm && !editing ? 'Fermer' : 'Nouveau compte'}
          </Button>
        }
      />

      <div className="mt-6">
        <FilterTabs
          tabs={[
            { id: 'all', label: 'Tous' },
            { id: 'active', label: 'Actifs' },
            { id: 'inactive', label: 'Désactivés' },
            { id: 'coordinator', label: 'Coordinateurs' },
            { id: 'teacher', label: 'Enseignants' },
          ]}
          value={tab}
          onChange={(id) => {
            setTab(id);
            setPage(1);
          }}
        />
      </div>

      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les comptes. Vérifiez que l’API est démarrée et que vous êtes connecté en administrateur.
        </p>
      )}

      {(showForm || editing) && (
        <form
          className="surface mt-6 space-y-4 rounded-2xl p-5"
          onSubmit={onSubmit}
          key={editing?.id ?? 'new'}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{editing ? 'Modifier le compte' : 'Nouveau compte'}</h2>
            {editing && (
              <button
                type="button"
                className="text-sm text-slate-400 hover:text-[var(--color-sea)]"
                onClick={() => {
                  setEditing(null);
                  setShowForm(false);
                }}
              >
                Annuler
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom complet">
              <Input name="name" required defaultValue={editing?.name} />
            </Field>
            <Field label="E-mail">
              <Input name="email" type="email" required defaultValue={editing?.email} placeholder="prenom.nom@uiz.ac.ma" />
            </Field>
            <Field label={editing ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe provisoire'}>
              <Input name="password" type="password" required={!editing} minLength={8} />
            </Field>
            <Field label="Rôle">
              <Select
                name="role"
                value={editing?.role ?? role}
                onChange={(e) => setRole(e.target.value as 'teacher' | 'coordinator')}
              >
                <option value="teacher">Enseignant</option>
                <option value="coordinator">Coordinateur</option>
              </Select>
            </Field>
            <Field label="Département">
              <Select
                name="department_id"
                defaultValue={editing?.department_id ?? ''}
                required={role === 'coordinator' || editing?.role === 'coordinator'}
              >
                <option value="">—</option>
                {departmentOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {error}
            </p>
          )}
          <Button type="submit">{editing ? 'Enregistrer' : 'Créer le compte'}</Button>
        </form>
      )}

      {query.isPending ? (
        <p className="mt-8 text-sm text-slate-400">Chargement…</p>
      ) : (
        <>
          <DataTable
            rows={pageRows}
            selectedId={selectedId}
            onSelect={(row) => setSelectedId(row.id === selectedId ? null : row.id)}
            empty="Aucun compte pour ce filtre."
            columns={[
              {
                key: 'id',
                header: 'ID',
                render: (row, active) => (
                  <span className={`text-sm font-medium ${active ? 'text-white' : 'text-slate-500'}`}>#{row.id}</span>
                ),
              },
              {
                key: 'name',
                header: 'Nom',
                render: (row, active) => (
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                      style={{ background: active ? 'rgba(255,255,255,0.25)' : avatarTone(row.name) }}
                    >
                      {row.name
                        .split(/\s+/)
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </span>
                    <span className={`truncate text-sm font-semibold ${active ? 'text-white' : 'text-[var(--color-ink)]'}`}>
                      {row.name}
                    </span>
                  </div>
                ),
              },
              {
                key: 'email',
                header: 'E-mail / dép.',
                render: (row, active) => (
                  <div className={`text-sm ${active ? 'text-white/85' : 'text-slate-500'}`}>
                    <p className="truncate">{row.email}</p>
                    <p className={`truncate text-xs ${active ? 'text-white/65' : 'text-slate-400'}`}>
                      {row.department_name ?? '—'} · {row.role === 'coordinator' ? 'Coordinateur' : 'Enseignant'}
                    </p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Statut',
                render: (row, active) => (
                  <StatusDot
                    label={row.active ? 'Actif' : 'Désactivé'}
                    tone={row.active ? 'ok' : 'muted'}
                    inverted={active}
                  />
                ),
              },
              {
                key: 'action',
                header: 'Action',
                render: (row, active) => (
                  <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition ${
                        active
                          ? 'bg-white/15 text-white hover:bg-white/25'
                          : 'bg-[var(--color-foam)] text-slate-400 hover:text-[var(--color-sea)]'
                      }`}
                      aria-label="Modifier"
                      onClick={() => {
                        setEditing(row);
                        setRole(row.role);
                        setShowForm(true);
                        setSelectedId(row.id);
                      }}
                    >
                      <IconSettings className="h-4 w-4" />
                    </button>
                    <Button
                      type="button"
                      variant={active ? 'secondary' : row.active ? 'danger' : 'primary'}
                      className={`!px-3 !py-2 ${active ? '!border-white/30 !bg-white/15 !text-white hover:!bg-white/25' : ''}`}
                      onClick={() => toggleActive(row)}
                    >
                      {row.active ? 'Désactiver' : 'Réactiver'}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
          <Pagination
            page={safePage}
            pageCount={pageCount}
            total={filtered.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </>
      )}
      <p className="mt-4 text-xs text-slate-400">
        Aucun bouton de suppression — les comptes désactivés ne peuvent plus se connecter.
      </p>
    </div>
  );
}
