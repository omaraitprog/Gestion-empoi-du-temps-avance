import { useAuth } from '../../auth/AuthContext';
import Badge from '../../components/ui/Badge';
import { coordinatorDepartment, departmentTeacherUnavailabilities } from '../../lib/coordinatorScope';

export default function DepartmentUnavailabilitiesPage() {
  const { user } = useAuth();
  const department = coordinatorDepartment(user) ?? 'Département';
  const rows = departmentTeacherUnavailabilities();

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">Espace coordinateur</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Indisponibilités des enseignants</h1>
      <p className="mt-2 text-sm text-slate-500">
        Consultation seule — {department}. Les enseignants saisissent leurs propres plages.
      </p>

      <div className="mt-6 space-y-4">
        {rows.map((row) => (
          <section key={row.email} className="surface rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-[var(--color-ink)]">{row.teacher}</h2>
                <p className="text-sm text-slate-500">{row.email}</p>
              </div>
              <Badge tone="neutral">{row.items.length} plage(s)</Badge>
            </div>
            <ul className="mt-4 space-y-2">
              {row.items.map((item) => (
                <li key={item.id} className="rounded-xl bg-[var(--color-sand)]/70 px-3 py-2 text-sm">
                  <span className="font-medium">
                    {item.kind === 'weekly' ? item.weekday : item.date} · {item.start}–{item.end}
                  </span>
                  {item.note && <span className="text-slate-500"> — {item.note}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
