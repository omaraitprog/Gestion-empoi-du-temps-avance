import { FormEvent, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import { departmentProgramCodes, departmentPrograms, departmentVersions } from '../../lib/coordinatorScope';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { versionStatusLabels, type DemoVersion } from '../../data/demo';

const tone = { draft: 'neutral', submitted: 'warn', published: 'success', archived: 'neutral' } as const;

export default function VersionsPage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;
  const programs = useMemo(() => (isAdmin ? departmentPrograms(null) : departmentPrograms(user)), [isAdmin, user]);
  const allowedCodes = useMemo(
    () => new Set(isAdmin ? programs.map((p) => p.code) : departmentProgramCodes(user)),
    [isAdmin, programs, user],
  );

  const [versions, setVersions] = useState<DemoVersion[]>(() =>
    isAdmin ? departmentVersions(null) : departmentVersions(user),
  );
  const [publishId, setPublishId] = useState<string | null>(null);
  const [refuseId, setRefuseId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [refuseReason, setRefuseReason] = useState('');

  const visible = versions.filter((v) => allowedCodes.has(v.program));
  const drafts = visible.filter((v) => v.status === 'draft');
  const toPublish = visible.filter((v) => v.status === 'submitted');

  function createDraft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const program = String(form.get('program'));
    const currentMax = visible.filter((v) => v.program === program).reduce((max, v) => Math.max(max, v.number), 0);
    const next: DemoVersion = {
      id: `v${Date.now()}`,
      program,
      number: currentMax + 1,
      status: 'draft',
      effectiveFrom: null,
      reason: String(form.get('reason') || '') || null,
      author: user?.name ?? 'Coordinateur',
    };
    setVersions((prev) => [next, ...prev]);
    e.currentTarget.reset();
  }

  function submit(id: string) {
    setVersions((prev) => prev.map((v) => (v.id === id ? { ...v, status: 'submitted' as const } : v)));
  }

  function publish() {
    if (!isAdmin || !publishId || !reason || !effectiveFrom) return;
    setVersions((prev) =>
      prev.map((v) => {
        if (v.id === publishId) return { ...v, status: 'published' as const, reason, effectiveFrom };
        const target = prev.find((x) => x.id === publishId);
        if (target && v.program === target.program && v.status === 'published') {
          return { ...v, status: 'archived' as const };
        }
        return v;
      }),
    );
    setPublishId(null);
    setReason('');
    setEffectiveFrom('');
  }

  function refuse() {
    if (!isAdmin || !refuseId || !refuseReason) return;
    setVersions((prev) =>
      prev.map((v) =>
        v.id === refuseId
          ? { ...v, status: 'draft' as const, reason: `Refusé : ${refuseReason}` }
          : v,
      ),
    );
    setRefuseId(null);
    setRefuseReason('');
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
        <form className="surface mt-6 grid gap-3 rounded-2xl p-5 sm:grid-cols-3" onSubmit={createDraft}>
          <Field label="Parcours">
            <Select name="program" required>
              {programs.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.code}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Motif initial">
            <Input name="reason" placeholder="Optionnel" />
          </Field>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              Créer un brouillon
            </Button>
          </div>
        </form>
      )}

      {isCoordinator && (
        <p className="mt-4 text-sm text-slate-500">{drafts.length} brouillon(s) à compléter dans votre département.</p>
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
                {v.author}
                {v.effectiveFrom ? ` · effet ${v.effectiveFrom}` : ''}
                {v.reason ? ` · ${v.reason}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {v.status === 'draft' && (isCoordinator || isAdmin) && (
                <Button type="button" variant="secondary" onClick={() => submit(v.id)}>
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
              <Button type="button" onClick={publish} disabled={!reason || !effectiveFrom}>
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
            <p className="mt-2 text-sm text-slate-500">La version repasse en brouillon pour correction par le coordinateur.</p>
            <div className="mt-4">
              <Field label="Motif du refus">
                <Textarea value={refuseReason} onChange={(e) => setRefuseReason(e.target.value)} required />
              </Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRefuseId(null)}>
                Annuler
              </Button>
              <Button type="button" variant="danger" onClick={refuse} disabled={!refuseReason}>
                Confirmer le refus
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
