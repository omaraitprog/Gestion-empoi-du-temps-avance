import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import FilterTabs from '../../components/ui/FilterTabs';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import StatusDot from '../../components/ui/StatusDot';
import { versionStatusLabels, type DemoVersion } from '../../data/demo';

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

type TabId = 'all' | 'draft' | 'submitted' | 'published';

const PAGE_SIZE = 6;

const statusTone = {
  draft: 'muted',
  submitted: 'pending',
  published: 'ok',
  archived: 'muted',
} as const;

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
  const [showConflictChoice, setShowConflictChoice] = useState(false);
  const [tab, setTab] = useState<TabId>('all');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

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
      setShowCreate(false);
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
    mutationFn: ({
      id,
      effective_from,
      reason,
      drop_conflicts,
    }: {
      id: string;
      effective_from: string;
      reason: string;
      drop_conflicts?: boolean;
    }) => api.post(`/api/versions/${id}/publish`, { effective_from, reason, drop_conflicts: drop_conflicts ?? false }),
    onSuccess: async () => {
      setError(null);
      setConflicts([]);
      setPublishId(null);
      setShowConflictChoice(false);
      setReason('');
      setEffectiveFrom('');
      await client.invalidateQueries({ queryKey: ['versions'] });
    },
    onError: (err) => {
      const list = extractConflicts(err);
      setConflicts(list);
      setError(apiError(err, 'Publication impossible.'));
      if (list.length > 0 && publishId) {
        setShowConflictChoice(true);
      }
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

  const filtered = useMemo(() => {
    if (tab === 'all') return visible;
    return visible.filter((v) => v.status === tab);
  }, [visible, tab]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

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
      <PageHeader
        title="Versions"
        countLabel={`${filtered.length} version${filtered.length > 1 ? 's' : ''} trouvée${filtered.length > 1 ? 's' : ''}.`}
        description={
          isAdmin
            ? 'Publiez avec motif et date d’effet, ou refusez pour renvoyer en brouillon.'
            : 'Vous pouvez créer et soumettre ; la publication est réservée à l’administrateur.'
        }
        actions={
          (isCoordinator || isAdmin) && (
            <Button type="button" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? 'Fermer' : 'Nouveau brouillon'}
            </Button>
          )
        }
      />

      <div className="mt-6">
        <FilterTabs
          tabs={[
            { id: 'all', label: 'Toutes' },
            { id: 'draft', label: 'Brouillons' },
            { id: 'submitted', label: 'Soumises' },
            { id: 'published', label: 'Publiées' },
          ]}
          value={tab}
          onChange={(id) => {
            setTab(id);
            setPage(1);
          }}
        />
      </div>

      {isAdmin && toPublish.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {toPublish.length} version(s) en attente de publication.
        </div>
      )}

      {showCreate && (isCoordinator || isAdmin) && (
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
        <p className="mt-4 text-sm text-slate-400">{drafts.length} brouillon(s) à compléter dans votre département.</p>
      )}

      {error && !showConflictChoice && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-900" role="alert">
          <p className="font-medium">{error}</p>
          {conflicts.length > 0 && (
            <ul className="mt-3 space-y-2">
              {conflicts.map((conflict, index) => (
                <li key={`${conflict.type}-${conflict.candidate_session_id ?? ''}-${index}`} className="rounded-lg bg-white/70 px-3 py-2">
                  <p className="font-semibold">{conflict.label ?? conflict.type}</p>
                  <p className="mt-1">{conflict.message}</p>
                  {conflict.period_label && conflict.type !== 'group_hierarchy' && (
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

      <DataTable
        rows={pageRows}
        selectedId={selectedId}
        onSelect={(row) => setSelectedId(row.id === selectedId ? null : row.id)}
        empty="Aucune version pour ce filtre."
        columns={[
          {
            key: 'id',
            header: 'ID',
            render: (v, active) => (
              <span className={`text-sm font-medium ${active ? 'text-white' : 'text-slate-500'}`}>
                #{String(v.number).padStart(2, '0')}
              </span>
            ),
          },
          {
            key: 'program',
            header: 'Parcours',
            render: (v, active) => (
              <div>
                <p className={`text-sm font-semibold ${active ? 'text-white' : 'text-[var(--color-ink)]'}`}>
                  {v.program} · v{v.number}
                </p>
                <p className={`mt-0.5 text-xs ${active ? 'text-white/65' : 'text-slate-400'}`}>
                  {v.author ?? '—'}
                </p>
              </div>
            ),
          },
          {
            key: 'date',
            header: 'Date / motif',
            render: (v, active) => (
              <div className={`text-sm ${active ? 'text-white/85' : 'text-slate-500'}`}>
                <p>{v.effective_from ? `Effet ${v.effective_from}` : 'Sans date d’effet'}</p>
                <p className={`truncate text-xs ${active ? 'text-white/65' : 'text-slate-400'}`}>
                  {v.reason ?? '—'}
                </p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Statut',
            render: (v, active) => (
              <StatusDot label={versionStatusLabels[v.status]} tone={statusTone[v.status]} inverted={active} />
            ),
          },
          {
            key: 'action',
            header: 'Action',
            render: (v, active) => (
              <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                {v.status === 'draft' && isCoordinator && !isAdmin && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={submit.isPending}
                    onClick={() => submit.mutate(v.id)}
                  >
                    Soumettre
                  </Button>
                )}
                {v.status === 'draft' && isAdmin && (
                  <>
                    <Button
                      type="button"
                      className={active ? '!bg-white !text-[var(--color-sea)] hover:!bg-white/90' : ''}
                      onClick={() => setPublishId(v.id)}
                    >
                      Accepter & publier
                    </Button>
                    <Button
                      type="button"
                      variant={active ? 'secondary' : 'secondary'}
                      className={active ? '!border-white/30 !bg-white/15 !text-white hover:!bg-white/25' : ''}
                      disabled={submit.isPending}
                      onClick={() => submit.mutate(v.id)}
                    >
                      Soumettre
                    </Button>
                  </>
                )}
                {isAdmin && v.status === 'submitted' && (
                  <>
                    <Button
                      type="button"
                      className={active ? '!bg-white !text-[var(--color-sea)] hover:!bg-white/90' : ''}
                      onClick={() => setPublishId(v.id)}
                    >
                      Publier
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      className={active ? '!bg-white/20 !text-white hover:!bg-white/30' : ''}
                      onClick={() => setRefuseId(v.id)}
                    >
                      Refuser
                    </Button>
                  </>
                )}
                {isCoordinator && !isAdmin && v.status === 'submitted' && (
                  <span className={`text-xs ${active ? 'text-white/80' : 'text-slate-400'}`}>
                    En attente admin
                  </span>
                )}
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

      {publishId && isAdmin && !showConflictChoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <h3 className="text-lg font-semibold">Accepter & publier</h3>
            <p className="mt-2 text-sm text-slate-500">
              Motif et date d’effet obligatoires. La version devient visible pour les acteurs et le calendrier
              public. L’ancienne version publiée sera archivée.
            </p>
            <div className="mt-4 space-y-3">
              <Field label="Date d’effet">
                <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} required />
              </Field>
              <Field label="Motif">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
              </Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPublishId(null);
                  setConflicts([]);
                  setError(null);
                }}
              >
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

      {showConflictChoice && publishId && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="surface-elevated flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-[var(--color-ink)]">Conflits détectés</h3>
            <p className="mt-2 text-sm text-slate-500">
              La version ne peut pas être publiée telle quelle. Choisis :
            </p>
            <ul className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">
              {conflicts.map((conflict, index) => (
                <li
                  key={`${conflict.type}-${conflict.candidate_session_id ?? ''}-${index}`}
                  className="rounded-xl border border-red-100 bg-red-50/80 px-3 py-2 text-sm text-red-950"
                >
                  <p className="font-semibold">{conflict.label ?? conflict.type}</p>
                  <p className="mt-1">{conflict.message}</p>
                  {conflict.period_label && conflict.type !== 'group_hierarchy' && (
                    <p className="mt-1 text-xs text-red-800/80">Plage : {conflict.period_label}</p>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                disabled={!reason || !effectiveFrom || publish.isPending}
                onClick={() =>
                  publish.mutate({
                    id: publishId,
                    effective_from: effectiveFrom,
                    reason,
                    drop_conflicts: true,
                  })
                }
              >
                {publish.isPending ? 'Publication…' : 'Publier sans les conflits'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowConflictChoice(false);
                  setPublishId(null);
                  setConflicts([]);
                  setError(null);
                }}
              >
                Annuler (ne pas publier)
              </Button>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              « Publier sans les conflits » retire les séances en erreur et garde uniquement les séances
              valides.
            </p>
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
