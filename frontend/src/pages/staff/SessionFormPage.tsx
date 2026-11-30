import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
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

type Conflict = { type: string; message: string; severity?: string };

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
  const [versionId, setVersionId] = useState('');
  const [mode, setMode] = useState<'onsite' | 'online'>('onsite');
  const [recurring, setRecurring] = useState(true);
  const [shared, setShared] = useState(false);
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
  const groups = useMemo(() => {
    const all = (refs.data?.groups ?? []).filter((group) => group.active);
    if (shared && isAdmin) return all;
    return all.filter((group) => group.annual_track_id === selectedTrackId);
  }, [isAdmin, refs.data?.groups, selectedTrackId, shared]);
  const rooms = useMemo(() => (refs.data?.rooms ?? []).filter((room) => room.active), [refs.data?.rooms]);
  const teachers = useMemo(
    () =>
      (refs.data?.staff ?? []).filter(
        (person) =>
          person.active &&
          person.roles.some((role) => role.role === 'teacher') &&
          (isAdmin ||
            person.roles.some(
              (role) => role.role === 'teacher' && role.department_id === selectedTrack?.program.department_id,
            )),
      ),
    [isAdmin, refs.data?.staff, selectedTrack?.program.department_id],
  );

  const activeVersionId = versionId || draftVersions[0]?.id || '';

  function buildPayload(form: FormData): Record<string, unknown> | null {
    if (!activeVersionId) {
      setError('Créez d’abord un brouillon de version pour ce parcours (menu Versions).');
      return null;
    }

    const groupIds = form.getAll('group_ids').map(String).filter(Boolean);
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
                setVersionId('');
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
            <Select name="module_id" required>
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
          <Field label="Enseignant">
            <Select name="teacher_id" required>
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
            <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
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
          <Field label="Groupes">
            <Select name="group_ids" multiple size={4} required>
              {groups.map((group) => (
                <option key={group.public_id} value={group.public_id}>
                  {group.name}
                  {group.annual_track?.program?.code ? ` · ${group.annual_track.program.code}` : ''}
                </option>
              ))}
            </Select>
          </Field>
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
            <p className="font-medium">Conflits détectés — enregistrement bloqué</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {conflicts.map((conflict, index) => (
                <li key={`${conflict.type}-${index}`}>
                  <strong>{conflict.type}</strong> — {conflict.message}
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
