import { FormEvent, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import { departmentPrograms, detectSessionConflicts } from '../../lib/coordinatorScope';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { demoRooms, demoTeachers } from '../../data/demo';

type Conflict = { type: string; resource: string; detail: string };

export default function SessionFormPage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;
  const programs = useMemo(() => (isAdmin ? departmentPrograms(null) : departmentPrograms(user)), [isAdmin, user]);

  const [mode, setMode] = useState<'onsite' | 'online'>('onsite');
  const [recurring, setRecurring] = useState(true);
  const [shared, setShared] = useState(false);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [checked, setChecked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onCheck(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    const form = new FormData(e.currentTarget);

    if (isCoordinator && shared) {
      setError('Une séance multi-départements ne peut être créée que par un administrateur.');
      setConflicts([]);
      setChecked(true);
      return;
    }

    const start = String(form.get('start'));
    const end = String(form.get('end'));
    const teacher = String(form.get('teacher'));
    const room = mode === 'onsite' ? String(form.get('room') || '') : null;

    const found = detectSessionConflicts({
      room,
      teacher,
      start,
      end,
      dateOrWeekday: recurring ? String(form.get('weekday')) : String(form.get('date')),
      online: mode === 'online',
    });

    setConflicts(found);
    setChecked(true);
  }

  function onSave() {
    if (!checked || conflicts.length > 0 || error) return;
    setSaved(true);
  }

  const canSave = checked && conflicts.length === 0 && !error;

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isCoordinator ? 'Espace coordinateur' : 'Séances'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Saisie d’une séance</h1>
      <p className="mt-2 text-sm text-slate-500">
        Heures réelles [début, fin). L’enregistrement est bloqué tant qu’un conflit existe.
        {isCoordinator ? ' Périmètre : votre département uniquement.' : ''}
      </p>

      {isCoordinator && (
        <div className="mt-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-sand)] px-4 py-3 text-sm text-slate-700">
          Département : <strong>{user?.roles.find((r) => r.role === 'coordinator')?.department_name}</strong>.
          Vous ne pouvez pas gérer les salles globales, créer des comptes, ni publier une version.
        </div>
      )}

      <form className="surface mt-6 space-y-4 rounded-2xl p-5" onSubmit={onCheck}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Parcours">
            <Select name="program" required>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Module">
            <Input name="module" required placeholder="Algorithmique avancée" />
          </Field>
          <Field label="Type">
            <Select name="type" defaultValue="Cours">
              {['Cours', 'TD', 'TP', 'CM', 'Cours/TD', 'TD|TP'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Enseignant">
            <Select name="teacher" required>
              {demoTeachers.map((t) => (
                <option key={t}>{t}</option>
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
        {isCoordinator && (
          <label className="flex items-center gap-2 text-sm text-slate-500">
            <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
            Séance multi-départements (interdit — réservé à l’administrateur)
          </label>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {mode === 'onsite' && (
            <Field label="Salle">
              <Select name="room" required>
                {demoRooms.map((r) => (
                  <option key={r}>{r}</option>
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
                <option value="0">Dimanche</option>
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
          <Field label="Valide à partir du">
            <Input name="valid_from" type="date" />
          </Field>
          <Field label="Groupes">
            <Input name="groups" placeholder="GLIN S5" required />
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
              {conflicts.map((c, i) => (
                <li key={i}>
                  <strong>{c.type}</strong> : {c.resource} — {c.detail}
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
            Séance enregistrée (interface prête — API à brancher).
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary">
            Contrôler les conflits
          </Button>
          <Button type="button" disabled={!canSave} onClick={onSave}>
            Enregistrer
          </Button>
        </div>
      </form>
    </div>
  );
}
