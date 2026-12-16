import { isAxiosError } from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  generateSolverDrafts,
  publishVersion,
  type SolverDraftPlacement,
  type SolverDraftResult,
  type SolverDraftVersion,
} from '../../api/solver';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import { formatWeekLabel } from '../../components/calendar/sessionStyles';
import Button from '../../components/ui/Button';
import FilterTabs from '../../components/ui/FilterTabs';
import PageHeader from '../../components/ui/PageHeader';
import type { DemoOccurrence } from '../../data/demo';
import allConflictsJson from '../../data/solver-all-conflicts.json';
import draftRequestTemplate from '../../data/solver-draft-request.json';
import draftGlinRequest from '../../data/glin_draft_request.json';
import {
  SAMPLE_SOLVER_JSON,
  buildGameTimeline,
  dateForJour,
  isDraftRequestJson,
  mondayOfCurrentWeek,
  parseSolverJson,
  type GameStep,
  type PlacementAttempt,
  type SolverProblem,
} from '../../lib/solverGame';

type Mode = 'demo' | 'generate';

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
  const [mode, setMode] = useState<Mode>('demo');
  const weekStart = useMemo(() => mondayOfCurrentWeek(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const draftFileRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [problem, setProblem] = useState<SolverProblem | null>(null);
  const [steps, setSteps] = useState<GameStep[]>([]);
  const [stepIndex, setStepIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(2);
  const [seed, setSeed] = useState(0);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'system',
      text: 'Bienvenue dans Solver algorithm. Importe un JSON ou charge « Tous les conflits » pour tester.',
      detail: [
        'Chaque séance est testée sur le calendrier.',
        'En cas de conflit : message simple, puis séance suivante.',
      ],
    },
  ]);
  const [accepted, setAccepted] = useState<PlacementAttempt[]>([]);
  const [ghost, setGhost] = useState<{
    attempt: PlacementAttempt;
    status: 'trying' | 'conflict';
    messages?: string[];
  } | null>(null);
  const [scoreFlash, setScoreFlash] = useState<'ok' | 'ko' | null>(null);

  const [draftPayload, setDraftPayload] = useState<unknown | null>(null);
  const [draftFileName, setDraftFileName] = useState<string | null>(null);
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
  const [publishConflicts, setPublishConflicts] = useState<
    Array<{ type: string; label?: string; message: string; period_label?: string }>
  >([]);
  const [showPublishConflictChoice, setShowPublishConflictChoice] = useState(false);

  const genChatEndRef = useRef<HTMLDivElement>(null);
  const [genMessages, setGenMessages] = useState<ChatMsg[]>([
    {
      id: 'gen-welcome',
      role: 'system',
      text: 'Importe un JSON (ex. GLIN), lance le solveur : les séances apparaissent une par une sur le calendrier.',
      detail: ['Le brouillon est créé en base dès qu’une solution est trouvée.'],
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
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    genChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [genMessages]);

  const pushMsg = useCallback((msg: Omit<ChatMsg, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: `${Date.now()}-${Math.random()}` }]);
  }, []);

  const resetBoard = useCallback(() => {
    setStepIndex(-1);
    setPlaying(false);
    setAccepted([]);
    setGhost(null);
    setScoreFlash(null);
  }, []);

  const loadProblem = useCallback(
    (data: unknown, sourceLabel: string) => {
      try {
        const parsed = parseSolverJson(data);
        const { steps: timeline, seed: s } = buildGameTimeline(parsed, { maxTriesPerSeance: 6 });
        setProblem(parsed);
        setSteps(timeline);
        setSeed(s);
        resetBoard();
        setMessages([
          {
            id: `load-${Date.now()}`,
            role: 'user',
            text: `Fichier chargé : ${sourceLabel}`,
          },
          {
            id: `ready-${Date.now()}`,
            role: 'system',
            text: `Partie prête — ${parsed.seances.length} séances. Appuie sur Jouer.`,
            detail: [
              `${parsed.salles.length} salles · ${parsed.enseignants.length} enseignants · ${parsed.creneaux.length} créneaux`,
            ],
          },
        ]);
      } catch (err) {
        pushMsg({
          role: 'conflict',
          text: err instanceof Error ? err.message : 'JSON invalide.',
        });
      }
    },
    [pushMsg, resetBoard],
  );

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

  const loadDraftPayload = (data: unknown, fileName: string) => {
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
        text: `Fichier chargé : ${fileName}`,
      },
      {
        id: `gen-ready-${Date.now()}`,
        role: 'system',
        text: 'Prêt. Clique « Lancer le solveur » pour placer les séances et créer le brouillon.',
      },
    ]);
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text) as unknown;
      if (isDraftRequestJson(data)) {
        loadDraftPayload(data, file.name);
        setMode('generate');
        return;
      }
      loadProblem(data, file.name);
    } catch {
      pushMsg({ role: 'conflict', text: 'Impossible de lire ce fichier JSON.' });
    }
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

  const runDraftGeneration = async () => {
    if (!draftPayload) {
      setDraftError('Importe d’abord un JSON de filières.');
      return;
    }
    setDraftLoading(true);
    setDraftError(null);
    setDraftResult(null);
    setPublishedIds([]);
    resetGenBoard();
    pushGenMsg({ role: 'system', text: 'Solveur CP-SAT en cours…' });
    try {
      const result = await generateSolverDrafts(draftPayload);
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
            conflicts?: Array<{ type: string; label?: string; message: string; period_label?: string }>;
          } | undefined
        )?.conflicts;
        if (Array.isArray(list) && list.length > 0) {
          setPublishConflicts(list);
          setShowPublishConflictChoice(true);
          pushGenMsg({
            role: 'conflict',
            text: 'Conflits à trancher : publier sans les séances en erreur, ou annuler.',
            detail: list.slice(0, 6).map((c) => c.message),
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

  const applyStep = useCallback(
    (step: GameStep) => {
      if (step.kind === 'try') {
        setGhost({ attempt: step.attempt, status: 'trying' });
        setScoreFlash(null);
        pushMsg({
          role: 'try',
          text: `Essai ${step.index + 1}/${step.total} — ${describeAttempt(step.attempt)}`,
        });
        return;
      }
      if (step.kind === 'accepted') {
        setAccepted((prev) => [...prev, step.attempt]);
        setGhost(null);
        setScoreFlash('ok');
        pushMsg({
          role: 'ok',
          text: `OK — ${step.attempt.moduleLabel} placée (${step.attempt.jour} ${step.attempt.heureDebut})`,
        });
        return;
      }
      if (step.kind === 'conflict') {
        const simple = step.conflicts.map((c) => c.message);
        setGhost({ attempt: step.attempt, status: 'conflict', messages: simple });
        setScoreFlash('ko');
        pushMsg({
          role: 'conflict',
          text: `Conflit — ${step.attempt.moduleLabel}`,
          detail: step.conflicts.map((c) => `${c.label} : ${c.message}`),
        });
        return;
      }
      if (step.kind === 'done') {
        setGhost(null);
        setPlaying(false);
        pushMsg({
          role: 'system',
          text: `Terminé — ${step.accepted} placées · ${step.rejected} refusées sur ${step.total}.`,
        });
      }
    },
    [pushMsg],
  );

  const advance = useCallback(() => {
    setStepIndex((prev) => {
      const next = prev + 1;
      if (next >= steps.length) {
        setPlaying(false);
        return prev;
      }
      applyStep(steps[next]);
      return next;
    });
  }, [applyStep, steps]);

  useEffect(() => {
    if (!playing || steps.length === 0) return;
    const timer = window.setTimeout(() => {
      advance();
    }, SPEED_MS[speed]);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, speed, steps.length, advance]);

  useEffect(() => {
    if (!ghost || ghost.status !== 'conflict' || playing) return;
    const t = window.setTimeout(() => setGhost(null), 1600);
    return () => window.clearTimeout(t);
  }, [ghost, playing]);

  const replay = () => {
    if (!problem) return;
    const { steps: timeline, seed: s } = buildGameTimeline(problem, {
      seed: Math.floor(Math.random() * 1e9),
      maxTriesPerSeance: 6,
    });
    setSteps(timeline);
    setSeed(s);
    resetBoard();
    pushMsg({
      role: 'system',
      text: `Nouvelle partie (seed ${s}).`,
    });
  };

  const occurrences = useMemo(() => {
    const placed: DemoOccurrence[] = accepted
      .map((a) => attemptToOccurrence(a, weekStart, 'ok'))
      .filter((x): x is DemoOccurrence => Boolean(x));

    if (ghost) {
      const g = attemptToOccurrence(ghost.attempt, weekStart, ghost.status);
      if (g) placed.push(g);
    }
    return placed;
  }, [accepted, ghost, weekStart]);

  const statusById = useMemo(() => {
    const map: Record<string, 'placed' | 'trying' | 'conflict'> = {};
    if (ghost) {
      map[`solver-${ghost.attempt.seanceId}-${ghost.status}`] = ghost.status;
    }
    return map;
  }, [ghost]);

  const progress = steps.length
    ? Math.min(100, Math.round(((stepIndex + 1) / steps.length) * 100))
    : 0;
  const doneStep = steps.find((s) => s.kind === 'done');
  const currentStep = stepIndex >= 0 ? steps[stepIndex] : null;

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
    <div className="flex h-[calc(100dvh-6.5rem)] flex-col gap-4 lg:h-[calc(100dvh-5.25rem)]">
      <div className="shrink-0 space-y-4">
        <PageHeader
          title="Solver algorithm"
          description={
            mode === 'demo'
              ? 'Jeu de placement : JSON, calendrier et conflits en direct.'
              : 'Génère des brouillons d’emploi du temps multi-filières à partir d’un JSON lié à la base.'
          }
          actions={
            mode === 'demo' ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => loadProblem(allConflictsJson, 'tous les conflits')}
                >
                  Tous les conflits
                </Button>
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
                  Importer JSON
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => loadProblem(SAMPLE_SOLVER_JSON, 'exemple intégré')}
                >
                  Exemple
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => downloadJson(allConflictsJson, 'solver-all-conflicts.json')}
                >
                  Télécharger JSON
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
                />
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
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
            )
          }
        />
        <FilterTabs
          tabs={[
            { id: 'demo', label: 'Démo' },
            { id: 'generate', label: 'Générer brouillons' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>

      {mode === 'generate' ? (
        <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_4px_24px_rgba(26,35,50,0.06)]">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-foam)] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">Chat solveur</p>
                <p className="text-[11px] text-slate-400">
                  {draftFileName ? draftFileName : 'JSON filières → brouillon'}
                </p>
              </div>
              {genFlash === 'ok' && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  +1 placée
                </span>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {genMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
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
                    <ul className="mt-1.5 space-y-1 text-[12px] opacity-95">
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
                  {draftLoading ? 'Solveur…' : 'Lancer le solveur'}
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
                  Charge GLIN puis lance le solveur pour voir le placement animé.
                </p>
              )}
            </div>
          </section>

          <section className="flex min-h-0 flex-col gap-3 overflow-hidden">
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
                      Comme la démo : les séances OR-Tools apparaissent une à une, puis le brouillon est
                      disponible dans Versions.
                    </p>
                    <Button
                      type="button"
                      className="mt-4"
                      disabled={!draftPayload || draftLoading}
                      onClick={() => void runDraftGeneration()}
                    >
                      {draftPayload ? 'Lancer le solveur' : 'Charge GLIN d’abord'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_4px_24px_rgba(26,35,50,0.06)]">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-foam)] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">Chat solveur</p>
                <p className="text-[11px] text-slate-400">Messages · conflits</p>
              </div>
              {scoreFlash && (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    scoreFlash === 'ok'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {scoreFlash === 'ok' ? '+1 placée' : 'conflit'}
                </span>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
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
                    <ul className="mt-1.5 space-y-1 text-[12px] opacity-95">
                      {m.detail.map((d) => (
                        <li key={d} className="leading-snug">
                          {d}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <div className="shrink-0 space-y-3 border-t border-[var(--color-line)] bg-[var(--color-foam)] px-4 py-3">
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[var(--color-sea)] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  disabled={!steps.length || (stepIndex >= steps.length - 1 && !playing)}
                  onClick={() => {
                    if (stepIndex >= steps.length - 1) return;
                    if (playing) {
                      setPlaying(false);
                      return;
                    }
                    setPlaying(true);
                    if (stepIndex < 0) advance();
                  }}
                >
                  {playing ? 'Pause' : 'Jouer'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!steps.length || playing || stepIndex >= steps.length - 1}
                  onClick={() => advance()}
                >
                  Étape
                </Button>
                <Button type="button" variant="ghost" disabled={!problem} onClick={replay}>
                  Rejouer
                </Button>
                <div className="ml-auto flex items-center gap-1 rounded-xl border border-[var(--color-line)] bg-white p-1">
                  {([1, 2, 3] as Speed[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                        speed === s
                          ? 'bg-[var(--color-sea)] text-white'
                          : 'text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      ×{s}
                    </button>
                  ))}
                </div>
              </div>
              {problem ? (
                <p className="text-[11px] text-slate-400">
                  Seed {seed} · {accepted.length} acceptées
                  {doneStep && doneStep.kind === 'done' ? ` · ${doneStep.rejected} refusées` : ''}
                  {currentStep && currentStep.kind !== 'done'
                    ? ` · séance ${currentStep.index + 1}/${currentStep.total}`
                    : ''}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Clique « Tous les conflits » pour lancer le scénario de test.
                </p>
              )}
            </div>
          </section>

          <section className="flex min-h-0 flex-col gap-3 overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">Calendrier de placement</p>
                <p className="text-xs text-slate-400">{formatWeekLabel(weekStart)}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> Tentative
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-red-800">
                  <span className="h-2 w-2 rounded-full bg-red-500" /> Conflit
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-sea-light)] px-2.5 py-1 text-[var(--color-sea-deep)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-sea)]" /> Placée
                </span>
              </div>
            </div>

            <div
              className={`relative min-h-0 flex-1 overflow-hidden rounded-2xl transition ${
                scoreFlash === 'ko' ? 'ring-2 ring-red-300 ring-offset-2' : ''
              } ${scoreFlash === 'ok' ? 'ring-2 ring-emerald-300 ring-offset-2' : ''}`}
            >
              <div className="h-full overflow-hidden">
                <WeekCalendar
                  occurrences={occurrences}
                  weekStart={weekStart}
                  statusById={statusById}
                  maxBodyHeight={900}
                  startHour={8}
                  endHour={19}
                />
              </div>
              {!problem && (
                <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur-[1px]">
                  <div className="mx-6 max-w-sm rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-6 text-center shadow-sm">
                    <p className="text-sm font-semibold text-[var(--color-ink)]">Prêt pour le test</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Charge le fichier avec tous les conflits pour voir chaque message un par un.
                    </p>
                    <Button
                      type="button"
                      className="mt-4"
                      onClick={() => loadProblem(allConflictsJson, 'tous les conflits')}
                    >
                      Tous les conflits
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {ghost?.status === 'conflict' && (
              <div className="shrink-0 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                <p className="font-semibold">Conflit — {ghost.attempt.moduleLabel}</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {(ghost.messages ?? ['Conflit détecté.']).map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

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
