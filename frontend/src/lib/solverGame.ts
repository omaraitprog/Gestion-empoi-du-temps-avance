/** Moteur démo « Solver algorithm » — placement séquentiel + contraintes D2–D11. */

export type SolverCreneau = {
  id: number;
  num: number;
  heure_debut: string;
  heure_fin: string;
  ouvert_samedi?: boolean;
};

export type SolverSalle = {
  id: number;
  nom: string;
  type: string;
  capacite: number;
};

export type SolverGroupe = {
  id: number;
  nom: string;
  classe_id?: number | null;
  parent_id?: number | null;
  effectif?: number;
};

export type SolverEnseignant = {
  id: number;
  nom: string;
};

export type SolverSeance = {
  id: number;
  module: number | string;
  type: string;
  groupe?: number;
  groupes?: number[];
  classe_id?: number | null;
  effectif?: number;
  enseignants_possibles: number[];
  duree_creneaux?: number;
  parallel_key?: string | null;
  en_ligne?: boolean;
  /** Placement déjà proposé (séances « aléatoires » pré-positionnées). */
  jour?: string;
  creneau?: number;
  salle?: number | null;
  enseignant?: number;
};

export type SolverIndispo = {
  enseignant: number;
  jour: string;
  creneau: number;
  stricte?: boolean;
};

export type SolverProblem = {
  jours: string[];
  creneaux: SolverCreneau[];
  salles: SolverSalle[];
  groupes: SolverGroupe[];
  enseignants: SolverEnseignant[];
  seances: SolverSeance[];
  indisponibilites: SolverIndispo[];
  jours_bloques: string[];
  max_creneaux_par_jour: number;
};

export type PlacementAttempt = {
  seanceId: number;
  moduleLabel: string;
  type: string;
  jour: string;
  creneauId: number;
  creneauNum: number;
  heureDebut: string;
  heureFin: string;
  salleId: number | null;
  salleNom: string | null;
  enseignantId: number;
  enseignantNom: string;
  groupes: number[];
  groupesNoms: string[];
  online: boolean;
  parallelKey: string | null;
  effectif: number;
};

export type ConstraintHit = {
  code: string;
  label: string;
  message: string;
};

export type GameStep =
  | {
      kind: 'try';
      attempt: PlacementAttempt;
      index: number;
      total: number;
    }
  | {
      kind: 'accepted';
      attempt: PlacementAttempt;
      index: number;
      total: number;
    }
  | {
      kind: 'conflict';
      attempt: PlacementAttempt;
      conflicts: ConstraintHit[];
      index: number;
      total: number;
    }
  | {
      kind: 'done';
      accepted: number;
      rejected: number;
      total: number;
    };

const JOURS_DEFAUT = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const TYPES_SALLE_TP = new Set(['tp', 'computer', 'lab', 'info', 'informatique']);
const TYPES_SALLE_COURS = new Set([
  'amphi',
  'cours',
  'classroom',
  'td',
  'salle',
  'lecture',
  'amphitheatre',
  'amphithéâtre',
]);

const DAY_OFFSET: Record<string, number> = {
  lundi: 0,
  mardi: 1,
  mercredi: 2,
  jeudi: 3,
  vendredi: 4,
  samedi: 5,
  dimanche: 6,
};

