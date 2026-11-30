import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Field';

type Period = {
  id: string;
  type: 'ds' | 'retake' | 'defense';
  label: string;
  start_date: string;
  end_date: string;
  department_id: number | null;
  department: string | null;
};

type Department = { id: number; name: string };

function apiError(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data;
  return Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? fallback;
}

export default function PeriodsPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;
  const coordinatorDepartmentId = user?.roles.find((role) => role.role === 'coordinator')?.department_id ?? null;
  const departmentName = user?.roles.find((role) => role.role === 'coordinator')?.department_name ?? 'Mon département';
  const [error, setError] = useState<string | null>(null);

  const periods = useQuery({
    queryKey: ['calendar-periods'],
    queryFn: async () => (await api.get<{ data: Period[] }>('/api/calendar-periods')).data.data,
  });

  const departments = useQuery({
    queryKey: ['admin-departments-for-periods'],
    enabled: isAdmin,
    queryFn: async () => (await api.get<{ departments: Department[] }>('/api/admin/references')).data.departments,
  });

  const create = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/api/calendar-periods', payload),
    onSuccess: async () => {
      setError(null);
      await client.invalidateQueries({ queryKey: ['calendar-periods'] });
    },
    onError: (err) => setError(apiError(err, 'Création impossible.')),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/calendar-periods/${id}`),
    onSuccess: async () => {
      setError(null);
      await client.invalidateQueries({ queryKey: ['calendar-periods'] });
    },
    onError: (err) => setError(apiError(err, 'Suppression impossible.')),
  });

  const visible = useMemo(() => periods.data ?? [], [periods.data]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const type = String(form.get('type')) as Period['type'];
    if (!isAdmin && type !== 'defense') return;

    const payload: Record<string, unknown> = {
      type,
      label: String(form.get('label')),
      start_date: String(form.get('start')),
      end_date: String(form.get('end')),
    };

    if (type === 'defense') {
      payload.department_id = isAdmin ? Number(form.get('department_id')) : coordinatorDepartmentId;
    }

    create.mutate(payload, { onSuccess: () => e.currentTarget.reset() });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isCoordinator ? 'Espace coordinateur' : 'Calendrier'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">
        {isCoordinator ? 'Soutenances' : 'Périodes'}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {isAdmin
          ? 'DS et rattrapages (école) + soutenances.'
          : `Réservez la période de soutenances de ${departmentName}.`}
      </p>

      <form className="surface mt-6 grid gap-3 rounded-2xl p-5 sm:grid-cols-2" onSubmit={onSubmit}>
        <Field label="Type">
          <Select name="type" defaultValue={isAdmin ? 'ds' : 'defense'}>
            {isAdmin && <option value="ds">DS</option>}
            {isAdmin && <option value="retake">Rattrapage</option>}
            <option value="defense">Soutenance</option>
          </Select>
        </Field>
        <Field label="Libellé">
          <Input name="label" required placeholder={isCoordinator ? `Soutenances ${departmentName}` : 'Semaine de DS S5'} />
        </Field>
        <Field label="Début">
          <Input name="start" type="date" required />
        </Field>
        <Field label="Fin">
          <Input name="end" type="date" required />
        </Field>
        {isAdmin ? (
          <Field label="Département (soutenances)">
            <Select name="department_id" defaultValue="">
              <option value="">— école (DS / rattrapage) —</option>
              {(departments.data ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label="Portée">
            <Input name="scope" value={departmentName} readOnly />
          </Field>
        )}
        <div className="flex items-end">
          <Button type="submit" className="w-full sm:w-auto" disabled={create.isPending}>
            {isCoordinator ? 'Réserver la période' : 'Ajouter'}
          </Button>
        </div>
      </form>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
      {periods.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les périodes.
        </p>
      )}

      <ul className="mt-6 space-y-3">
        {visible.map((period) => (
          <li key={period.id} className="surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={period.type === 'ds' ? 'warn' : period.type === 'retake' ? 'sea' : 'neutral'}>
                  {period.type === 'ds' ? 'DS' : period.type === 'retake' ? 'Rattrapage' : 'Soutenance'}
                </Badge>
                <span className="font-medium">{period.label}</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {period.start_date} → {period.end_date} · {period.department ?? 'École'}
              </p>
            </div>
            <Button type="button" variant="danger" className="!py-2" disabled={remove.isPending} onClick={() => remove.mutate(period.id)}>
              Supprimer
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
