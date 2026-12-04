import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import FilterTabs from '../../components/ui/FilterTabs';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import StatusDot from '../../components/ui/StatusDot';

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
type TabId = 'all' | 'ds' | 'retake' | 'defense';

const PAGE_SIZE = 6;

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
  const [tab, setTab] = useState<TabId>('all');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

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
      setShowForm(false);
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
  const filtered = useMemo(() => {
    if (tab === 'all') return visible;
    return visible.filter((period) => period.type === tab);
  }, [visible, tab]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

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
    <div>
      <PageHeader
        title={isCoordinator ? 'Soutenances' : 'Périodes'}
        countLabel={`${filtered.length} période${filtered.length > 1 ? 's' : ''} trouvée${filtered.length > 1 ? 's' : ''}.`}
        description={
          isAdmin
            ? 'DS et rattrapages (école) + soutenances.'
            : `Réservez la période de soutenances de ${departmentName}.`
        }
        actions={
          <Button type="button" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Fermer' : isCoordinator ? 'Réserver' : 'Ajouter'}
          </Button>
        }
      />

      <div className="mt-6">
        <FilterTabs
          tabs={[
            { id: 'all', label: 'Toutes' },
            ...(isAdmin
              ? ([
                  { id: 'ds', label: 'DS' },
                  { id: 'retake', label: 'Rattrapages' },
                ] as const)
              : []),
            { id: 'defense', label: 'Soutenances' },
          ]}
          value={tab}
          onChange={(id) => {
            setTab(id);
            setPage(1);
          }}
        />
      </div>

      {showForm && (
        <form className="surface mt-6 grid gap-3 rounded-2xl p-5 sm:grid-cols-2" onSubmit={onSubmit}>
          <Field label="Type">
            <Select name="type" defaultValue={isAdmin ? 'ds' : 'defense'}>
              {isAdmin && <option value="ds">DS</option>}
              {isAdmin && <option value="retake">Rattrapage</option>}
              <option value="defense">Soutenance</option>
            </Select>
          </Field>
          <Field label="Libellé">
            <Input
              name="label"
              required
              placeholder={isCoordinator ? `Soutenances ${departmentName}` : 'Semaine de DS S5'}
            />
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
      )}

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

      <DataTable
        rows={pageRows}
        selectedId={selectedId}
        onSelect={(row) => setSelectedId(row.id === selectedId ? null : row.id)}
        empty="Aucune période pour ce filtre."
        columns={[
          {
            key: 'type',
            header: 'Type',
            render: (period, active) => (
              <StatusDot
                label={period.type === 'ds' ? 'DS' : period.type === 'retake' ? 'Rattrapage' : 'Soutenance'}
                tone={period.type === 'ds' ? 'pending' : period.type === 'retake' ? 'ok' : 'muted'}
                inverted={active}
              />
            ),
          },
          {
            key: 'label',
            header: 'Libellé',
            render: (period, active) => (
              <p className={`text-sm font-semibold ${active ? 'text-white' : 'text-[var(--color-ink)]'}`}>
                {period.label}
              </p>
            ),
          },
          {
            key: 'dates',
            header: 'Dates',
            render: (period, active) => (
              <span className={`text-sm ${active ? 'text-white/85' : 'text-slate-500'}`}>
                {period.start_date} → {period.end_date}
              </span>
            ),
          },
          {
            key: 'scope',
            header: 'Portée',
            render: (period, active) => (
              <span className={`text-sm ${active ? 'text-white/85' : 'text-slate-500'}`}>
                {period.department ?? 'École'}
              </span>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            render: (period, active) => (
              <div onClick={(e) => e.stopPropagation()}>
                <Button
                  type="button"
                  variant="danger"
                  className={`!py-2 ${active ? '!bg-white/20 !text-white hover:!bg-white/30' : ''}`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(period.id)}
                >
                  Supprimer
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
    </div>
  );
}
