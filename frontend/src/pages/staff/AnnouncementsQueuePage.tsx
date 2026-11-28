import { useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import { departmentAnnouncements, type QueueAnnouncement } from '../../lib/coordinatorScope';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Field, Textarea } from '../../components/ui/Field';
import { announcementTypeLabels, demoAnnouncements } from '../../data/demo';

export default function AnnouncementsQueuePage() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, 'admin');
  const isCoordinator = hasRole(user, 'coordinator') && !isAdmin;

  const initial = useMemo(
    () => (isAdmin ? (demoAnnouncements as QueueAnnouncement[]) : departmentAnnouncements(user)),
    [isAdmin, user],
  );
  const [items, setItems] = useState<QueueAnnouncement[]>(initial);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const pending = items.filter((i) => i.status === 'proposed');

  function canValidate(item: QueueAnnouncement) {
    if (isAdmin) return true;
    if (item.interDepartment) return false;
    return true;
  }

  function validate(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item || !canValidate(item)) return;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: 'validated' as const } : i)));
  }

  function reject() {
    if (!rejectId || !reason) return;
    const item = items.find((i) => i.id === rejectId);
    if (!item || !canValidate(item)) return;
    setItems((prev) => prev.map((i) => (i.id === rejectId ? { ...i, status: 'rejected' as const } : i)));
    setRejectId(null);
    setReason('');
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">
        {isAdmin ? 'Administration' : isCoordinator ? 'Espace coordinateur' : 'Avis'}
      </p>
      <h1 className="font-display mt-1 text-3xl font-semibold">File de validation</h1>
      <p className="mt-2 text-sm text-slate-500">
        {pending.length} avis en attente.
        {isAdmin
          ? ' Vous pouvez valider n’importe quel avis, y compris inter-départements.'
          : isCoordinator
            ? ' Les avis inter-départements sont réservés à l’administrateur.'
            : ''}
      </p>

      <ul className="mt-6 space-y-3">
        {pending.length === 0 && (
          <li className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-slate-500">
            Aucun avis à traiter.
          </li>
        )}
        {pending.map((item) => {
          const allowed = canValidate(item);
          return (
            <li key={item.id} className="surface rounded-2xl p-5">
              <div className="flex flex-wrap gap-2">
                <Badge tone="warn">Proposé</Badge>
                <Badge tone="sea">{announcementTypeLabels[item.type]}</Badge>
                {item.interDepartment && <Badge tone="danger">Inter-départements</Badge>}
              </div>
              <p className="mt-3">{item.body}</p>
              <p className="mt-2 text-sm text-slate-500">
                {item.teacher} · {item.program} · {item.occurrenceDate}
              </p>

              {allowed ? (
                <div className="mt-4 flex gap-2">
                  <Button type="button" onClick={() => validate(item.id)}>Valider</Button>
                  <Button type="button" variant="danger" onClick={() => setRejectId(item.id)}>Refuser</Button>
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">
                  Validation réservée à l’administrateur (séance partagée entre départements).
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/40 p-4">
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <h3 className="text-lg font-semibold">Refuser l’avis</h3>
            <div className="mt-4">
              <Field label="Motif">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
              </Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRejectId(null)}>Annuler</Button>
              <Button type="button" variant="danger" onClick={reject} disabled={!reason}>Confirmer</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
