import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import {
  announcementTypeLabels,
  demoRooms,
  type DemoAnnouncement,
} from '../../data/demo';
import { myAnnouncements, myPublishedSessions, roomOccupationWarning, teacherDisplayName } from '../../lib/teacherScope';

type FormType = DemoAnnouncement['type'];

export default function ProposeAnnouncementPage() {
  const { user } = useAuth();
  const sessions = useMemo(() => myPublishedSessions(user), [user]);
  const [items, setItems] = useState(() => myAnnouncements(user));
  const [type, setType] = useState<FormType>('cancel');
  const [sessionId, setSessionId] = useState(sessions[0]?.id ?? '');
  const [warning, setWarning] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessions.some((s) => s.id === sessionId)) {
      setSessionId(sessions[0]?.id ?? '');
    }
  }, [sessions, sessionId]);

  const selectedSession = sessions.find((s) => s.id === sessionId);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(false);

    if (!selectedSession) {
      setError('Choisissez une de vos séances publiées.');
      return;
    }

    const form = new FormData(e.currentTarget);
    const body = String(form.get('body') || '').trim();
    const date = String(form.get('date') || selectedSession.date);
    const start = String(form.get('start') || selectedSession.start);
    const end = String(form.get('end') || selectedSession.end);
    const room = String(form.get('room') || '');
    const onlineUrl = String(form.get('online_url') || '');

    if (!body) {
      setError('Le message est obligatoire.');
      return;
    }
    if (type === 'online' && !onlineUrl) {
      setError('Indiquez le lien de la séance en ligne.');
      return;
    }
    if (type === 'room_change' && !room) {
      setError('Indiquez la nouvelle salle.');
      return;
    }

    const warn = type === 'room_change' ? roomOccupationWarning(room, date, start, end) : null;
    setWarning(warn);

    const next: DemoAnnouncement = {
      id: `a${Date.now()}`,
      status: 'proposed',
      type,
      body,
      teacher: teacherDisplayName(user),
      program: selectedSession.program,
      occurrenceDate: date,
      onlineUrl: type === 'online' ? onlineUrl : undefined,
      room: type === 'room_change' ? room : undefined,
    };

    setItems((prev) => [next, ...prev]);
    setDone(true);
    e.currentTarget.reset();
    setType('cancel');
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
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            disabled={sessions.length === 0}
          >
            {sessions.length === 0 && <option value="">Aucune séance publiée</option>}
            {sessions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.module} · {item.program} · {item.date} {item.start}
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
            <Input name="date" type="date" defaultValue={selectedSession?.date} required />
          </Field>
          {(type === 'postpone' || type === 'retake') && (
            <>
              <Field label="Début"><Input name="start" type="time" defaultValue={selectedSession?.start} required /></Field>
              <Field label="Fin"><Input name="end" type="time" defaultValue={selectedSession?.end} required /></Field>
            </>
          )}
          {type === 'online' && (
            <Field label="Lien en ligne">
              <Input name="online_url" type="url" placeholder="https://…" required />
            </Field>
          )}
          {type === 'room_change' && (
            <Field label="Nouvelle salle">
              <Select name="room" required defaultValue="">
                <option value="" disabled>
                  Choisir une salle
                </option>
                {demoRooms.map((room) => (
                  <option key={room} value={room}>
                    {room}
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

        <Button type="submit" disabled={sessions.length === 0}>
          Envoyer pour validation
        </Button>
      </form>

      <h2 className="mt-8 text-lg font-semibold">Mes avis</h2>
      <ul className="mt-3 space-y-3">
        {items.length === 0 && (
          <li className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-slate-500">
            Aucun avis pour {user?.name}.
          </li>
        )}
        {items.map((item) => (
          <li key={item.id} className="surface rounded-2xl p-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={item.status === 'validated' ? 'success' : item.status === 'rejected' ? 'danger' : 'warn'}>
                {item.status === 'validated' ? 'Validé' : item.status === 'rejected' ? 'Refusé' : 'Proposé'}
              </Badge>
              <Badge tone="sea">{announcementTypeLabels[item.type]}</Badge>
              <span className="text-xs text-slate-500">
                {item.program} · {item.occurrenceDate}
              </span>
            </div>
            <p className="mt-2 text-sm">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
