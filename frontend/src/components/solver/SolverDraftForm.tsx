import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import Button from '../ui/Button';

type Program = { id: number; code: string; name: string; active: boolean };
type Track = {
  id: number;
  program_id: number;
  semester: number;
  regime: string;
  active: boolean;
  program: { id: number; code: string; name: string };
  academic_year: { label: string };
};
type ModuleRow = {
  id: number;
  code: string | null;
  title: string;
  active: boolean;
  annual_tracks: { id: number }[];
  teachers?: { id: number; name: string }[];
};
type RoomRow = { id: number; name: string; active: boolean };
type StaffRow = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  roles: { role: string }[];
};
type ChargeDraft = {
  cours: number;
  td: number;
  tp: number;
};
type ModuleDraft = {
  included: boolean;
  charges: ChargeDraft;
  teacherIds: number[];
};

export type SolverDraftFormPayload = {
  valid_from: string;
  valid_to: string;
  parametres: { timeout_s: number; max_creneaux_par_jour: number };
  filieres: {
    program_code: string;
    annual_track_id: number;
    effectif?: number;
    modules: {
      module_code: string;
      charges: { type: string; creneaux_par_semaine: number; necessite_groupes?: boolean }[];
      enseignants: string[];
    }[];
  }[];
  salles: string[];
  indisponibilites: [];
  jours_bloques: [];
};

const fieldClass =
  'w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-sea)] focus:ring-2 focus:ring-[var(--color-sea)]/20';

const MAX_CHARGE = 6;

function defaultCharges(): ChargeDraft {
  return { cours: 1, td: 1, tp: 0 };
}

function clampCharge(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_CHARGE, Math.max(0, Math.trunc(value)));
}

