import api from './client';

export type SolverDraftVersion = {
  id: string;
  program_code: string;
  number: number;
  sessions_count: number;
};

export type SolverDraftPlacement = {
  seance_id: number;
  jour: string;
  creneau: number;
  heure_debut: string;
  heure_fin: string;
  type: string;
  module: string;
  module_title?: string | null;
  program_code: string;
  salle: string | null;
  enseignant: string;
  groupes: string[];
  online: boolean;
};

export type SolverDraftConflict = {
  type: string;
  label?: string;
  message: string;
  period_label?: string;
  program_code?: string | null;
  module?: string | null;
  candidate_session_id?: string;
  session_id?: string | number | null;
};

export type SolverDraftResult = {
  statut: string;
  versions: SolverDraftVersion[];
  placements?: SolverDraftPlacement[];
  meta?: {
    nb_seances_entree?: number;
    nb_seances_placees?: number;
    objectif?: number;
    temps_s?: number;
    ortools?: string;
  } | null;
  contraintes_bloquees?: string[];
  conflicts?: SolverDraftConflict[];
};

export async function generateSolverDrafts(payload: unknown): Promise<SolverDraftResult> {
  const { data } = await api.post<{ data: SolverDraftResult }>('/api/admin/solver/drafts', payload, {
    timeout: 180_000,
  });
  return data.data;
}

export async function publishVersion(payload: {
  id: string;
  effective_from: string;
  reason: string;
  drop_conflicts?: boolean;
}): Promise<{ id: string; status: string; program?: string; number?: number; dropped_sessions?: number }> {
  const { data } = await api.post<{
    data: { id: string; status: string; program?: string; number?: number; dropped_sessions?: number };
  }>(`/api/versions/${payload.id}/publish`, {
    effective_from: payload.effective_from,
    reason: payload.reason,
    drop_conflicts: payload.drop_conflicts ?? false,
  });
  return data.data;
}
