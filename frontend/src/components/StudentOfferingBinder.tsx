import { useState } from 'react';
import api from '../api/client';
import { useAuth, type User } from '../auth/AuthContext';
import Button from './ui/Button';
import { Field, Select } from './ui/Field';

type OfferingOption = {
  id: string;
  code: string;
  name: string;
  semester: number;
};

export default function StudentOfferingBinder({ offerings }: { offerings: OfferingOption[] }) {
  const { refresh } = useAuth();
  const [offeringId, setOfferingId] = useState(offerings[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!offeringId) return;
    setBusy(true);
    setError(null);
    try {
      await api.post<{ data: User }>('/api/student/offering', { offering: offeringId });
      await refresh();
    } catch (err) {
      const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
        ?.response?.data;
      setError(Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="mx-auto mt-8 max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-[0_4px_20px_rgba(26,35,50,0.05)]"
    >
      <h2 className="text-xl font-semibold text-[var(--color-ink)]">Votre filière</h2>
      <p className="text-sm text-slate-500">
        Choisissez votre parcours une seule fois. Ensuite, le calendrier et le planning des DS restent
        fixés sur cette filière.
      </p>
      <Field label="Parcours">
        <Select value={offeringId} onChange={(e) => setOfferingId(e.target.value)} required>
          {offerings.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code} — {item.name} · S{item.semester}
            </option>
          ))}
        </Select>
      </Field>
      {error && (
        <p className="text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || !offeringId}>
        {busy ? 'Enregistrement…' : 'Confirmer ma filière'}
      </Button>
    </form>
  );
}
