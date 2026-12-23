import { isAxiosError } from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  generateSolverDrafts,
  publishVersion,
  type SolverDraftConflict,
  type SolverDraftPlacement,
  type SolverDraftResult,
  type SolverDraftVersion,
} from '../../api/solver';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import { formatWeekLabel } from '../../components/calendar/sessionStyles';
import SolverDraftForm, { type SolverDraftFormPayload } from '../../components/solver/SolverDraftForm';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import type { DemoOccurrence } from '../../data/demo';
import draftRequestTemplate from '../../data/solver-draft-request.json';
import draftGlinRequest from '../../data/glin_draft_request.json';
import draftGemRequest from '../../data/gem_draft_request.json';
import {
  dateForJour,
  isDraftRequestJson,
  mondayOfCurrentWeek,
  type PlacementAttempt,
} from '../../lib/solverGame';

type ChatMsg = {
  id: string;
  role: 'system' | 'user' | 'ok' | 'conflict' | 'try';
  text: string;
  detail?: string[];
};

type Speed = 1 | 2 | 3;

const SPEED_MS: Record<Speed, number> = { 1: 1400, 2: 800, 3: 380 };

function attemptToOccurrence(
  attempt: PlacementAttempt,
  weekStart: Date,
  suffix: string,
): DemoOccurrence | null {
  if (attempt.creneauId < 0 || attempt.jour === '—') return null;
  return {
    id: `solver-${attempt.seanceId}-${suffix}`,
    date: dateForJour(weekStart, attempt.jour),
    start: attempt.heureDebut,
    end: attempt.heureFin,
    module: `${attempt.moduleLabel}`,
    type: attempt.type,
    teachers: [attempt.enseignantNom],
    groups: attempt.groupesNoms,
    room: attempt.salleNom,
    online: attempt.online,
    program: 'SOLVER',
  };
}

function describeAttempt(a: PlacementAttempt) {
  const salle = a.online ? 'en ligne' : a.salleNom ?? 'sans salle';
  return `${a.moduleLabel} · ${a.jour} ${a.heureDebut} · ${a.enseignantNom} · ${salle}`;
}

