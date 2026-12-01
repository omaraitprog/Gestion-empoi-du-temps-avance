import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';

type ApiItem = {
  id: string;
  kind: 'weekly' | 'dated';
  weekday: number | null;
  date: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  overlapping_sessions?: { public_id: string }[];
};

const weekdayLabels = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

function apiError(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data;
  return Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? fallback;
}

export default function UnavailabilityPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const [kind, setKind] = useState<'weekly' | 'dated'>('weekly');
  const [editing, setEditing] = useState<ApiItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['teacher-unavailabilities'],
    queryFn: async () => (await api.get<{ data: ApiItem[] }>('/api/teacher-unavailabilities')).data.data,
  });

  const save = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      if (editing) {
        return api.patch(`/api/teacher-unavailabilities/${editing.id}`, payload);
      }
      return api.post('/api/teacher-unavailabilities', payload);
    },
    onSuccess: async (response) => {
      setError(null);
      const overlaps = (response.data as { data?: ApiItem })?.data?.overlapping_sessions ?? [];
      setWarning(
        overlaps.length > 0
          ? `Enregistré. Attention : ${overlaps.length} séance(s) publiée(s) se chevauchent avec cette plage.`
          : null,
      );
      setEditing(null);
      await client.invalidateQueries({ queryKey: ['teacher-unavailabilities'] });
    },
    onError: (err) => setError(apiError(err, 'Enregistrement impossible.')),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/teacher-unavailabilities/${id}`),
    onSuccess: async () => {
      setError(null);
      await client.invalidateQueries({ queryKey: ['teacher-unavailabilities'] });
    },
    onError: (err) => setError(apiError(err, 'Suppression impossible.')),
  });

  const items = query.data ?? [];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const start = String(form.get('start'));
    const end = String(form.get('end'));
    if (start >= end) {
      setError('L’heure de fin doit être postérieure à l’heure de début.');
      return;
    }

    const payload: Record<string, unknown> = {
      kind,
      start_time: start,
      end_time: end,
      note: String(form.get('note') || '') || null,
    };
    if (kind === 'weekly') payload.weekday = Number(form.get('weekday'));
    else payload.date = String(form.get('date'));

    save.mutate(payload, {
      onSuccess: () => {
        e.currentTarget.reset();
        setKind(kind);
      },
    });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">Enseignant</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Indisponibilités</h1>
      <p className="mt-2 text-sm text-slate-500">
        Vos plages uniquement ({user?.name}). Hebdomadaires ou datées — consultables par votre coordinateur.
      </p>

      <form className="surface mt-6 space-y-4 rounded-2xl p-5" onSubmit={onSubmit} key={editing?.id ?? 'new'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setKind('weekly')}
              className={`rounded-xl px-3 py-2 text-sm ${kind === 'weekly' ? 'bg-[var(--color-ink)] text-white' : 'border border-[var(--color-line)]'}`}
            >
              Hebdomadaire
            </button>
            <button
              type="button"
              onClick={() => setKind('dated')}
              className={`rounded-xl px-3 py-2 text-sm ${kind === 'dated' ? 'bg-[var(--color-ink)] text-white' : 'border border-[var(--color-line)]'}`}
            >
              Datée
            </button>
          </div>
          {editing && (
            <button type="button" className="text-sm text-slate-500 hover:underline" onClick={() => setEditing(null)}>
              Annuler la modification
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {kind === 'weekly' ? (
            <Field label="Jour">
              <Select name="weekday" defaultValue={String(editing?.weekday ?? 3)} required>
                {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                  <option key={day} value={day}>
                    {weekdayLabels[day]}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Date">
              <Input name="date" type="date" defaultValue={editing?.date ?? undefined} required />
            </Field>
          )}
          <Field label="Début">
            <Input name="start" type="time" defaultValue={editing?.start_time ?? '14:30'} required />
          </Field>
          <Field label="Fin">
            <Input name="end" type="time" defaultValue={editing?.end_time ?? '18:15'} required />
          </Field>
          <Field label="Motif">
            <Textarea name="note" placeholder="Optionnel" defaultValue={editing?.note ?? undefined} />
          </Field>
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        {warning && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950" role="status">
            {warning}
          </p>
        )}

        <Button type="submit" disabled={save.isPending}>
          {editing ? 'Enregistrer les modifications' : 'Ajouter l’indisponibilité'}
        </Button>
      </form>

      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger vos indisponibilités.
        </p>
      )}

      {items.length === 0 && !query.isLoading ? (
        <div className="mt-6">
          <EmptyState title="Aucune indisponibilité" description="Ajoutez une plage hebdomadaire ou une date précise." />
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="surface flex flex-wrap items-start justify-between gap-3 rounded-2xl p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{item.kind === 'weekly' ? 'Hebdomadaire' : 'Datée'}</Badge>
                  <span className="text-sm font-medium">
                    {item.kind === 'weekly' ? weekdayLabels[item.weekday ?? 0] : item.date} · {item.start_time}–
                    {item.end_time}
                  </span>
                </div>
                {item.note && <p className="mt-2 text-sm text-slate-500">{item.note}</p>}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="text-sm text-[var(--color-sea-deep)] hover:underline"
                  onClick={() => {
                    setEditing(item);
                    setKind(item.kind);
                    setError(null);
                  }}
                >
                  Modifier
                </button>
                <button
                  type="button"
                  className="text-sm text-red-700 hover:underline"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(item.id)}
                >
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