function asInt(value: unknown, label: string): number {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label} invalide : ${String(value)}`);
  return Math.trunc(n);
}

/** JSON admin « Générer brouillons » (filières / codes), pas le format démo solveur. */
export function isDraftRequestJson(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.filieres) || obj.filieres.length === 0) return false;
  return obj.filieres.every(
    (f) => f && typeof f === 'object' && typeof (f as { program_code?: unknown }).program_code === 'string',
  );
}

function normalizeDay(value: string) {
  return value.toLowerCase().trim();
}

export function mondayOfCurrentWeek(ref = new Date()): Date {
  const d = new Date(ref);
  d.setHours(12, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function dateForJour(weekStart: Date, jour: string): string {
  const offset = DAY_OFFSET[normalizeDay(jour)] ?? 0;
  const d = new Date(weekStart);
  d.setDate(weekStart.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function salleCompatible(type: string, enLigne: boolean, salle: SolverSalle): boolean {
  if (enLigne) return true;
  const stype = type.toLowerCase();
  const rtype = salle.type.toLowerCase();
  if (stype === 'tp' || stype.split('|').includes('tp')) {
    return TYPES_SALLE_TP.has(rtype);
  }
  if (['cours', 'td', 'cm', 'cours/td', 'cm/td'].includes(stype)) {
    if (TYPES_SALLE_TP.has(rtype)) return false;
    return TYPES_SALLE_COURS.has(rtype) || !TYPES_SALLE_TP.has(rtype);
  }
  return true;
}

function groupesEnConflit(
  groupes: Map<number, SolverGroupe>,
  a: number[],
  b: number[],
): boolean {
  const setA = new Set(a);
  const setB = new Set(b);
  for (const id of setA) {
    if (setB.has(id)) return true;
  }

  function ancetres(gid: number): Set<number> {
    const seen = new Set<number>();
    let cur: number | null | undefined = gid;
    while (cur != null && !seen.has(cur)) {
      seen.add(cur);
      cur = groupes.get(cur)?.parent_id ?? null;
    }
    return seen;
  }

  for (const ga of setA) {
    const ancA = ancetres(ga);
    for (const gb of setB) {
      if (ancA.has(gb) || ancetres(gb).has(ga)) return true;
    }
  }
  return false;
}

function occupiedCreneaux(
  debut: SolverCreneau,
  duree: number,
  ordered: SolverCreneau[],
): SolverCreneau[] | null {
  const idx = ordered.findIndex((c) => c.id === debut.id || c.num === debut.num);
  if (idx < 0 || idx + duree > ordered.length) return null;
  const slice = ordered.slice(idx, idx + duree);
  if (duree > 1) {
    for (let i = 1; i < slice.length; i += 1) {
      if (slice[i].num !== slice[i - 1].num + 1) return null;
    }
  }
  return slice;
}

function resolveCreneau(problem: SolverProblem, ref: number): SolverCreneau | undefined {
  return problem.creneaux.find((c) => c.id === ref || c.num === ref);
}

/** Parse le JSON d’entrée solveur (ou une liste de séances seule). */
export function parseSolverJson(raw: unknown): SolverProblem {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Le fichier doit être un objet JSON.');
  }
  const data = raw as Record<string, unknown>;

  const params = (data.parametres as Record<string, unknown> | undefined) ?? {};
  const jours = ((data.jours as string[] | undefined) ?? JOURS_DEFAUT).map(normalizeDay);

  let creneaux = (data.creneaux as SolverCreneau[] | undefined) ?? [];
  if (!creneaux.length) {
    creneaux = [
      { id: 1, num: 1, heure_debut: '08:30', heure_fin: '10:15', ouvert_samedi: true },
      { id: 2, num: 2, heure_debut: '10:30', heure_fin: '12:15', ouvert_samedi: true },
      { id: 3, num: 3, heure_debut: '14:30', heure_fin: '16:15', ouvert_samedi: false },
      { id: 4, num: 4, heure_debut: '16:30', heure_fin: '18:15', ouvert_samedi: false },
    ];
  }

  if (isDraftRequestJson(data)) {
    throw new Error(
      'Ce JSON est un fichier « Générer brouillons » (filières). Ouvre l’onglet Générer brouillons pour l’importer.',
    );
  }

  const sallesRaw = (data.salles as unknown[] | undefined) ?? [];
  if (sallesRaw.some((s) => typeof s === 'string')) {
    throw new Error(
      'Les salles doivent être des objets { id, nom, type, capacite }. Pour glin_draft_request.json, utilise l’onglet Générer brouillons.',
    );
  }

  const salles = (sallesRaw as SolverSalle[]).map((s) => ({
    ...s,
    id: asInt(s.id, 'salle.id'),
    type: String(s.type || 'classroom').toLowerCase(),
    capacite: asInt(s.capacite ?? 0, 'salle.capacite'),
    nom: String(s.nom ?? s.id),
  }));

  const groupesList = ((data.groupes as SolverGroupe[] | undefined) ?? []).map((g) => ({
    ...g,
    id: asInt(g.id, 'groupe.id'),
    nom: String(g.nom ?? g.id),
    parent_id: g.parent_id == null ? null : asInt(g.parent_id, 'groupe.parent_id'),
    classe_id: g.classe_id == null ? null : asInt(g.classe_id, 'groupe.classe_id'),
    effectif: asInt(g.effectif ?? 0, 'groupe.effectif'),
  }));

  const enseignants = ((data.enseignants as SolverEnseignant[] | undefined) ?? []).map((e) => ({
    id: asInt(e.id, 'enseignant.id'),
    nom: String(e.nom ?? e.id),
  }));

  const seancesRaw = (data.seances as SolverSeance[] | undefined) ?? [];
  if (!seancesRaw.length) throw new Error('Aucune séance dans le fichier (clé « seances »).');

  const seances: SolverSeance[] = seancesRaw.map((s) => {
    const id = asInt(s.id, 'seance.id');
    let groupes: number[] = [];
    if (s.groupes?.length) groupes = s.groupes.map((g) => asInt(g, 'seance.groupes'));
    else if (s.groupe != null) groupes = [asInt(s.groupe, 'seance.groupe')];
    if (!groupes.length) throw new Error(`Séance ${id} : aucun groupe.`);

    const ens = (s.enseignants_possibles ?? []).map((e) => asInt(e, 'enseignants_possibles'));
    if (!ens.length) throw new Error(`Séance ${id} : aucun enseignant possible.`);

    for (const e of ens) {
      if (!enseignants.some((x) => x.id === e)) enseignants.push({ id: e, nom: String(e) });
    }

    return {
      ...s,
      id,
      module: s.module ?? id,
      type: String(s.type || 'cours').toLowerCase(),
      groupes,
      effectif: asInt(s.effectif ?? 0, 'effectif'),
      enseignants_possibles: ens,
      duree_creneaux: Math.max(1, asInt(s.duree_creneaux ?? 1, 'duree_creneaux')),
      en_ligne: Boolean(s.en_ligne),
      parallel_key: s.parallel_key ? String(s.parallel_key) : null,
    };
  });

  if (!salles.length) {
    salles.push(
      { id: 1, nom: 'Amphi 1', type: 'amphi', capacite: 120 },
      { id: 2, nom: 'Salle 101', type: 'classroom', capacite: 40 },
      { id: 3, nom: 'INFO1', type: 'computer', capacite: 28 },
    );
  }

  if (!groupesList.length) {
    const seen = new Set<number>();
    for (const s of seances) {
      for (const gid of s.groupes ?? []) {
        if (seen.has(gid)) continue;
        seen.add(gid);
        groupesList.push({
          id: gid,
          nom: `Groupe ${gid}`,
          parent_id: null,
          classe_id: null,
          effectif: s.effectif ?? 0,
        });
      }
    }
  }

  return {
    jours,
    creneaux: [...creneaux].sort((a, b) => a.num - b.num),
    salles,
    groupes: groupesList,
    enseignants,
    seances,
    indisponibilites: ((data.indisponibilites as SolverIndispo[] | undefined) ?? []).map((i) => ({
      enseignant: asInt(i.enseignant, 'indispo.enseignant'),
      jour: normalizeDay(String(i.jour)),
      creneau: asInt(i.creneau, 'indispo.creneau'),
      stricte: i.stricte !== false,
    })),
    jours_bloques: ((data.jours_bloques as string[] | undefined) ?? []).map(normalizeDay),
    max_creneaux_par_jour: asInt(params.max_creneaux_par_jour ?? 3, 'max_creneaux_par_jour'),
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** RNG déterministe (mulberry32). */
export function createRng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function buildAttempt(
  problem: SolverProblem,
  seance: SolverSeance,
  jour: string,
  debut: SolverCreneau,
  occupied: SolverCreneau[],
  salle: SolverSalle | null,
  enseignantId: number,
): PlacementAttempt {
  const groupesMap = new Map(problem.groupes.map((g) => [g.id, g]));
  const ens = problem.enseignants.find((e) => e.id === enseignantId);
  const gids = seance.groupes ?? [];
  return {
    seanceId: seance.id,
    moduleLabel: String(seance.module),
    type: seance.type,
    jour,
    creneauId: debut.id,
    creneauNum: debut.num,
    heureDebut: occupied[0].heure_debut,
    heureFin: occupied[occupied.length - 1].heure_fin,
    salleId: salle?.id ?? null,
    salleNom: salle?.nom ?? null,
    enseignantId,
    enseignantNom: ens?.nom ?? String(enseignantId),
    groupes: gids,
    groupesNoms: gids.map((id) => groupesMap.get(id)?.nom ?? String(id)),
    online: Boolean(seance.en_ligne),
    parallelKey: seance.parallel_key ?? null,
    effectif: seance.effectif ?? 0,
  };
}

/** Génère une tentative de placement (aléatoire ou depuis le JSON). */
export function proposePlacement(
  problem: SolverProblem,
  seance: SolverSeance,
  rng: () => number,
): PlacementAttempt | null {
  const ordered = problem.creneaux;
  const joursUtiles = problem.jours.filter((j) => !problem.jours_bloques.includes(j));

  if (seance.jour && seance.creneau != null && seance.enseignant != null) {
    const jour = normalizeDay(seance.jour);
    const debut = resolveCreneau(problem, seance.creneau);
    if (!debut) return null;
    const occupied = occupiedCreneaux(debut, seance.duree_creneaux ?? 1, ordered);
    if (!occupied) return null;
    const salle =
      seance.en_ligne || seance.salle == null
        ? null
        : (problem.salles.find((s) => s.id === seance.salle) ?? null);
    return buildAttempt(problem, seance, jour, debut, occupied, salle, seance.enseignant);
  }

  const candidates: Array<{
    jour: string;
    debut: SolverCreneau;
    occupied: SolverCreneau[];
    salle: SolverSalle | null;
    enseignantId: number;
  }> = [];

  for (const jour of joursUtiles) {
    for (const debut of ordered) {
      if (jour === 'samedi' && debut.ouvert_samedi === false) continue;
      const occupied = occupiedCreneaux(debut, seance.duree_creneaux ?? 1, ordered);
      if (!occupied) continue;
      if (jour === 'samedi' && occupied.some((c) => c.ouvert_samedi === false)) continue;

      const sallesOk: Array<SolverSalle | null> = seance.en_ligne
        ? [null]
        : problem.salles.filter(
            (s) =>
              salleCompatible(seance.type, false, s) && s.capacite >= (seance.effectif ?? 0),
          );

      if (!sallesOk.length) continue;

      for (const salle of sallesOk) {
        for (const ens of seance.enseignants_possibles) {
          candidates.push({ jour, debut, occupied, salle, enseignantId: ens });
        }
      }
    }
  }

  if (!candidates.length) return null;
  const pick = shuffle(candidates, rng)[0];
  return buildAttempt(
    problem,
    seance,
    pick.jour,
    pick.debut,
    pick.occupied,
    pick.salle,
    pick.enseignantId,
  );
}

export function checkConstraints(
  problem: SolverProblem,
  attempt: PlacementAttempt,
  accepted: PlacementAttempt[],
): ConstraintHit[] {
  const hits: ConstraintHit[] = [];
  const groupesMap = new Map(problem.groupes.map((g) => [g.id, g]));
  const debut = resolveCreneau(problem, attempt.creneauId);
  if (!debut) {
    hits.push({
      code: 'D1',
      label: 'Créneau invalide',
      message: 'Ce créneau n’existe pas dans la grille.',
    });
    return hits;
  }

  const seance = problem.seances.find((s) => s.id === attempt.seanceId);
  const duree = seance?.duree_creneaux ?? 1;
  const occ = occupiedCreneaux(debut, duree, problem.creneaux) ?? [debut];
  const occIds = new Set(occ.map((c) => c.id));

  // D10 jours bloqués / samedi
  if (problem.jours_bloques.includes(attempt.jour)) {
    hits.push({
      code: 'D10',
      label: 'Jour bloqué',
      message: `Le ${attempt.jour} est un jour bloqué : aucune séance n’y est autorisée.`,
    });
  }
  if (attempt.jour === 'samedi' && occ.some((c) => c.ouvert_samedi === false)) {
    hits.push({
      code: 'D10',
      label: 'Samedi fermé',
      message: `Le créneau de l’après-midi (${attempt.heureDebut}) n’est pas ouvert le samedi.`,
    });
  }

  // D5 / D6 salle
  if (!attempt.online) {
    if (attempt.salleId == null) {
      hits.push({
        code: 'D5',
        label: 'Salle manquante',
        message: 'Cette séance en présentiel n’a pas de salle.',
      });
    } else {
      const salle = problem.salles.find((s) => s.id === attempt.salleId);
      if (!salle) {
        hits.push({
          code: 'D5',
          label: 'Salle inconnue',
          message: 'La salle choisie est introuvable.',
        });
      } else {
        if (!salleCompatible(attempt.type, false, salle)) {
          hits.push({
            code: 'D6',
            label: 'Mauvais type de salle',
            message:
              attempt.type === 'tp'
                ? `Un TP ne peut pas se faire dans « ${salle.nom} » (${salle.type}).`
                : `La séance « ${attempt.type} » ne convient pas à « ${salle.nom} » (${salle.type}).`,
          });
        }
        if (salle.capacite < attempt.effectif) {
          hits.push({
            code: 'D5',
            label: 'Salle trop petite',
            message: `« ${salle.nom} » a ${salle.capacite} places, mais il y a ${attempt.effectif} étudiants.`,
          });
        }
      }
    }
  }

  // D9 indisponibilités strictes
  for (const ind of problem.indisponibilites) {
    if (!ind.stricte) continue;
    if (ind.enseignant !== attempt.enseignantId || ind.jour !== attempt.jour) continue;
    const cref = resolveCreneau(problem, ind.creneau);
    if (!cref) continue;
    if (occIds.has(cref.id) || occ.some((c) => c.num === cref.num)) {
      hits.push({
        code: 'D9',
        label: 'Enseignant indisponible',
        message: `${attempt.enseignantNom} n’est pas disponible le ${attempt.jour} à ${cref.heure_debut}.`,
      });
    }
  }

  for (const other of accepted) {
    const otherDebut = resolveCreneau(problem, other.creneauId);
    if (!otherDebut || other.jour !== attempt.jour) continue;
    const otherSeance = problem.seances.find((s) => s.id === other.seanceId);
    const otherOcc =
      occupiedCreneaux(otherDebut, otherSeance?.duree_creneaux ?? 1, problem.creneaux) ?? [
        otherDebut,
      ];
    const overlap = otherOcc.some((c) => occIds.has(c.id));
    if (!overlap) continue;

    // D2 enseignant
    if (other.enseignantId === attempt.enseignantId) {
      hits.push({
        code: 'D2',
        label: 'Enseignant déjà pris',
        message: `${attempt.enseignantNom} a déjà une séance à cette heure (« ${other.moduleLabel} »).`,
      });
    }

    // D3 salle
    if (
      !attempt.online &&
      !other.online &&
      attempt.salleId != null &&
      other.salleId === attempt.salleId
    ) {
      hits.push({
        code: 'D3',
        label: 'Salle déjà prise',
        message: `La salle « ${attempt.salleNom} » est déjà occupée à cette heure.`,
      });
    }

    // D4 groupes
    if (groupesEnConflit(groupesMap, attempt.groupes, other.groupes)) {
      const noms = attempt.groupesNoms.join(', ');
      hits.push({
        code: 'D4',
        label: 'Groupe déjà pris',
        message: `Le groupe ${noms} a déjà une séance à cette heure.`,
      });
    }
  }

  // D7 max créneaux / jour enseignant
  {
    const slots = new Set<number>();
    for (const other of accepted) {
      if (other.enseignantId !== attempt.enseignantId || other.jour !== attempt.jour) continue;
      const od = resolveCreneau(problem, other.creneauId);
      const os = problem.seances.find((s) => s.id === other.seanceId);
      const oo = od
        ? (occupiedCreneaux(od, os?.duree_creneaux ?? 1, problem.creneaux) ?? [od])
        : [];
      for (const c of oo) slots.add(c.id);
    }
    for (const c of occ) slots.add(c.id);
    if (slots.size > problem.max_creneaux_par_jour) {
      hits.push({
        code: 'D7',
        label: 'Trop de séances (enseignant)',
        message: `${attempt.enseignantNom} a déjà ${problem.max_creneaux_par_jour} créneaux le ${attempt.jour} (maximum atteint).`,
      });
    }
  }

  // D8 max créneaux / jour groupe
  for (const gid of attempt.groupes) {
    const slots = new Set<number>();
    for (const other of accepted) {
      if (other.jour !== attempt.jour || !other.groupes.includes(gid)) continue;
      const od = resolveCreneau(problem, other.creneauId);
      const os = problem.seances.find((s) => s.id === other.seanceId);
      const oo = od
        ? (occupiedCreneaux(od, os?.duree_creneaux ?? 1, problem.creneaux) ?? [od])
        : [];
      for (const c of oo) slots.add(c.id);
    }
    for (const c of occ) slots.add(c.id);
    if (slots.size > problem.max_creneaux_par_jour) {
      const nom = groupesMap.get(gid)?.nom ?? String(gid);
      hits.push({
        code: 'D8',
        label: 'Trop de séances (groupe)',
        message: `Le groupe ${nom} a déjà ${problem.max_creneaux_par_jour} créneaux le ${attempt.jour} (maximum atteint).`,
      });
    }
  }

  // D11 parallel_key : si d'autres séances même clé déjà acceptées, doivent partager jour/début
  if (attempt.parallelKey) {
    const siblings = accepted.filter((a) => a.parallelKey === attempt.parallelKey);
    for (const sib of siblings) {
      if (sib.jour !== attempt.jour || sib.creneauId !== attempt.creneauId) {
        hits.push({
          code: 'D11',
          label: 'TD/TP pas en parallèle',
          message: `Ces séances doivent être en même temps. L’autre est le ${sib.jour} à ${sib.heureDebut}, celle-ci le ${attempt.jour} à ${attempt.heureDebut}.`,
        });
      }
    }
  }

  // Dédupliquer par code+message
  const seen = new Set<string>();
  return hits.filter((h) => {
    const k = `${h.code}|${h.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Construit la timeline du jeu : pour chaque séance, 1–N tentatives aléatoires
 * jusqu’à acceptation ou épuisement (affiche le conflit puis passe à la suivante).
 */
export function buildGameTimeline(
  problem: SolverProblem,
  options?: { seed?: number; maxTriesPerSeance?: number },
): { steps: GameStep[]; seed: number } {
  const seed = options?.seed ?? Math.floor(Math.random() * 1e9);
  const rng = createRng(seed);
  const maxTries = options?.maxTriesPerSeance ?? 8;
  const steps: GameStep[] = [];
  const accepted: PlacementAttempt[] = [];
  let rejected = 0;
  const total = problem.seances.length;

  problem.seances.forEach((seance, index) => {
    let placed = false;
    const hasPreset = Boolean(seance.jour && seance.creneau != null && seance.enseignant != null);
    const tries = hasPreset ? 1 : maxTries;

    for (let t = 0; t < tries; t += 1) {
      const attempt = proposePlacement(problem, seance, rng);
      if (!attempt) {
        steps.push({
          kind: 'conflict',
          attempt: {
            seanceId: seance.id,
            moduleLabel: String(seance.module),
            type: seance.type,
            jour: '—',
            creneauId: -1,
            creneauNum: 0,
            heureDebut: '—',
            heureFin: '—',
            salleId: null,
            salleNom: null,
            enseignantId: seance.enseignants_possibles[0] ?? 0,
            enseignantNom: '—',
            groupes: seance.groupes ?? [],
            groupesNoms: (seance.groupes ?? []).map(String),
            online: Boolean(seance.en_ligne),
            parallelKey: seance.parallel_key ?? null,
            effectif: seance.effectif ?? 0,
          },
          conflicts: [
            {
              code: 'D1/D5/D6',
              label: 'Aucun créneau',
              message: `Aucun placement faisable pour la séance #${seance.id}.`,
            },
          ],
          index,
          total,
        });
        rejected += 1;
        placed = true; // stop tries
        break;
      }

      steps.push({ kind: 'try', attempt, index, total });
      const conflicts = checkConstraints(problem, attempt, accepted);
      if (conflicts.length === 0) {
        accepted.push(attempt);
        steps.push({ kind: 'accepted', attempt, index, total });
        placed = true;
        break;
      }
      steps.push({ kind: 'conflict', attempt, conflicts, index, total });
    }

    if (!placed) rejected += 1;
  });

  steps.push({
    kind: 'done',
    accepted: accepted.length,
    rejected,
    total,
  });

  return { steps, seed };
}

export const SAMPLE_SOLVER_JSON = {
  jours: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  creneaux: [
    { id: 1, num: 1, heure_debut: '08:30', heure_fin: '10:15', ouvert_samedi: true },
    { id: 2, num: 2, heure_debut: '10:30', heure_fin: '12:15', ouvert_samedi: true },
    { id: 3, num: 3, heure_debut: '14:30', heure_fin: '16:15', ouvert_samedi: false },
    { id: 4, num: 4, heure_debut: '16:30', heure_fin: '18:15', ouvert_samedi: false },
  ],
  salles: [
    { id: 1, nom: 'Amphi 1', type: 'amphi', capacite: 120 },
    { id: 2, nom: 'Salle 101', type: 'classroom', capacite: 40 },
    { id: 3, nom: 'INFO1', type: 'computer', capacite: 28 },
    { id: 4, nom: 'INFO2', type: 'computer', capacite: 28 },
  ],
  groupes: [
    { id: 10, nom: 'GLIN-S1', classe_id: 10, parent_id: null, effectif: 48 },
    { id: 11, nom: 'G1', classe_id: 10, parent_id: 10, effectif: 24 },
    { id: 12, nom: 'G2', classe_id: 10, parent_id: 10, effectif: 24 },
  ],
  enseignants: [
    { id: 1, nom: 'Alice' },
    { id: 2, nom: 'Bob' },
    { id: 3, nom: 'Carla' },
  ],
  seances: [
    {
      id: 101,
      module: 1,
      type: 'cours',
      groupes: [10, 11, 12],
      effectif: 48,
      enseignants_possibles: [1],
      duree_creneaux: 1,
    },
    {
      id: 102,
      module: 1,
      type: 'td',
      groupes: [11],
      effectif: 24,
      enseignants_possibles: [1, 2],
      parallel_key: 'mod1-td',
    },
    {
      id: 103,
      module: 1,
      type: 'td',
      groupes: [12],
      effectif: 24,
      enseignants_possibles: [2],
      parallel_key: 'mod1-td',
    },
    {
      id: 104,
      module: 2,
      type: 'tp',
      groupes: [11],
      effectif: 24,
      enseignants_possibles: [3],
      parallel_key: 'mod2-tp',
    },
    {
      id: 105,
      module: 2,
      type: 'tp',
      groupes: [12],
      effectif: 24,
      enseignants_possibles: [1, 2],
      parallel_key: 'mod2-tp',
    },
    {
      id: 106,
      module: 3,
      type: 'cours',
      groupes: [10, 11, 12],
      effectif: 48,
      enseignants_possibles: [2],
    },
    {
      id: 201,
      module: 9,
      type: 'cours',
      groupes: [10],
      effectif: 48,
      enseignants_possibles: [1],
      jour: 'lundi',
      creneau: 1,
      salle: 1,
      enseignant: 1,
    },
    {
      id: 202,
      module: 9,
      type: 'td',
      groupes: [11],
      effectif: 24,
      enseignants_possibles: [1],
      jour: 'lundi',
      creneau: 1,
      salle: 2,
      enseignant: 1,
    },
  ],
  indisponibilites: [
    { enseignant: 1, jour: 'mardi', creneau: 3, stricte: true },
    { enseignant: 1, jour: 'mardi', creneau: 4, stricte: true },
  ],
  jours_bloques: [],
  parametres: { max_creneaux_par_jour: 3, timeout_s: 60 },
};