function placementToAttempt(p: SolverDraftPlacement): PlacementAttempt {
  return {
    seanceId: p.seance_id,
    moduleLabel: `${p.program_code} · ${p.module}`,
    type: p.type,
    jour: p.jour,
    creneauId: p.creneau,
    creneauNum: p.creneau,
    heureDebut: p.heure_debut,
    heureFin: p.heure_fin,
    salleId: p.salle ? 1 : null,
    salleNom: p.salle,
    enseignantId: 0,
    enseignantNom: p.enseignant,
    groupes: [],
    groupesNoms: p.groupes,
    online: p.online,
    parallelKey: null,
    effectif: 0,
  };
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function conflictDetail(conflict: SolverDraftConflict): string {
  const prefix = [conflict.program_code, conflict.module, conflict.label ?? conflict.type]
    .filter((part) => Boolean(part))
    .join(' · ');
  const period = conflict.period_label ? ` (${conflict.period_label})` : '';
  return prefix ? `${prefix} — ${conflict.message}${period}` : `${conflict.message}${period}`;
}

function solverApiError(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as
    | { message?: string; errors?: Record<string, string[]>; data?: { contraintes_bloquees?: string[] } }
    | undefined;
  if (data?.data?.contraintes_bloquees?.length) {
    return [data.message ?? fallback, ...data.data.contraintes_bloquees].join(' · ');
  }
  if (data?.errors) {
    const first = Object.values(data.errors).flat()[0];
    if (first) return first;
  }
  return data?.message ?? fallback;
}

export default function SolverAlgorithmPage() {
  const weekStart = useMemo(() => mondayOfCurrentWeek(), []);
  const draftFileRef = useRef<HTMLInputElement>(null);
  const genChatEndRef = useRef<HTMLDivElement>(null);

  const [draftPayload, setDraftPayload] = useState<unknown | null>(null);
  const [draftFileName, setDraftFileName] = useState<string | null>(null);
  const [showDraftForm, setShowDraftForm] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<SolverDraftResult | null>(null);
  const [publishTarget, setPublishTarget] = useState<SolverDraftVersion | null>(null);
  const [publishReason, setPublishReason] = useState('Emploi du temps généré par le solveur');
  const [publishEffectiveFrom, setPublishEffectiveFrom] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishedIds, setPublishedIds] = useState<string[]>([]);
  const [publishConflicts, setPublishConflicts] = useState<SolverDraftConflict[]>([]);
  const [showPublishConflictChoice, setShowPublishConflictChoice] = useState(false);

  const [genMessages, setGenMessages] = useState<ChatMsg[]>([
    {
      id: 'gen-welcome',
      role: 'system',
      text: 'Clique « Ouvrir le formulaire », renseigne la filière, les modules, les charges, les enseignants et les salles, puis génère le brouillon.',
      detail: ['Le brouillon est créé en base dès qu’une solution est trouvée. Le JSON reste disponible en complément.'],
    },
  ]);
  const [genSteps, setGenSteps] = useState<
    Array<
      | { kind: 'try'; attempt: PlacementAttempt; index: number; total: number }
      | { kind: 'accepted'; attempt: PlacementAttempt; index: number; total: number }
      | { kind: 'done'; total: number }
    >
  >([]);
  const [genAccepted, setGenAccepted] = useState<PlacementAttempt[]>([]);
  const [genGhost, setGenGhost] = useState<PlacementAttempt | null>(null);
  const [genStepIndex, setGenStepIndex] = useState(-1);
  const [genPlaying, setGenPlaying] = useState(false);
  const [genSpeed, setGenSpeed] = useState<Speed>(2);
  const [genFlash, setGenFlash] = useState<'ok' | 'ko' | null>(null);

  useEffect(() => {
    const box = genChatEndRef.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [genMessages]);

  const pushGenMsg = useCallback((msg: Omit<ChatMsg, 'id'>) => {
    setGenMessages((prev) => [...prev, { ...msg, id: `${Date.now()}-${Math.random()}` }]);
  }, []);

  const resetGenBoard = useCallback(() => {
    setGenSteps([]);
    setGenAccepted([]);
    setGenGhost(null);
    setGenStepIndex(-1);
    setGenPlaying(false);
    setGenFlash(null);
  }, []);

  const loadDraftPayload = (data: unknown, fileName: string, fromForm = false) => {
    if (!isDraftRequestJson(data)) {
      setDraftError(
        'Ce fichier n’est pas un JSON de brouillons (clé « filieres » + program_code). Utilise glin_draft_request.json ou le modèle.',
      );
      setDraftPayload(null);
      setDraftFileName(null);
      return;
    }
    setDraftError(null);
    setDraftResult(null);
    setPublishedIds([]);
    setDraftPayload(data);
    setDraftFileName(fileName);
    resetGenBoard();
    setGenMessages([
      {
        id: `gen-load-${Date.now()}`,
        role: 'user',
        text: fromForm ? `Données prêtes : ${fileName}` : `Fichier chargé : ${fileName}`,
      },
      {
        id: `gen-ready-${Date.now()}`,
        role: 'system',
        text: fromForm
          ? 'Génération lancée à partir du formulaire.'
          : 'Prêt. Clique « Relancer le solveur » pour placer les séances et créer le brouillon.',
      },
    ]);
  };

  const onDraftFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      loadDraftPayload(JSON.parse(text) as unknown, file.name);
    } catch {
      setDraftPayload(null);
      setDraftFileName(null);
      setDraftError('Impossible de lire ce fichier JSON.');
    }
  };

  const runDraftGeneration = async (payloadOverride?: unknown) => {
    const payload = payloadOverride ?? draftPayload;
    if (!payload) {
      setDraftError('Renseignez le formulaire ou importez un JSON de filières.');
      return;
    }
    setDraftPayload(payload);
    setDraftLoading(true);
    setDraftError(null);
    setDraftResult(null);
    setPublishedIds([]);
    resetGenBoard();
    pushGenMsg({ role: 'system', text: 'Solveur CP-SAT en cours…' });
    try {
      const result = await generateSolverDrafts(payload);
      setDraftResult(result);
      const attempts = (result.placements ?? []).map(placementToAttempt);
      const timeline: typeof genSteps = [];
      attempts.forEach((attempt, index) => {
        timeline.push({ kind: 'try', attempt, index, total: attempts.length });
        timeline.push({ kind: 'accepted', attempt, index, total: attempts.length });
      });
      timeline.push({ kind: 'done', total: attempts.length });
      setGenSteps(timeline);
      setGenStepIndex(-1);
      pushGenMsg({
        role: 'ok',
        text: `Solution ${result.statut} — ${attempts.length} séance(s) · brouillon(s) créé(s).`,
        detail: result.versions.map(
          (v) => `${v.program_code} v${v.number} · ${v.sessions_count} séance(s)`,
        ),
      });
      const conflicts = result.conflicts ?? [];
      if (conflicts.length > 0) {
        pushGenMsg({
          role: 'conflict',
          text: `${conflicts.length} conflit${conflicts.length > 1 ? 's' : ''} existant${conflicts.length > 1 ? 's' : ''}.`,
          detail: conflicts.map(conflictDetail),
        });
      } else {
        pushGenMsg({
          role: 'ok',
          text: 'Aucun conflit avec les séances existantes.',
        });
      }
      if (attempts.length) {
        pushGenMsg({
          role: 'system',
          text: 'Animation : chaque séance est placée sur le calendrier.',
        });
        setGenPlaying(true);
      }
    } catch (err) {
      const message = solverApiError(err, 'Génération impossible.');
      setDraftError(message);
      pushGenMsg({ role: 'conflict', text: message });
      if (isAxiosError(err)) {
        const blocked = (
          err.response?.data as { data?: { contraintes_bloquees?: string[] } } | undefined
        )?.data?.contraintes_bloquees;
        if (blocked?.length) {
          pushGenMsg({
            role: 'conflict',
            text: 'Contraintes bloquantes',
            detail: blocked,
          });
        }
      }
    } finally {
      setDraftLoading(false);
    }
  };

  const generateFromForm = (payload: SolverDraftFormPayload, label: string) => {
    loadDraftPayload(payload, label, true);
    void runDraftGeneration(payload);
  };

  const confirmPublish = async (dropConflicts = false) => {
    if (!publishTarget) return;
    setPublishBusy(true);
    setDraftError(null);
    try {
      const published = await publishVersion({
        id: publishTarget.id,
        effective_from: publishEffectiveFrom,
        reason: publishReason.trim(),
        drop_conflicts: dropConflicts,
      });
      setPublishedIds((ids) => [...ids, publishTarget.id]);
      const dropped = published.dropped_sessions ?? 0;
      pushGenMsg({
        role: 'ok',
        text:
          dropped > 0
            ? `${publishTarget.program_code} v${publishTarget.number} publié (${dropped} séance(s) en conflit retirée(s)).`
            : `${publishTarget.program_code} v${publishTarget.number} publié — visible au calendrier public.`,
      });
      setPublishTarget(null);
      setShowPublishConflictChoice(false);
      setPublishConflicts([]);
    } catch (err) {
      const message = solverApiError(err, 'Publication impossible.');
      setDraftError(message);
      pushGenMsg({ role: 'conflict', text: message });
      if (isAxiosError(err)) {
        const list = (
          err.response?.data as {
            conflicts?: SolverDraftConflict[];
          } | undefined
        )?.conflicts;
        if (Array.isArray(list) && list.length > 0) {
          setPublishConflicts(list);
          setShowPublishConflictChoice(true);
          pushGenMsg({
            role: 'conflict',
            text: `${list.length} conflit${list.length > 1 ? 's' : ''} existant${list.length > 1 ? 's' : ''} : publier sans les séances en erreur, ou annuler.`,
            detail: list.map(conflictDetail),
          });
        }
      }
    } finally {
      setPublishBusy(false);
    }
  };

  const applyGenStep = useCallback(
    (step: (typeof genSteps)[number]) => {
      if (step.kind === 'try') {
        setGenGhost(step.attempt);
        setGenFlash(null);
        pushGenMsg({
          role: 'try',
          text: `Placement ${step.index + 1}/${step.total} — ${describeAttempt(step.attempt)}`,
        });
        return;
      }
      if (step.kind === 'accepted') {
        setGenAccepted((prev) => [...prev, step.attempt]);
        setGenGhost(null);
        setGenFlash('ok');
        pushGenMsg({
          role: 'ok',
          text: `OK — ${step.attempt.moduleLabel} (${step.attempt.jour} ${step.attempt.heureDebut})`,
        });
        return;
      }
      setGenGhost(null);
      setGenPlaying(false);
      pushGenMsg({
        role: 'system',
        text: `Terminé — ${step.total} séance(s) visualisées. Consulte Versions pour éditer le brouillon.`,
      });
    },
    [pushGenMsg],
  );

  const advanceGen = useCallback(() => {
    setGenStepIndex((prev) => {
      const next = prev + 1;
      if (next >= genSteps.length) {
        setGenPlaying(false);
        return prev;
      }
      applyGenStep(genSteps[next]);
      return next;
    });
  }, [applyGenStep, genSteps]);

  useEffect(() => {
    if (!genPlaying || genSteps.length === 0) return;
    const timer = window.setTimeout(() => advanceGen(), SPEED_MS[genSpeed]);
    return () => window.clearTimeout(timer);
  }, [genPlaying, genStepIndex, genSpeed, genSteps.length, advanceGen]);

  const genOccurrences = useMemo(() => {
    const placed: DemoOccurrence[] = genAccepted
      .map((a) => attemptToOccurrence(a, weekStart, 'ok'))
      .filter((x): x is DemoOccurrence => Boolean(x));
    if (genGhost) {
      const g = attemptToOccurrence(genGhost, weekStart, 'trying');
      if (g) placed.push(g);
    }
    return placed;
  }, [genAccepted, genGhost, weekStart]);

  const genStatusById = useMemo(() => {
    const map: Record<string, 'placed' | 'trying' | 'conflict'> = {};
    if (genGhost) {
      map[`solver-${genGhost.seanceId}-trying`] = 'trying';
    }
    return map;
  }, [genGhost]);

  const genProgress = genSteps.length
    ? Math.min(100, Math.round(((genStepIndex + 1) / genSteps.length) * 100))
    : 0;

  return (
    <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col gap-4 xl:h-[calc(100dvh-5.25rem)]">
      <div className="shrink-0">
        <PageHeader
          title="Générer brouillons"
          description="Ouvrez le formulaire pour choisir une filière, ses modules et les charges, puis générez un brouillon."
          actions={
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => setShowDraftForm(true)}>
                Ouvrir le formulaire
              </Button>
              <Button type="button" variant="secondary" onClick={() => draftFileRef.current?.click()}>
                Importer JSON
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => downloadJson(draftRequestTemplate, 'example_draft_request.json')}
              >
                Télécharger modèle
              </Button>
              <input
                ref={draftFileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void onDraftFile(e.target.files?.[0] ?? null)}
              />
            </div>
          }
        />
      </div>

      <div
        className={`grid min-h-0 flex-1 gap-4 ${
          showDraftForm ? 'xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]' : ''
        }`}
      >
        {showDraftForm && (
          <section className="flex min-h-[36rem] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_4px_24px_rgba(26,35,50,0.06)] xl:min-h-0">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-foam)] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">Formulaire de génération</p>
                <p className="text-[11px] text-slate-400">
                  {draftFileName ? draftFileName : 'Filière · modules · charges · enseignants · salles'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {genFlash === 'ok' && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    +1 placée
                  </span>
                )}
                <Button type="button" variant="ghost" className="!px-3 !py-1.5 !text-xs" onClick={() => setShowDraftForm(false)}>
                  Fermer
                </Button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <SolverDraftForm disabled={draftLoading} onGenerate={generateFromForm} />
            </div>

            <div className="shrink-0 space-y-3 border-t border-[var(--color-line)] bg-[var(--color-foam)] px-4 py-3">
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[var(--color-sea)] transition-all duration-300"
                  style={{ width: `${genProgress}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  disabled={draftLoading || !draftPayload}
                  onClick={() => void runDraftGeneration()}
                >
                  {draftLoading ? 'Solveur…' : 'Relancer le solveur'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!genSteps.length && !(draftResult?.placements?.length)}
                  onClick={() => {
                    if (genPlaying) {
                      setGenPlaying(false);
                      return;
                    }
                    if (genStepIndex >= genSteps.length - 1) {
                      const attempts = (draftResult?.placements ?? []).map(placementToAttempt);
                      if (!attempts.length) return;
                      const timeline: typeof genSteps = [];
                      attempts.forEach((attempt, index) => {
                        timeline.push({ kind: 'try', attempt, index, total: attempts.length });
                        timeline.push({ kind: 'accepted', attempt, index, total: attempts.length });
                      });
                      timeline.push({ kind: 'done', total: attempts.length });
                      setGenSteps(timeline);
                      setGenAccepted([]);
                      setGenGhost(null);
                      setGenStepIndex(-1);
                      setGenFlash(null);
                      setGenPlaying(true);
                      return;
                    }
                    setGenPlaying(true);
                    if (genStepIndex < 0) advanceGen();
                  }}
                >
                  {genPlaying ? 'Pause' : 'Rejouer anim.'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => loadDraftPayload(draftGlinRequest, 'glin_draft_request.json')}
                >
                  GLIN
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => loadDraftPayload(draftGemRequest, 'gem_draft_request.json')}
                >
                  GEM
                </Button>
                <div className="ml-auto flex items-center gap-1 rounded-xl border border-[var(--color-line)] bg-white p-1">
                  {([1, 2, 3] as Speed[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setGenSpeed(s)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                        genSpeed === s
                          ? 'bg-[var(--color-sea)] text-white'
                          : 'text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      ×{s}
                    </button>
                  ))}
                </div>
              </div>
              {draftError && <p className="text-xs text-red-700">{draftError}</p>}
              {draftResult?.versions.length ? (
                <div className="space-y-2">
                  {draftResult.versions.map((v) => {
                    const done = publishedIds.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-white px-3 py-2"
                      >
                        <p className="text-xs text-slate-600">
                          {v.program_code} · v{v.number} · {v.sessions_count} séance(s)
                          {done ? (
                            <span className="ml-2 font-semibold text-emerald-700">Publié</span>
                          ) : (
                            <span className="ml-2 text-amber-700">Brouillon</span>
                          )}
                        </p>
                        {done ? (
                          <Link
                            to="/calendrier"
                            className="text-xs font-medium text-[var(--color-sea)] hover:underline"
                          >
                            Calendrier public
                          </Link>
                        ) : (
                          <Button type="button" className="!px-3 !py-1.5 !text-xs" onClick={() => setPublishTarget(v)}>
                            Accepter & publier
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  <Link to="/app/versions" className="text-[11px] font-medium text-[var(--color-sea)] hover:underline">
                    Gérer dans Versions
                  </Link>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Remplissez le formulaire puis générez le brouillon. Le JSON GLIN reste disponible.
                </p>
              )}
            </div>
          </section>
        )}

        <section className="flex min-h-[28rem] flex-col gap-3 overflow-hidden xl:min-h-0">
          <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--color-ink)]">Calendrier de placement</p>
              <p className="text-xs text-slate-400">{formatWeekLabel(weekStart)}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Tentative
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-sea-light)] px-2.5 py-1 text-[var(--color-sea-deep)]">
                <span className="h-2 w-2 rounded-full bg-[var(--color-sea)]" /> Placée
              </span>
            </div>
          </div>

          {!showDraftForm && (
            <div className="shrink-0 space-y-3 rounded-2xl bg-white px-4 py-3 shadow-[0_4px_24px_rgba(26,35,50,0.06)]">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={() => setShowDraftForm(true)}>
                  Ouvrir le formulaire
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={draftLoading || !draftPayload}
                  onClick={() => void runDraftGeneration()}
                >
                  {draftLoading ? 'Solveur…' : 'Relancer le solveur'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => loadDraftPayload(draftGlinRequest, 'glin_draft_request.json')}
                >
                  GLIN
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => loadDraftPayload(draftGemRequest, 'gem_draft_request.json')}
                >
                  GEM
                </Button>
              </div>
              {draftError && <p className="text-xs text-red-700">{draftError}</p>}
              {draftResult?.versions.length ? (
                <div className="space-y-2">
                  {draftResult.versions.map((v) => {
                    const done = publishedIds.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-foam)] px-3 py-2"
                      >
                        <p className="text-xs text-slate-600">
                          {v.program_code} · v{v.number} · {v.sessions_count} séance(s)
                          {done ? (
                            <span className="ml-2 font-semibold text-emerald-700">Publié</span>
                          ) : (
                            <span className="ml-2 text-amber-700">Brouillon</span>
                          )}
                        </p>
                        {done ? (
                          <Link
                            to="/calendrier"
                            className="text-xs font-medium text-[var(--color-sea)] hover:underline"
                          >
                            Calendrier public
                          </Link>
                        ) : (
                          <Button type="button" className="!px-3 !py-1.5 !text-xs" onClick={() => setPublishTarget(v)}>
                            Accepter & publier
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )}

          <div
            className={`relative min-h-0 flex-1 overflow-hidden rounded-2xl transition ${
              genFlash === 'ok' ? 'ring-2 ring-emerald-300 ring-offset-2' : ''
            }`}
          >
            <div className="h-full overflow-hidden">
              <WeekCalendar
                occurrences={genOccurrences}
                weekStart={weekStart}
                statusById={genStatusById}
                maxBodyHeight={900}
                startHour={8}
                endHour={19}
              />
            </div>
            {!genAccepted.length && !genGhost && !draftLoading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur-[1px]">
                <div className="mx-6 max-w-sm rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-6 text-center shadow-sm">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">Visualiser le solveur</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Cliquez « Ouvrir le formulaire », renseignez la filière, puis générez le brouillon. Les
                    séances apparaissent une à une sur le calendrier.
                  </p>
                  <Button type="button" className="mt-4" onClick={() => setShowDraftForm(true)}>
                    Ouvrir le formulaire
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="max-h-56 shrink-0 space-y-2 overflow-y-auto rounded-2xl bg-white px-3 py-3 shadow-[0_4px_24px_rgba(26,35,50,0.06)]">
            {genMessages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-6 bg-[var(--color-sea)] text-white'
                    : m.role === 'ok'
                      ? 'mr-4 border border-emerald-200 bg-emerald-50 text-emerald-900'
                      : m.role === 'conflict'
                        ? 'mr-4 border border-red-200 bg-red-50 text-red-900'
                        : m.role === 'try'
                          ? 'mr-4 border border-amber-200 bg-amber-50 text-amber-950'
                          : 'mr-4 bg-[var(--color-foam)] text-slate-700'
                }`}
              >
                <p className="font-medium">{m.text}</p>
                {m.detail?.length ? (
                  <ul className="mt-1 space-y-1 text-[11px] opacity-95">
                    {m.detail.map((d) => (
                      <li key={d} className="leading-snug">
                        {d}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
            <div ref={genChatEndRef} />
          </div>
        </section>
      </div>

      {publishTarget && !showPublishConflictChoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[var(--color-ink)]">Accepter & publier</h3>
            <p className="mt-2 text-sm text-slate-500">
              {publishTarget.program_code} · v{publishTarget.number} sera visible pour les acteurs et le
              calendrier public.
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Date d’effet
              <input
                type="date"
                className="mt-1 w-full rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm"
                value={publishEffectiveFrom}
                onChange={(e) => setPublishEffectiveFrom(e.target.value)}
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-slate-700">
              Motif
              <textarea
                className="mt-1 w-full rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm"
                rows={3}
                value={publishReason}
                onChange={(e) => setPublishReason(e.target.value)}
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPublishTarget(null);
                  setPublishConflicts([]);
                }}
              >
                Annuler
              </Button>
              <Button
                type="button"
                disabled={publishBusy || !publishReason.trim() || !publishEffectiveFrom}
                onClick={() => void confirmPublish(false)}
              >
                {publishBusy ? 'Publication…' : 'Publier'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {publishTarget && showPublishConflictChoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[var(--color-ink)]">
              Conflits — {publishTarget.program_code} · v{publishTarget.number}
            </h3>
            <p className="mt-2 text-sm text-slate-500">Choisis comment continuer :</p>
            <ul className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">
              {publishConflicts.map((conflict, index) => (
                <li
                  key={`${conflict.type}-${index}`}
                  className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-950"
                >
                  <p className="font-semibold">{conflict.label ?? conflict.type}</p>
                  <p className="mt-1">{conflict.message}</p>
                  {conflict.period_label && (
                    <p className="mt-1 text-xs text-red-800/80">Plage : {conflict.period_label}</p>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                disabled={publishBusy}
                onClick={() => void confirmPublish(true)}
              >
                {publishBusy ? 'Publication…' : 'Publier sans les conflits'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowPublishConflictChoice(false);
                  setPublishTarget(null);
                  setPublishConflicts([]);
                  pushGenMsg({
                    role: 'system',
                    text: 'Publication annulée — le brouillon reste inchangé.',
                  });
                }}
              >
                Annuler (ne pas publier)
              </Button>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              L’option 1 retire les séances en erreur et publie uniquement les séances valides.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
