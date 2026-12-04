import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import Button from '../../components/ui/Button';
import { Field, Textarea } from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import FilterTabs from '../../components/ui/FilterTabs';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import StatusDot from '../../components/ui/StatusDot';
import { announcementTypeLabels } from '../../data/demo';

type ApiAnnouncement = {
  id: string;
  type: keyof typeof announcementTypeLabels;
  body: string;
  occurrence_date: string;
  status: 'proposed' | 'validated' | 'rejected';
  program: string;
  author: { id: string; name: string };
  inter_department?: boolean;
};

type TabId = 'all' | 'local' | 'inter';

const PAGE_SIZE = 6;

function apiError(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: string } } }).response?.data;
  return data?.message ?? fallback;
}

export default function AnnouncementsQueuePage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('all');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['announcements-queue'],
    queryFn: async () =>
      (await api.get<{ data: ApiAnnouncement[] }>('/api/announcements?status=proposed')).data.data,
  });

  const validate = useMutation({
    mutationFn: (id: string) => api.post(`/api/announcements/${id}/validate`),
    onSuccess: async () => {
      setError(null);
      await client.invalidateQueries({ queryKey: ['announcements-queue'] });
    },
    onError: (err) => setError(apiError(err, 'Validation impossible.')),
  });

  const reject = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment: string }) =>
      api.post(`/api/announcements/${id}/reject`, { rejection_reason: comment }),
    onSuccess: async () => {
      setError(null);
      setRejectId(null);
      setReason('');
      await client.invalidateQueries({ queryKey: ['announcements-queue'] });
    },
    onError: (err) => setError(apiError(err, 'Refus impossible.')),
  });

  const pending = useMemo(() => query.data ?? [], [query.data]);

  const filtered = useMemo(() => {
    if (tab === 'local') return pending.filter((item) => !item.inter_department);
    if (tab === 'inter') return pending.filter((item) => item.inter_department);
    return pending;
  }, [pending, tab]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function canValidate(item: ApiAnnouncement) {
    if (isAdmin) return true;
    if (item.inter_department) return false;
    return true;
  }

  return (
    <div>
      <PageHeader
        title="File des avis"
        countLabel={`${filtered.length} avis trouvé${filtered.length > 1 ? 's' : ''}.`}
        description={
          isAdmin
            ? 'Vous pouvez valider n’importe quel avis, y compris inter-départements.'
            : isCoordinator
              ? 'Les avis inter-départements sont réservés à l’administrateur.'
              : undefined
        }
      />

      <div className="mt-6">
        <FilterTabs
          tabs={[
            { id: 'all', label: 'Tous' },
            { id: 'local', label: 'Département' },
            { id: 'inter', label: 'Inter-départements' },
          ]}
          value={tab}
          onChange={(id) => {
            setTab(id);
            setPage(1);
          }}
        />
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger la file d’avis.
        </p>
      )}

      <DataTable
        rows={pageRows}
        selectedId={selectedId}
        onSelect={(row) => setSelectedId(row.id === selectedId ? null : row.id)}
        empty="Aucun avis à traiter."
        columns={[
          {
            key: 'id',
            header: 'Type',
            render: (item, active) => (
              <span className={`text-sm font-medium ${active ? 'text-white' : 'text-slate-500'}`}>
                {announcementTypeLabels[item.type]}
              </span>
            ),
          },
          {
            key: 'author',
            header: 'Auteur',
            render: (item, active) => (
              <div>
                <p className={`text-sm font-semibold ${active ? 'text-white' : 'text-[var(--color-ink)]'}`}>
                  {item.author.name}
                </p>
                <p className={`mt-0.5 text-xs ${active ? 'text-white/65' : 'text-slate-400'}`}>{item.program}</p>
              </div>
            ),
          },
          {
            key: 'body',
            header: 'Contenu',
            render: (item, active) => (
              <p className={`line-clamp-2 text-sm ${active ? 'text-white/85' : 'text-slate-500'}`}>{item.body}</p>
            ),
          },
          {
            key: 'date',
            header: 'Date',
            render: (item, active) => (
              <span className={`text-sm ${active ? 'text-white/85' : 'text-slate-500'}`}>{item.occurrence_date}</span>
            ),
          },
          {
            key: 'status',
            header: 'Statut',
            render: (item, active) => (
              <StatusDot
                label={item.inter_department ? 'Inter-dép.' : 'Proposé'}
                tone={item.inter_department ? 'danger' : 'pending'}
                inverted={active}
              />
            ),
          },
          {
            key: 'action',
            header: 'Action',
            render: (item, active) => {
              const allowed = canValidate(item);
              return (
                <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                  {allowed ? (
                    <>
                      <Button
                        type="button"
                        className={active ? '!bg-white !text-[var(--color-sea)] hover:!bg-white/90' : ''}
                        disabled={validate.isPending}
                        onClick={() => validate.mutate(item.id)}
                      >
                        Valider
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        className={active ? '!bg-white/20 !text-white hover:!bg-white/30' : ''}
                        onClick={() => setRejectId(item.id)}
                      >
                        Refuser
                      </Button>
                    </>
                  ) : (
                    <span className={`text-xs ${active ? 'text-white/80' : 'text-slate-400'}`}>Réservé admin</span>
                  )}
                </div>
              );
            },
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

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <h3 className="text-lg font-semibold">Refuser l’avis</h3>
            <div className="mt-4">
              <Field label="Motif">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
              </Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRejectId(null)}>
                Annuler
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={!reason || reject.isPending}
                onClick={() => reject.mutate({ id: rejectId, comment: reason })}
              >
                Confirmer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
