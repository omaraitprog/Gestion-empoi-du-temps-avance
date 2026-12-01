import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { announcementTypeLabels } from '../../data/demo';

type FormType = keyof typeof announcementTypeLabels;

type PlanningSession = {
  id: string;
  module: string;
  program: string;
  type: string;
  kind: string;
  day_of_week: number | null;
  event_date: string | null;
  start_time: string;
  end_time: string;
  mode: string;
  room: string | null;
};

type ApiAnnouncement = {
  id: string;
  type: FormType;
  body: string;
  occurrence_date: string;
  status: 'proposed' | 'validated' | 'rejected';
  program: string;
};

type RoomRow = { id: string; name: string };

function mondayOf(date = new Date()) {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function apiError(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]>; warnings?: { message?: string }[] } } }).response
    ?.data;
  return Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? fallback;
}

export default function ProposeAnnouncementPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const weekStart = mondayOf();
  const from = formatDate(weekStart);
  const to = formatDate(addDays(weekStart, 27));

  const [type, setType] = useState<FormType>('cancel');
  const [sessionId, setSessionId] = useState('');
  const [warning, setWarning] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const planning = useQuery({
    queryKey: ['teacher-planning-sessions', from, to],
    queryFn: async () =>
      (await api.get<{ sessions: PlanningSession[]; rooms: RoomRow[] }>(`/api/teacher/planning?from=${from}&to=${to}`)).data,
  });

  const mine = useQuery({
    queryKey: ['my-announcements'],
    queryFn: async () => (await api.get<{ data: ApiAnnouncement[] }>('/api/announcements')).data.data,
  });

  const sessions = planning.data?.sessions ?? [];
  const selectedSession = useMemo(
    () => sessions.find((session) => session.id === sessionId) ?? sessions[0],
    [sessionId, sessions],
  );

  useEffect(() => {
    if (selectedSession && selectedSession.id !== sessionId) {
      setSessionId(selectedSession.id);
    }
  }, [selectedSession, sessionId]);

  const create = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<{ data: ApiAnnouncement; warnings?: { message?: string }[] }>('/api/announcements', payload),
    onSuccess: async (response) => {
      setError(null);
      setDone(true);
      const warnings = response.data.warnings ?? [];
      setWarning(warnings[0]?.message ?? null);
      await client.invalidateQueries({ queryKey: ['my-announcements'] });
    },
    onError: (err) => {
      setDone(false);
      setError(apiError(err, 'Envoi impossible.'));
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(false);
    setWarning(null);

    if (!selectedSession) {
      setError('Choisissez une de vos séances publiées.');
      return;
    }

    const form = new FormData(e.currentTarget);
    const body = String(form.get('body') || '').trim();
    const date = String(form.get('date') || selectedSession.event_date || from);
    const onlineUrl = String(form.get('online_url') || '');
    const roomId = String(form.get('room_id') || '');

    if (!body) {
      setError('Le message est obligatoire.');
      return;
    }
    if (type === 'online' && !onlineUrl) {
      setError('Indiquez le lien de la séance en ligne.');
      return;
    }
    if (type === 'room_change' && !roomId) {
      setError('Indiquez la nouvelle salle.');
      return;
    }

    const payload: Record<string, unknown> = {
      session_id: selectedSession.id,
      type,
      occurrence_date: date,
      body,
    };
    if (type === 'online') payload.online_url = onlineUrl;
    if (type === 'room_change') payload.room_id = roomId;
    if (type === 'postpone' || type === 'retake') {
      payload.start_time = String(form.get('start') || selectedSession.start_time);
      payload.end_time = String(form.get('end') || selectedSession.end_time);
    }

    create.mutate(payload, { onSuccess: () => e.currentTarget.reset() });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">Enseignant</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Proposer un avis</h1>
      <p className="mt-2 text-sm text-slate-500">
        Un avis ne modifie jamais l’emploi du temps. Validation par le coordinateur. Périmètre : vos séances uniquement.
      </p>

      <form className="surface mt-6 space-y-4 rounded-2xl p-5" onSubmit={onSubmit}>
        <Field label="Séance concernée">
          <Select
            name="session"
            required
            value={selectedSession?.id ?? ''}
            onChange={(e) => setSessionId(e.target.value)}
            disabled={sessions.length === 0}
          >
            {sessions.length === 0 && <option value="">Aucune séance publiée</option>}
            {sessions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.module} · {item.program} · {item.start_time}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">
            <Select name="type" required value={type} onChange={(e) => setType(e.target.value as FormType)}>
              {Object.entries(announcementTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date d’occurrence">
            <Input name="date" type="date" defaultValue={selectedSession?.event_date ?? from} required />
          </Field>
          {(type === 'postpone' || type === 'retake') && (
            <>
              <Field label="Début">
                <Input name="start" type="time" defaultValue={selectedSession?.start_time} required />
              </Field>
              <Field label="Fin">
                <Input name="end" type="time" defaultValue={selectedSession?.end_time} required />
              </Field>
            </>
          )}
          {type === 'online' && (
            <Field label="Lien en ligne">
              <Input name="online_url" type="url" placeholder="https://…" required />
            </Field>
          )}
          {type === 'room_change' && (
            <Field label="Nouvelle salle">
              <Select name="room_id" required defaultValue="">
                <option value="" disabled>
                  Choisir une salle
                </option>
                {(planning.data?.rooms ?? []).map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        <Field label="Message aux étudiants">
          <Textarea name="body" required placeholder="Décrivez le changement…" />
        </Field>

        {warning && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950" role="status">
            {warning}
          </p>
        )}
        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        {done && (
          <p className="rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-sm text-[var(--color-sea-deep)]">
            Avis proposé — en attente de validation du coordinateur.
          </p>
        )}
        {planning.isError && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            Impossible de charger vos séances publiées.
          </p>
        )}

        <Button type="submit" disabled={sessions.length === 0 || create.isPending}>
          Envoyer pour validation
        </Button>
      </form>

      <h2 className="mt-8 text-lg font-semibold">Mes avis</h2>
      <ul className="mt-3 space-y-3">
        {(mine.data ?? []).length === 0 && (
          <li className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-slate-500">
            Aucun avis pour {user?.name}.
          </li>
        )}
        {(mine.data ?? []).map((item) => (
          <li key={item.id} className="surface rounded-2xl p-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={item.status === 'validated' ? 'success' : item.status === 'rejected' ? 'danger' : 'warn'}>
                {item.status === 'validated' ? 'Validé' : item.status === 'rejected' ? 'Refusé' : 'Proposé'}
              </Badge>
              <Badge tone="sea">{announcementTypeLabels[item.type]}</Badge>
              <span className="text-xs text-slate-500">
                {item.program} · {item.occurrence_date}
              </span>
            </div>
            <p className="mt-2 text-sm">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
