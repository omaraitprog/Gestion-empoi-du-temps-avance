import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { initialUnavailabilities } from '../../lib/teacherScope';

type Item = {
  id: string;
  kind: 'weekly' | 'dated';
  weekday?: string;
  date?: string;
  start: string;
  end: string;
  note: string;
};

const STORAGE_PREFIX = 'esta_teacher_unavailability_';

function storageKey(userId: number | undefined) {
  return `${STORAGE_PREFIX}${userId ?? 'anon'}`;
}

function loadItems(userId: number | undefined): Item[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) return JSON.parse(raw) as Item[];
  } catch {
    // ignore
  }
  return initialUnavailabilities() as Item[];
}

export default function UnavailabilityPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>(() => loadItems(user?.id));
  const [kind, setKind] = useState<'weekly' | 'dated'>('weekly');
  const [editing, setEditing] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(loadItems(user?.id));
  }, [user?.id]);

  useEffect(() => {
    localStorage.setItem(storageKey(user?.id), JSON.stringify(items));
  }, [items, user?.id]);

  function validateTimes(start: string, end: string) {
    if (start >= end) {
      setError('L’heure de fin doit être postérieure à l’heure de début.');
      return false;
    }
    setError(null);
    return true;
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const start = String(form.get('start'));
    const end = String(form.get('end'));
    if (!validateTimes(start, end)) return;

    const base = {
      start,
      end,
      note: String(form.get('note') || ''),
    };

    const next: Item =
      kind === 'weekly'
        ? { id: editing?.id ?? `u${Date.now()}`, kind: 'weekly', weekday: String(form.get('weekday')), ...base }
        : { id: editing?.id ?? `u${Date.now()}`, kind: 'dated', date: String(form.get('date')), ...base };

    setItems((prev) => {
      if (editing) return prev.map((item) => (item.id === editing.id ? next : item));
      return [next, ...prev];
    });
    setEditing(null);
    e.currentTarget.reset();
    setKind(next.kind);
  }

  function startEdit(item: Item) {
    setEditing(item);
    setKind(item.kind);
    setError(null);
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
              <Select name="weekday" defaultValue={editing?.weekday ?? 'Mercredi'} required>
                {['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Date">
              <Input name="date" type="date" defaultValue={editing?.date} required />
            </Field>
          )}
          <Field label="Début">
            <Input name="start" type="time" defaultValue={editing?.start ?? '14:30'} required />
          </Field>
          <Field label="Fin">
            <Input name="end" type="time" defaultValue={editing?.end ?? '18:15'} required />
          </Field>
          <Field label="Motif">
            <Textarea name="note" placeholder="Optionnel" defaultValue={editing?.note} />
          </Field>
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}

        <Button type="submit">{editing ? 'Enregistrer les modifications' : 'Ajouter l’indisponibilité'}</Button>
      </form>

      {items.length === 0 ? (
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
                    {item.kind === 'weekly' ? item.weekday : item.date} · {item.start}–{item.end}
                  </span>
                </div>
                {item.note && <p className="mt-2 text-sm text-slate-500">{item.note}</p>}
              </div>
              <div className="flex gap-3">
                <button type="button" className="text-sm text-[var(--color-sea-deep)] hover:underline" onClick={() => startEdit(item)}>
                  Modifier
                </button>
                <button
                  type="button"
                  className="text-sm text-red-700 hover:underline"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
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
