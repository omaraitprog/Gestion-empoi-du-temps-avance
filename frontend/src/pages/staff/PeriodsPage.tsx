import { FormEvent, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import { coordinatorDepartment } from '../../lib/coordinatorScope';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Field';
import { demoPeriods } from '../../data/demo';

export default function PeriodsPage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;
  const department = coordinatorDepartment(user) ?? 'Mon département';
  const [periods, setPeriods] = useState(demoPeriods);

  const visible = useMemo(() => {
    if (isAdmin) return periods;
    return periods.filter((p) => p.type === 'defense' ? p.scope === department || p.scope === 'Mon département' : true);
  }, [department, isAdmin, periods]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const type = String(form.get('type')) as 'ds' | 'retake' | 'defense';
    if (!isAdmin && type !== 'defense') return;
    setPeriods((prev) => [
      {
        id: `p${Date.now()}`,
        type,
        label: String(form.get('label')),
        start: String(form.get('start')),
        end: String(form.get('end')),
        scope: isCoordinator ? department : String(form.get('scope')),
      },
      ...prev,
    ]);
    e.currentTarget.reset();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isCoordinator ? 'Espace coordinateur' : 'Calendrier'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">
        {isCoordinator ? 'Soutenances' : 'Périodes'}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {isAdmin
          ? 'DS et rattrapages (école) + soutenances.'
          : `Réservez la période de soutenances de ${department}. Aucun planning de jury en v1.`}
      </p>

      <form className="surface mt-6 grid gap-3 rounded-2xl p-5 sm:grid-cols-2" onSubmit={onSubmit}>
        <Field label="Type">
          <Select name="type" defaultValue={isAdmin ? 'ds' : 'defense'}>
            {isAdmin && <option value="ds">DS</option>}
            {isAdmin && <option value="retake">Rattrapage</option>}
            <option value="defense">Soutenance</option>
          </Select>
        </Field>
        <Field label="Libellé">
          <Input name="label" required placeholder={isCoordinator ? `Soutenances ${department}` : 'Semaine de DS S5'} />
        </Field>
        <Field label="Début">
          <Input name="start" type="date" required />
        </Field>
        <Field label="Fin">
          <Input name="end" type="date" required />
        </Field>
        {isAdmin ? (
          <Field label="Portée">
            <Input name="scope" required defaultValue="École" />
          </Field>
        ) : (
          <Field label="Portée">
            <Input name="scope" value={department} readOnly />
          </Field>
        )}
        <div className="flex items-end">
          <Button type="submit" className="w-full sm:w-auto">
            {isCoordinator ? 'Réserver la période' : 'Ajouter'}
          </Button>
        </div>
      </form>

      <ul className="mt-6 space-y-3">
        {visible.map((p) => (
          <li key={p.id} className="surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={p.type === 'ds' ? 'warn' : p.type === 'retake' ? 'sea' : 'neutral'}>
                  {p.type === 'ds' ? 'DS' : p.type === 'retake' ? 'Rattrapage' : 'Soutenance'}
                </Badge>
                <span className="font-medium">{p.label}</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {p.start} → {p.end} · {p.scope}
              </p>
              {p.type === 'defense' && (
                <p className="mt-1 text-xs text-slate-400">Période réservée — sans planning de jury</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
