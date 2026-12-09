import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import WeekCalendar from '../../components/calendar/WeekCalendar';
import { formatWeekLabel } from '../../components/calendar/sessionStyles';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import type { DemoOccurrence } from '../../data/demo';
import allConflictsJson from '../../data/solver-all-conflicts.json';
import {
  SAMPLE_SOLVER_JSON,
  buildGameTimeline,
  dateForJour,
  mondayOfCurrentWeek,
  parseSolverJson,
  type GameStep,
  type PlacementAttempt,
  type SolverProblem,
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

function downloadConflictsJson() {
  const blob = new Blob([JSON.stringify(allConflictsJson, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'solver-all-conflicts.json';
  a.click();
  URL.revokeObjectURL(url);
}

export default function SolverAlgorithmPage() {
  const weekStart = useMemo(() => mondayOfCurrentWeek(), []);
  const fileRef = useRef<HTMLInputElement>(null);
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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

  const onFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      loadProblem(JSON.parse(text), file.name);
    } catch {
      pushMsg({ role: 'conflict', text: 'Impossible de lire ce fichier JSON.' });
    }
  };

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

  return (
    <div className="flex h-[calc(100dvh-6.5rem)] flex-col gap-4 lg:h-[calc(100dvh-5.25rem)]">
      <div className="shrink-0">
        <PageHeader
          title="Solver algorithm"
          description="Jeu de placement : JSON, calendrier et conflits en direct."
          actions={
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
              <Button type="button" variant="ghost" onClick={downloadConflictsJson}>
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
          }
        />
      </div>

      {/* Zone jeu figée : seul le chat (et la grille interne) scrollent */}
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
    </div>
  );
}
