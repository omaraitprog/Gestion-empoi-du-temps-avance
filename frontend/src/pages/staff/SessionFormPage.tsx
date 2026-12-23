import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import { groupKindLabel } from '../../lib/labels';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';

type Track = {
  id: number;
  public_id: string;
  semester: number;
  program: { id: number; code: string; name: string; department_id: number };
};

type ModuleRow = {
  id: number;
  public_id: string;
  title: string;
  code: string | null;
  active: boolean;
  annual_tracks: { id: number }[];
  teachers?: { id: number; public_id: string; name: string }[];
};

type GroupRow = {
  id: number;
  public_id: string;
  name: string;
  kind: string;
  active: boolean;
  annual_track_id: number;
  annual_track?: { id: number; program?: { code: string; department_id: number } };
};

type RoomRow = { id: number; public_id: string; name: string; active: boolean };
type StaffRow = {
  id: number;
  public_id: string;
  name: string;
  active: boolean;
  roles: { role: string; department_id: number | null }[];
};
type VersionRow = {
  id: string;
  annual_track_id: string;
  program: string;
  number: number;
  status: string;
};

type Conflict = {
  type: string;
  label?: string;
  message: string;
  severity?: string;
  period?: Record<string, string | number | null>;
  period_label?: string;
  resource_id?: string | number | null;
  session_id?: string | null;
};

const conflictTypeLabels: Record<string, string> = {
  room: 'Salle',
  teacher: 'Enseignant',
  group: 'Groupe',
  group_hierarchy: 'Groupes déjà inclus l’un dans l’autre',
  unavailability: 'Indisponibilité',
  capacity: 'Capacité',
  capacity_warning: 'Capacité (avertissement)',
  room_type: 'Type de salle',
  resource_busy: 'Ressource occupée',
};

function conflictTitle(conflict: Conflict): string {
  return conflict.label ?? conflictTypeLabels[conflict.type] ?? conflict.type;
}

function apiError(error: unknown, fallback: string) {
  const data = (error as {
    response?: { data?: { message?: string; errors?: Record<string, string[]>; conflicts?: Conflict[] } };
  }).response?.data;
  const first = Object.values(data?.errors ?? {}).flat()[0];
  return first ?? data?.message ?? fallback;
}

