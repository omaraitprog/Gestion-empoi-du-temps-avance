import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Field';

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

export default function StaffAccountsPage() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<'teacher' | 'coordinator'>('teacher');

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

  const apiCreate = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/api/admin/staff', payload),
    onSuccess: async () => {
      setError(null);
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
    <div className="mx-auto max-w-4xl">
      <Link to="/app" className="text-sm font-medium text-[var(--color-sea-deep)] hover:underline">
        ← Tableau de bord
      </Link>
      <p className="mt-4 text-sm font-medium text-[var(--color-sea)]">Administration</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Comptes du personnel</h1>
      <p className="mt-2 text-sm text-slate-500">
        Créer, modifier, désactiver ou réactiver. Aucune suppression physique (US-03). Domaine exigé : @uiz.ac.ma.
      </p>

      {query.isError && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les comptes. Vérifiez que l’API est démarrée et que vous êtes connecté en administrateur.
        </p>
      )}

      <form className="surface mt-6 space-y-4 rounded-2xl p-5" onSubmit={onSubmit} key={editing?.id ?? 'new'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{editing ? 'Modifier le compte' : 'Nouveau compte'}</h2>
          {editing && (
            <button type="button" className="text-sm text-slate-500 hover:underline" onClick={() => setEditing(null)}>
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

      {query.isPending && <p className="mt-6 text-sm text-slate-500">Chargement…</p>}

      <ul className="mt-6 space-y-3">
        {rows.map((person) => (
          <li key={person.id} className="surface flex flex-wrap items-start justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{person.name}</h3>
                <Badge tone={person.active ? 'success' : 'neutral'}>{person.active ? 'Actif' : 'Désactivé'}</Badge>
                <Badge tone="sea">{person.role === 'coordinator' ? 'Coordinateur' : 'Enseignant'}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {person.email}
                {person.department_name ? ` · ${person.department_name}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                className="!py-2"
                onClick={() => {
                  setEditing(person);
                  setRole(person.role);
                }}
              >
                Modifier
              </Button>
              <Button
                type="button"
                variant={person.active ? 'danger' : 'primary'}
                className="!py-2"
                onClick={() => toggleActive(person)}
              >
                {person.active ? 'Désactiver' : 'Réactiver'}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-slate-400">
        Aucun bouton de suppression — les comptes désactivés ne peuvent plus se connecter.
      </p>
    </div>
  );
}
