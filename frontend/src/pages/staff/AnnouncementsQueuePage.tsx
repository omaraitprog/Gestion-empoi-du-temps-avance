import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Textarea } from '../../components/ui/Field';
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

  function canValidate(item: ApiAnnouncement) {
    if (isAdmin) return true;
    if (item.inter_department) return false;
    return true;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isAdmin ? 'Administration' : isCoordinator ? 'Espace coordinateur' : 'Avis'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">File de validation</h1>
      <p className="mt-2 text-sm text-slate-500">
        {pending.length} avis en attente.
        {isAdmin
          ? ' Vous pouvez valider n’importe quel avis, y compris inter-départements.'
          : isCoordinator
            ? ' Les avis inter-départements sont réservés à l’administrateur.'
            : ''}
      </p>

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

      <ul className="mt-6 space-y-3">
        {pending.length === 0 && !query.isLoading && (
          <li className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-slate-500">
            Aucun avis à traiter.
          </li>
        )}
        {pending.map((item) => {
          const allowed = canValidate(item);
          return (
            <li key={item.id} className="surface rounded-2xl p-5">
              <div className="flex flex-wrap gap-2">
                <Badge tone="warn">Proposé</Badge>
                <Badge tone="sea">{announcementTypeLabels[item.type]}</Badge>
                {item.inter_department && <Badge tone="danger">Inter-départements</Badge>}
              </div>
              <p className="mt-3">{item.body}</p>
              <p className="mt-2 text-sm text-slate-500">
                {item.author.name} · {item.program} · {item.occurrence_date}
              </p>

              {allowed ? (
                <div className="mt-4 flex gap-2">
                  <Button type="button" disabled={validate.isPending} onClick={() => validate.mutate(item.id)}>
                    Valider
                  </Button>
                  <Button type="button" variant="danger" onClick={() => setRejectId(item.id)}>
                    Refuser
                  </Button>
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">
                  Validation réservée à l’administrateur (séance partagée entre départements).
                </p>
              )}
            </li>
          );
        })}
      </ul>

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