export default function SessionFormPage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;

  const [trackPublicId, setTrackPublicId] = useState('');
  const [modulePublicId, setModulePublicId] = useState('');
  const [teacherPublicId, setTeacherPublicId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [mode, setMode] = useState<'onsite' | 'online'>('onsite');
  const [recurring, setRecurring] = useState(true);
  const [shared, setShared] = useState(false);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [checked, setChecked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<Record<string, unknown> | null>(null);

  const refs = useQuery({
    queryKey: ['session-form-refs', isAdmin ? 'admin' : 'coordinator'],
    queryFn: async () => {
      if (isAdmin) {
        const [references, resources, staff] = await Promise.all([
          api.get<{ annual_tracks: Track[] }>('/api/admin/references'),
          api.get<{ groups: GroupRow[]; modules: ModuleRow[]; rooms: RoomRow[] }>('/api/admin/references/resources'),
          api.get<{ data: StaffRow[] }>('/api/admin/staff'),
        ]);
        return {
          tracks: references.data.annual_tracks,
          groups: resources.data.groups,
          modules: resources.data.modules,
          rooms: resources.data.rooms,
          staff: staff.data.data,
        };
      }
      const { data } = await api.get<{
        annual_tracks: Track[];
        groups: GroupRow[];
        modules: ModuleRow[];
        rooms: RoomRow[];
        staff: StaffRow[];
      }>('/api/coordinator/references');
      return {
        tracks: data.annual_tracks,
        groups: data.groups,
        modules: data.modules,
        rooms: data.rooms,
        staff: data.staff,
      };
    },
  });

  const versions = useQuery({
    queryKey: ['versions', 'draft'],
    queryFn: async () => (await api.get<{ data: VersionRow[] }>('/api/versions?status=draft')).data.data,
  });

  const tracks = refs.data?.tracks ?? [];
  const selectedTrack = tracks.find((track) => track.public_id === trackPublicId) ?? tracks[0];
  const selectedTrackId = selectedTrack?.id;
  const selectedTrackPublicId = selectedTrack?.public_id ?? '';

  const draftVersions = useMemo(
    () => (versions.data ?? []).filter((version) => version.annual_track_id === selectedTrackPublicId),
    [selectedTrackPublicId, versions.data],
  );

  const modules = useMemo(
    () => (refs.data?.modules ?? []).filter((module) => module.active && module.annual_tracks.some((track) => track.id === selectedTrackId)),
    [refs.data?.modules, selectedTrackId],
  );
  const selectedModule = modules.find((module) => module.public_id === modulePublicId) ?? modules[0];
  const selectedModulePublicId = selectedModule?.public_id ?? '';
  const groups = useMemo(() => {
    const all = (refs.data?.groups ?? []).filter((group) => group.active !== false);
    if (shared && isAdmin) return all;
    if (selectedTrackId == null) return [];
    return all.filter((group) => Number(group.annual_track_id) === Number(selectedTrackId));
  }, [isAdmin, refs.data?.groups, selectedTrackId, shared]);

  const selectableGroupIds = useMemo(
    () => new Set(groups.map((group) => group.public_id).filter(Boolean)),
    [groups],
  );

  const effectiveGroupIds = useMemo(
    () => selectedGroupIds.filter((id) => selectableGroupIds.has(id)),
    [selectedGroupIds, selectableGroupIds],
  );

  const rooms = useMemo(() => (refs.data?.rooms ?? []).filter((room) => room.active !== false), [refs.data?.rooms]);
  const teachers = useMemo(() => {
    const staffByPublicId = new Map((refs.data?.staff ?? []).map((person) => [person.public_id, person]));
    return (selectedModule?.teachers ?? []).filter((teacher) => {
      const staff = staffByPublicId.get(teacher.public_id);
      return staff ? staff.active !== false : true;
    });
  }, [refs.data?.staff, selectedModule?.teachers]);
  const selectedTeacherPublicId = teachers.some((teacher) => teacher.public_id === teacherPublicId)
    ? teacherPublicId
    : (teachers[0]?.public_id ?? '');

  const activeVersionId = versionId || draftVersions[0]?.id || '';

  function toggleGroup(groupId: string) {
    setSelectedGroupIds((current) =>
      current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId],
    );
    setChecked(false);
    setSaved(false);
    setPayload(null);
  }

  function buildPayload(form: FormData): Record<string, unknown> | null {
    if (!activeVersionId) {
      setError('Créez d’abord un brouillon de version pour ce parcours (menu Versions).');
      return null;
    }

    const groupIds = effectiveGroupIds;
    if (groupIds.length === 0) {
      setError('Sélectionnez au moins un groupe.');
      return null;
    }

    if (isCoordinator && shared) {
      setError('Une séance multi-départements ne peut être créée que par un administrateur.');
      return null;
    }

    const kind = recurring ? 'recurring' : 'one_off';
    const body: Record<string, unknown> = {
      version_id: activeVersionId,
      module_id: String(form.get('module_id')),
      type: String(form.get('type')),
      category: String(form.get('category') || 'regular'),
      kind,
      start_time: String(form.get('start')),
      end_time: String(form.get('end')),
      mode,
      group_ids: groupIds,
      teacher_ids: [String(form.get('teacher_id'))],
      notes: String(form.get('notes') || '') || null,
    };

    if (mode === 'onsite') body.room_id = String(form.get('room_id'));
    if (recurring) {
      body.day_of_week = Number(form.get('weekday'));
      body.valid_from = String(form.get('valid_from') || '2026-09-15');
      const validTo = String(form.get('valid_to') || '');
      if (validTo) body.valid_to = validTo;
    } else {
      body.event_date = String(form.get('date'));
    }

    return body;
  }

  const checkMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ conflicts: Conflict[] }>('/api/sessions/check', body),
    onSuccess: (response, body) => {
      const blocking = (response.data.conflicts ?? []).filter((item) => (item.severity ?? 'error') === 'error');
      setConflicts(blocking);
      setChecked(true);
      setSaved(false);
      setError(null);
      setPayload(body);
    },
    onError: (err) => {
      setChecked(false);
      setPayload(null);
      setConflicts([]);
      setError(apiError(err, 'Contrôle impossible.'));
    },
  });

  const saveMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/api/sessions', body),
    onSuccess: () => {
      setSaved(true);
      setError(null);
    },
    onError: (err) => {
      const data = (err as { response?: { data?: { conflicts?: Conflict[]; message?: string } } }).response?.data;
      if (data?.conflicts) {
        setConflicts(data.conflicts.filter((item) => (item.severity ?? 'error') === 'error'));
        setChecked(true);
      }
      setSaved(false);
      setError(apiError(err, 'Enregistrement impossible.'));
    },
  });

  function onCheck(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = buildPayload(new FormData(e.currentTarget));
    if (!body) return;
    checkMutation.mutate(body);
  }

  function onSave() {
    if (!checked || conflicts.length > 0 || error || !payload) return;
    saveMutation.mutate(payload);
  }

  const canSave = checked && conflicts.length === 0 && !error && payload !== null;

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isCoordinator ? 'Espace coordinateur' : 'Séances'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Saisie d’une séance</h1>
      <p className="mt-2 text-sm text-slate-500">
        Enregistrement dans un brouillon uniquement. Visible au calendrier public après soumission puis publication.
      </p>

      {(refs.isError || versions.isError) && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les données de référence.
        </p>
      )}

      {draftVersions.length === 0 && selectedTrack && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Aucun brouillon pour {selectedTrack.program.code}. Créez-en un dans <strong>Versions</strong> (copier la
          version publiée), puis revenez ici.
        </p>
      )}

      <form className="surface mt-6 space-y-4 rounded-2xl p-5" onSubmit={onCheck}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Parcours">
            <Select
              name="track"
              required
              value={selectedTrackPublicId}
              onChange={(e) => {
                setTrackPublicId(e.target.value);
                setModulePublicId('');
                setTeacherPublicId('');
                setVersionId('');
                setSelectedGroupIds([]);
                setChecked(false);
                setSaved(false);
                setPayload(null);
              }}
            >
              {tracks.map((track) => (
                <option key={track.public_id} value={track.public_id}>
                  {track.program.code} — {track.program.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Version brouillon">
            <Select
              name="version_id"
              required
              value={activeVersionId}
              onChange={(e) => {
                setVersionId(e.target.value);
                setChecked(false);
                setSaved(false);
                setPayload(null);
              }}
            >
              {draftVersions.length === 0 && <option value="">Aucun brouillon</option>}
              {draftVersions.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.program} · v{version.number}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Module">
            <Select
              name="module_id"
              required
              value={selectedModulePublicId}
              onChange={(e) => {
                setModulePublicId(e.target.value);
                setTeacherPublicId('');
                setChecked(false);
                setSaved(false);
                setPayload(null);
              }}
            >
              {modules.map((module) => (
                <option key={module.public_id} value={module.public_id}>
                  {module.code ? `${module.code} · ` : ''}
                  {module.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Type">
            <Select name="type" defaultValue="Cours">
              {['Cours', 'TD', 'TP', 'CM', 'Cours/TD', 'TD|TP', 'DS'].map((type) => (
                <option key={type}>{type}</option>
              ))}
            </Select>
          </Field>
          <Field label="Catégorie">
            <Select name="category" defaultValue="regular">
              <option value="regular">Cours régulier</option>
              <option value="ds">DS</option>
              <option value="retake">Rattrapage</option>
            </Select>
          </Field>
          <Field
            label="Enseignant"
            hint={
              teachers.length === 0
                ? 'Aucun enseignant n’est affecté à ce module.'
                : 'Uniquement les enseignants affectés au module sélectionné.'
            }
          >
            <Select
              name="teacher_id"
              required
              value={selectedTeacherPublicId}
              onChange={(e) => {
                setTeacherPublicId(e.target.value);
                setChecked(false);
                setSaved(false);
                setPayload(null);
              }}
            >
              {teachers.length === 0 && <option value="">Aucun enseignant pour ce module</option>}
              {teachers.map((teacher) => (
                <option key={teacher.public_id} value={teacher.public_id}>
                  {teacher.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode('onsite')} className={`rounded-xl px-3 py-2 text-sm ${mode === 'onsite' ? 'bg-[var(--color-ink)] text-white' : 'border border-[var(--color-line)]'}`}>Présentiel</button>
          <button type="button" onClick={() => setMode('online')} className={`rounded-xl px-3 py-2 text-sm ${mode === 'online' ? 'bg-[var(--color-ink)] text-white' : 'border border-[var(--color-line)]'}`}>En ligne</button>
          <button type="button" onClick={() => setRecurring(true)} className={`rounded-xl px-3 py-2 text-sm ${recurring ? 'bg-[var(--color-sea)] text-white' : 'border border-[var(--color-line)]'}`}>Récurrente</button>
          <button type="button" onClick={() => setRecurring(false)} className={`rounded-xl px-3 py-2 text-sm ${!recurring ? 'bg-[var(--color-sea)] text-white' : 'border border-[var(--color-line)]'}`}>Ponctuelle</button>
        </div>

        {isAdmin && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={shared}
              onChange={(e) => {
                setShared(e.target.checked);
                setSelectedGroupIds([]);
                setChecked(false);
                setSaved(false);
                setPayload(null);
              }}
            />
            Séance partagée entre départements (admin uniquement)
          </label>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {mode === 'onsite' && (
            <Field label="Salle">
              <Select name="room_id" required>
                {rooms.map((room) => (
                  <option key={room.public_id} value={room.public_id}>
                    {room.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {recurring ? (
            <Field label="Jour">
              <Select name="weekday" defaultValue="1">
                <option value="1">Lundi</option>
                <option value="2">Mardi</option>
                <option value="3">Mercredi</option>
                <option value="4">Jeudi</option>
                <option value="5">Vendredi</option>
                <option value="6">Samedi</option>
                <option value="7">Dimanche</option>
              </Select>
            </Field>
          ) : (
            <Field label="Date">
              <Input name="date" type="date" required />
            </Field>
          )}
          <Field label="Début">
            <Input name="start" type="time" defaultValue="08:30" required />
          </Field>
          <Field label="Fin">
            <Input name="end" type="time" defaultValue="10:15" required />
          </Field>
          {recurring && (
            <>
              <Field label="Valide à partir du">
                <Input name="valid_from" type="date" defaultValue="2026-09-15" required />
              </Field>
              <Field label="Valide jusqu’au (facultatif)">
                <Input name="valid_to" type="date" />
              </Field>
            </>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--color-ink-soft)]">Groupes</p>
            <p className="text-xs text-slate-500">
              {effectiveGroupIds.length === 0
                ? 'Aucun groupe sélectionné'
                : `${effectiveGroupIds.length} groupe${effectiveGroupIds.length > 1 ? 's' : ''} sélectionné${effectiveGroupIds.length > 1 ? 's' : ''}`}
            </p>
          </div>
          {groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--color-line)] px-3 py-4 text-sm text-slate-500">
              Aucun groupe disponible pour ce parcours.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Sélection des groupes">
              {groups.map((group) => {
                const selected = effectiveGroupIds.includes(group.public_id);
                return (
                  <label
                    key={group.public_id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 text-sm transition ${
                      selected
                        ? 'border-[var(--color-sea)] bg-[var(--color-sea-light)]/60'
                        : 'border-[var(--color-line)] bg-white hover:border-[var(--color-sea)]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-[var(--color-sea)]"
                      checked={selected}
                      onChange={() => toggleGroup(group.public_id)}
                    />
                    <span>
                      <span className="font-medium text-[var(--color-ink)]">{group.name}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {groupKindLabel(group.kind)}
                        {group.annual_track?.program?.code ? ` · ${group.annual_track.program.code}` : ''}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
          <p className="text-xs text-slate-500">Cliquez pour sélectionner un ou plusieurs groupes. Ne cochez pas un groupe et un de ses sous-groupes en même temps (exemple : la promotion et G1). Le sous-groupe est déjà inclus dans le groupe plus large.</p>
        </div>
        <Field label="Notes">
          <Textarea name="notes" placeholder="Optionnel" />
        </Field>

        {error && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
            {error}
          </div>
        )}

        {checked && conflicts.length > 0 && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
            <p className="font-medium">
              {conflicts.length} conflit{conflicts.length > 1 ? 's' : ''} détecté
              {conflicts.length > 1 ? 's' : ''} — enregistrement bloqué
            </p>
            <ul className="mt-3 space-y-3">
              {conflicts.map((conflict, index) => (
                <li
                  key={`${conflict.type}-${conflict.resource_id ?? ''}-${conflict.session_id ?? ''}-${index}`}
                  className="rounded-lg border border-red-200/80 bg-white/70 px-3 py-2"
                >
                  <p className="font-semibold text-red-950">{conflictTitle(conflict)}</p>
                  <p className="mt-1">{conflict.message}</p>
                  {conflict.period_label && conflict.type !== 'group_hierarchy' && (
                    <p className="mt-1 text-xs uppercase tracking-wide text-red-800/80">
                      Plage : {conflict.period_label}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {canSave && (
          <p className="rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-sm text-[var(--color-sea-deep)]">
            Aucun conflit. Vous pouvez enregistrer la séance dans le brouillon.
          </p>
        )}
        {saved && (
          <p className="rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-sm text-[var(--color-sea-deep)]">
            Séance enregistrée dans le brouillon. Soumettez puis publiez la version pour la voir au calendrier.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary" disabled={checkMutation.isPending || draftVersions.length === 0}>
            Contrôler les conflits
          </Button>
          <Button type="button" disabled={!canSave || saveMutation.isPending} onClick={onSave}>
            Enregistrer
          </Button>
        </div>
      </form>
    </div>
  );
}