export default function SolverDraftForm({
  disabled,
  onGenerate,
}: {
  disabled?: boolean;
  onGenerate: (payload: SolverDraftFormPayload, label: string) => void;
}) {
  const references = useQuery({
    queryKey: ['admin-academic-references'],
    queryFn: async () =>
      (await api.get<{ programs: Program[]; annual_tracks: Track[] }>('/api/admin/references')).data,
  });
  const resources = useQuery({
    queryKey: ['admin-resources'],
    queryFn: async () =>
      (await api.get<{ modules: ModuleRow[]; rooms: RoomRow[] }>('/api/admin/references/resources')).data,
  });
  const staff = useQuery({
    queryKey: ['admin-staff'],
    queryFn: async () => (await api.get<{ data: StaffRow[] }>('/api/admin/staff')).data.data,
  });

  const programs = (references.data?.programs ?? []).filter((program) => program.active);
  const tracks = (references.data?.annual_tracks ?? []).filter((track) => track.active);
  const rooms = (resources.data?.rooms ?? []).filter((room) => room.active);
  const teachers = (staff.data ?? []).filter(
    (person) => person.active && person.roles.some((role) => role.role === 'teacher'),
  );

  const [programId, setProgramId] = useState<number | ''>('');
  const [trackId, setTrackId] = useState<number | ''>('');
  const [validFrom, setValidFrom] = useState('2026-09-15');
  const [validTo, setValidTo] = useState('2026-12-20');
  const [effectif, setEffectif] = useState('');
  const [roomIds, setRoomIds] = useState<number[]>([]);
  const [moduleDrafts, setModuleDrafts] = useState<Record<number, ModuleDraft>>({});
  const [showAllTeachers, setShowAllTeachers] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const selectedProgramId = programId || programs[0]?.id || '';
  const programTracks = tracks.filter((track) => track.program_id === selectedProgramId);
  const selectedTrackId = trackId && programTracks.some((track) => track.id === trackId) ? trackId : (programTracks[0]?.id ?? '');
  const selectedTrack = programTracks.find((track) => track.id === selectedTrackId);
  const modules = useMemo(
    () =>
      (resources.data?.modules ?? []).filter(
        (module) => module.active && module.code && module.annual_tracks.some((track) => track.id === selectedTrackId),
      ),
    [resources.data?.modules, selectedTrackId],
  );

  useEffect(() => {
    if (rooms.length && roomIds.length === 0) {
      setRoomIds(rooms.map((room) => room.id));
    }
  }, [roomIds.length, rooms]);

  useEffect(() => {
    setModuleDrafts((current) => {
      const next: Record<number, ModuleDraft> = {};
      for (const module of modules) {
        next[module.id] = current[module.id] ?? {
          included: true,
          charges: defaultCharges(),
          teacherIds: (module.teachers ?? []).map((teacher) => teacher.id),
        };
      }
      return next;
    });
  }, [modules]);

  const loading = references.isPending || resources.isPending || staff.isPending;
  const loadError = references.isError || resources.isError || staff.isError;

  function updateModule(moduleId: number, patch: Partial<ModuleDraft>) {
    setModuleDrafts((current) => ({
      ...current,
      [moduleId]: { ...current[moduleId], ...patch },
    }));
  }

  function toggleTeacher(moduleId: number, teacherId: number) {
    const draft = moduleDrafts[moduleId];
    if (!draft) return;
    const teacherIds = draft.teacherIds.includes(teacherId)
      ? draft.teacherIds.filter((id) => id !== teacherId)
      : [...draft.teacherIds, teacherId];
    updateModule(moduleId, { teacherIds });
  }

  function submit() {
    setError(null);
    if (!selectedTrack) {
      setError('Choisissez une filière.');
      return;
    }
    if (!validFrom) {
      setError('La date de début est obligatoire.');
      return;
    }
    const selectedRooms = rooms.filter((room) => roomIds.includes(room.id));
    if (selectedRooms.length === 0) {
      setError('Sélectionnez au moins une salle.');
      return;
    }

    const selectedModules = modules.filter((module) => moduleDrafts[module.id]?.included);
    if (selectedModules.length === 0) {
      setError('Sélectionnez au moins un module.');
      return;
    }

    const payloadModules = [];
    for (const module of selectedModules) {
      const draft = moduleDrafts[module.id];
      const cours = clampCharge(draft.charges.cours);
      const td = clampCharge(draft.charges.td);
      const tp = clampCharge(draft.charges.tp);
      const charges = [
        cours > 0 ? { type: 'cours', creneaux_par_semaine: cours } : null,
        td > 0 ? { type: 'td', creneaux_par_semaine: td, necessite_groupes: true } : null,
        tp > 0 ? { type: 'tp', creneaux_par_semaine: tp, necessite_groupes: true } : null,
      ].filter((charge): charge is NonNullable<typeof charge> => Boolean(charge));
      if (charges.length === 0) {
        setError(`Indiquez au moins une charge pour ${module.title}.`);
        return;
      }
      const emails = teachers.filter((teacher) => draft.teacherIds.includes(teacher.id)).map((teacher) => teacher.email);
      if (emails.length === 0) {
        setError(`Affectez au moins un enseignant à ${module.title}.`);
        return;
      }
      payloadModules.push({
        module_code: module.code as string,
        charges,
        enseignants: emails,
      });
    }

    const payload: SolverDraftFormPayload = {
      valid_from: validFrom,
      valid_to: validTo,
      parametres: { timeout_s: 90, max_creneaux_par_jour: 3 },
      filieres: [
        {
          program_code: selectedTrack.program.code,
          annual_track_id: selectedTrack.id,
          ...(effectif ? { effectif: Number(effectif) } : {}),
          modules: payloadModules,
        },
      ],
      salles: selectedRooms.map((room) => room.name),
      indisponibilites: [],
      jours_bloques: [],
    };

    onGenerate(payload, `${selectedTrack.program.code} · ${selectedModules.length} module(s)`);
  }

  if (loading) {
    return <p className="text-sm text-slate-500">Chargement des filières, modules et salles…</p>;
  }
  if (loadError) {
    return (
      <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
        Impossible de charger les données nécessaires à la génération.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-ink)]">Données de la filière</p>
        <p className="mt-1 text-xs text-slate-500">
          Les groupes et la grille horaire sont lus depuis les référentiels. Les indisponibilités hebdomadaires des
          enseignants sont prises en compte automatiquement.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Filière</span>
          <select
            className={fieldClass}
            value={selectedProgramId}
            onChange={(event) => {
              setProgramId(Number(event.target.value));
              setTrackId('');
            }}
          >
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.code} · {program.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Parcours</span>
          <select
            className={fieldClass}
            value={selectedTrackId}
            onChange={(event) => setTrackId(Number(event.target.value))}
          >
            {programTracks.map((track) => (
              <option key={track.id} value={track.id}>
                S{track.semester} · {track.academic_year.label} ·{' '}
                {track.regime === 'arranged' ? 'Temps aménagé' : 'Formation initiale'}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Valide à partir du</span>
          <input className={fieldClass} type="date" value={validFrom} onChange={(event) => setValidFrom(event.target.value)} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">Valide jusqu’au</span>
          <input className={fieldClass} type="date" value={validTo} onChange={(event) => setValidTo(event.target.value)} />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-xs font-medium text-slate-600">Effectif de la promotion (facultatif)</span>
          <input
            className={fieldClass}
            type="number"
            min="1"
            value={effectif}
            onChange={(event) => setEffectif(event.target.value)}
            placeholder="Sinon, effectifs des groupes"
          />
        </label>
      </div>

      <div>
        <p className="text-xs font-medium text-slate-600">Salles autorisées</p>
        <div className="mt-2 grid max-h-28 gap-1 overflow-y-auto rounded-xl border border-[var(--color-line)] p-2 sm:grid-cols-2">
          {rooms.map((room) => (
            <label key={room.id} className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={roomIds.includes(room.id)}
                onChange={() =>
                  setRoomIds((current) =>
                    current.includes(room.id) ? current.filter((id) => id !== room.id) : [...current, room.id],
                  )
                }
              />
              {room.name}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-600">Modules de la filière</p>
        {modules.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--color-line)] px-3 py-4 text-xs text-slate-500">
            Aucun module actif pour ce parcours.
          </p>
        ) : (
          modules.map((module) => {
            const draft = moduleDrafts[module.id];
            if (!draft) return null;
            return (
              <div key={module.id} className="rounded-xl border border-[var(--color-line)] p-3">
                <label className="flex items-start gap-2 text-sm font-medium text-[var(--color-ink)]">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={draft.included}
                    onChange={(event) => updateModule(module.id, { included: event.target.checked })}
                  />
                  <span>
                    {module.title}
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">{module.code}</span>
                  </span>
                </label>
                {draft.included && (
                  <div className="mt-3 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      {(['cours', 'td', 'tp'] as const).map((type) => (
                        <label key={type} className="block space-y-1">
                          <span className="text-[11px] uppercase tracking-wide text-slate-500">{type}</span>
                          <input
                            className={fieldClass}
                            type="number"
                            min="0"
                            max={MAX_CHARGE}
                            value={clampCharge(draft.charges[type])}
                            onChange={(event) =>
                              updateModule(module.id, {
                                charges: { ...draft.charges, [type]: clampCharge(Number(event.target.value) || 0) },
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <div className="max-h-24 space-y-1 overflow-y-auto">
                      {(showAllTeachers[module.id] || (module.teachers ?? []).length === 0
                        ? teachers
                        : teachers.filter(
                            (teacher) =>
                              (module.teachers ?? []).some((assigned) => assigned.id === teacher.id) ||
                              draft.teacherIds.includes(teacher.id),
                          )
                      ).map((teacher) => (
                        <label key={teacher.id} className="flex items-center gap-2 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={draft.teacherIds.includes(teacher.id)}
                            onChange={() => toggleTeacher(module.id, teacher.id)}
                          />
                          {teacher.name}
                        </label>
                      ))}
                    </div>
                    {(module.teachers ?? []).length === 0 && (
                      <p className="text-[11px] text-amber-700">
                        Aucun enseignant n’est encore affecté à ce module. Choisissez-en au moins un.
                      </p>
                    )}
                    <button
                      type="button"
                      className="text-[11px] font-medium text-[var(--color-sea)] hover:underline"
                      onClick={() =>
                        setShowAllTeachers((current) => ({
                          ...current,
                          [module.id]: !current[module.id],
                        }))
                      }
                    >
                      {showAllTeachers[module.id] ? 'Afficher les enseignants du module' : 'Ajouter un autre enseignant'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
          {error}
        </p>
      )}

      <Button type="button" className="w-full" disabled={disabled} onClick={submit}>
        Générer le brouillon
      </Button>
    </div>
  );
}
