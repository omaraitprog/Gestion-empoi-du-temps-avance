import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { versionStatusLabels, type DemoVersion } from '../../data/demo';

const tone = { draft: 'neutral', submitted: 'warn', published: 'success', archived: 'neutral' } as const;

type ApiTrack = {
  id: number;
  public_id: string;
  semester: number;
  regime: string;
  program: { id: number; code: string; name: string; department_id: number };
  academic_year: { id: number; label: string };
};

type ApiVersion = {
  id: string;
  annual_track_id: string;
  program: string;
  program_name?: string;
  number: number;
  status: DemoVersion['status'];
  effective_from: string | null;
  reason: string | null;
  author: string | null;
};

type ApiConflict = {
  type: string;
  label?: string;
  message: string;
  period_label?: string;
  candidate_session_id?: string;
};

function extractConflicts(error: unknown): ApiConflict[] {
  const data = (error as { response?: { data?: { conflicts?: ApiConflict[] } } }).response?.data;
  return Array.isArray(data?.conflicts) ? data.conflicts : [];
}

function apiError(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: string; conflicts?: unknown[] } } }).response?.data;
  if (data?.conflicts) return 'La version contient des conflits et ne peut pas changer d’état.';
  return data?.message ?? fallback;
}

export default function VersionsPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;

  const [publishId, setPublishId] = useState<string | null>(null);
  const [refuseId, setRefuseId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [refuseReason, setRefuseReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<ApiConflict[]>([]);

  const tracks = useQuery({
    queryKey: ['version-tracks', isAdmin ? 'admin' : 'coordinator'],
    queryFn: async () => {
      if (isAdmin) {
        const { data } = await api.get<{ annual_tracks: ApiTrack[] }>('/api/admin/references');
        return data.annual_tracks;
      }
      const { data } = await api.get<{ annual_tracks: ApiTrack[] }>('/api/coordinator/references');
      return data.annual_tracks;
    },
  });

  const versions = useQuery({
    queryKey: ['versions'],
    queryFn: async () => (await api.get<{ data: ApiVersion[] }>('/api/versions')).data.data,
  });

  const createDraft = useMutation({
    mutationFn: (payload: { annual_track_id: string; reason?: string; copy_published: boolean }) =>
      api.post('/api/versions', payload),
    onSuccess: async () => {
      setError(null);
      setConflicts([]);
      await client.invalidateQueries({ queryKey: ['versions'] });
    },
    onError: (err) => {
      setConflicts(extractConflicts(err));
      setError(apiError(err, 'Impossible de créer le brouillon.'));
    },
  });

  const submit = useMutation({
    mutationFn: (id: string) => api.post(`/api/versions/${id}/submit`),
    onSuccess: async () => {
      setError(null);
      setConflicts([]);
      await client.invalidateQueries({ queryKey: ['versions'] });
    },
    onError: (err) => {
      setConflicts(extractConflicts(err));
      setError(apiError(err, 'Soumission impossible.'));
    },
  });

  const publish = useMutation({
    mutationFn: ({ id, effective_from, reason }: { id: string; effective_from: string; reason: string }) =>
      api.post(`/api/versions/${id}/publish`, { effective_from, reason }),
    onSuccess: async () => {
      setError(null);
      setConflicts([]);
      setPublishId(null);
      setReason('');
      setEffectiveFrom('');
      await client.invalidateQueries({ queryKey: ['versions'] });
    },
    onError: (err) => {
      setConflicts(extractConflicts(err));
      setError(apiError(err, 'Publication impossible.'));
    },
  });

  const refuse = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment: string }) =>
      api.post(`/api/versions/${id}/reject`, { comment }),
    onSuccess: async () => {
      setError(null);
      setConflicts([]);
      setRefuseId(null);
      setRefuseReason('');
      await client.invalidateQueries({ queryKey: ['versions'] });
    },
    onError: (err) => {
      setConflicts(extractConflicts(err));
      setError(apiError(err, 'Refus impossible.'));
    },
  });

  const visible = versions.data ?? [];
  const toPublish = useMemo(() => visible.filter((v) => v.status === 'submitted'), [visible]);
  const drafts = useMemo(() => visible.filter((v) => v.status === 'draft'), [visible]);

  function onCreateDraft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    createDraft.mutate(
      {
        annual_track_id: String(form.get('annual_track_id')),
        reason: String(form.get('reason') || '') || undefined,
        copy_published: form.get('copy_published') === 'on',
      },
      { onSuccess: () => e.currentTarget.reset() },
    );
  }

  return (
    <div>
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isAdmin ? 'Administration' : isCoordinator ? 'Espace coordinateur' : 'Publication'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Versions</h1>
      <p className="mt-2 text-sm text-slate-500">
        Brouillon → soumis → publié → archivé.
        {isAdmin
          ? ' Publiez avec motif et date d’effet, ou refusez pour renvoyer en brouillon.'
          : ' Vous pouvez créer et soumettre ; la publication est réservée à l’administrateur.'}
      </p>

      {isAdmin && toPublish.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {toPublish.length} version(s) en attente de publication.
        </div>
      )}

      {(isCoordinator || isAdmin) && (
        <form className="surface mt-6 grid gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-4" onSubmit={onCreateDraft}>
          <Field label="Parcours">
            <Select name="annual_track_id" required>
              {(tracks.data ?? []).map((track) => (
                <option key={track.public_id} value={track.public_id}>
                  {track.program.code} · S{track.semester} · {track.academic_year.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Motif initial">
            <Input name="reason" placeholder="Optionnel" />
          </Field>
          <label className="flex items-end gap-2 pb-2 text-sm text-slate-700">
            <input type="checkbox" name="copy_published" defaultChecked />
            Copier la version publiée
          </label>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={createDraft.isPending || tracks.isLoading}>
              Créer un brouillon
            </Button>
          </div>
        </form>
      )}

      {isCoordinator && (
        <p className="mt-4 text-sm text-slate-500">{drafts.length} brouillon(s) à compléter dans votre département.</p>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-900" role="alert">
          <p className="font-medium">{error}</p>
          {conflicts.length > 0 && (
            <ul className="mt-3 space-y-2">
              {conflicts.map((conflict, index) => (
                <li key={`${conflict.type}-${conflict.candidate_session_id ?? ''}-${index}`} className="rounded-lg bg-white/70 px-3 py-2">
                  <p className="font-semibold">{conflict.label ?? conflict.type}</p>
                  <p className="mt-1">{conflict.message}</p>
                  {conflict.period_label && (
                    <p className="mt-1 text-xs uppercase tracking-wide text-red-800/80">
                      Plage : {conflict.period_label}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {versions.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les versions.
        </p>
      )}

      <div className="mt-6 space-y-3">
        {visible.map((v) => (
          <article key={v.id} className="surface flex flex-wrap items-start justify-between gap-4 rounded-2xl p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">
                  {v.program} · v{v.number}
                </h2>
                <Badge tone={tone[v.status]}>{versionStatusLabels[v.status]}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {v.author ?? '—'}
                {v.effective_from ? ` · effet ${v.effective_from}` : ''}
                {v.reason ? ` · ${v.reason}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {v.status === 'draft' && (isCoordinator || isAdmin) && (
                <Button type="button" variant="secondary" disabled={submit.isPending} onClick={() => submit.mutate(v.id)}>
                  Soumettre
                </Button>
              )}
              {isAdmin && v.status === 'submitted' && (
                <>
                  <Button type="button" onClick={() => setPublishId(v.id)}>
                    Publier
                  </Button>
                  <Button type="button" variant="danger" onClick={() => setRefuseId(v.id)}>
                    Refuser
                  </Button>
                </>
              )}
              {isCoordinator && v.status === 'submitted' && (
                <span className="rounded-xl bg-[var(--color-sand)] px-3 py-2 text-xs text-slate-600">
                  En attente de publication (admin)
                </span>
              )}
            </div>
          </article>
        ))}
        {!versions.isLoading && visible.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-slate-500">
            Aucune version pour le moment.
          </p>
        )}
      </div>

      {publishId && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <h3 className="text-lg font-semibold">Confirmer la publication</h3>
            <p className="mt-2 text-sm text-slate-500">Motif et date d’effet obligatoires. La version publiée précédente sera archivée.</p>
            <div className="mt-4 space-y-3">
              <Field label="Date d’effet">
                <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} required />
              </Field>
              <Field label="Motif">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
              </Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPublishId(null)}>
                Annuler
              </Button>
              <Button
                type="button"
                disabled={!reason || !effectiveFrom || publish.isPending}
                onClick={() => publish.mutate({ id: publishId, effective_from: effectiveFrom, reason })}
              >
                Publier
              </Button>
            </div>
          </div>
        </div>
      )}

      {refuseId && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <h3 className="text-lg font-semibold">Refuser la version</h3>
            <p className="mt-2 text-sm text-slate-500">La version repasse en brouillon pour correction.</p>
            <div className="mt-4">
              <Field label="Motif du refus">
                <Textarea value={refuseReason} onChange={(e) => setRefuseReason(e.target.value)} required />
              </Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRefuseId(null)}>
                Annuler
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={!refuseReason || refuse.isPending}
                onClick={() => refuse.mutate({ id: refuseId, comment: refuseReason })}
              >
                Confirmer le refus
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
