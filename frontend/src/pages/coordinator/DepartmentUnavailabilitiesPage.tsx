import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import Badge from '../../components/ui/Badge';

type ApiItem = {
  id: string;
  kind: 'weekly' | 'dated';
  weekday: number | null;
  date: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  teacher: { id: string; name: string };
};

const weekdayLabels = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export default function DepartmentUnavailabilitiesPage() {
  const { user } = useAuth();
  const department =
    user?.roles.find((role) => role.role === 'coordinator')?.department_name ?? 'Département';

  const query = useQuery({
    queryKey: ['department-unavailabilities'],
    queryFn: async () => (await api.get<{ data: ApiItem[] }>('/api/teacher-unavailabilities')).data.data,
  });

  const rows = useMemo(() => {
    const grouped = new Map<string, { teacher: string; items: ApiItem[] }>();
    for (const item of query.data ?? []) {
      const key = item.teacher.id;
      const existing = grouped.get(key);
      if (existing) existing.items.push(item);
      else grouped.set(key, { teacher: item.teacher.name, items: [item] });
    }
    return [...grouped.values()];
  }, [query.data]);

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-[var(--color-sea)]">Espace coordinateur</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Indisponibilités des enseignants</h1>
      <p className="mt-2 text-sm text-slate-500">
        Consultation seule — {department}. Les enseignants saisissent leurs propres plages.
      </p>

      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les indisponibilités du département.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {rows.length === 0 && !query.isLoading && (
          <p className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-slate-500">
            Aucune indisponibilité saisie dans votre département.
          </p>
        )}
        {rows.map((row) => (
          <section key={row.teacher} className="surface rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-[var(--color-ink)]">{row.teacher}</h2>
              </div>
              <Badge tone="neutral">{row.items.length} plage(s)</Badge>
            </div>
            <ul className="mt-4 space-y-2">
              {row.items.map((item) => (
                <li key={item.id} className="rounded-xl bg-[var(--color-sand)]/70 px-3 py-2 text-sm">
                  <span className="font-medium">
                    {item.kind === 'weekly' ? weekdayLabels[item.weekday ?? 0] : item.date} · {item.start_time}–
                    {item.end_time}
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
