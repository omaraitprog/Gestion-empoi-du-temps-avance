import type { DemoOccurrence } from '../../data/demo';
import Badge from '../ui/Badge';

export default function SessionList({
  occurrences,
  onSelect,
}: {
  occurrences: DemoOccurrence[];
  onSelect?: (item: DemoOccurrence) => void;
}) {
  if (occurrences.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-slate-500">
        Aucune séance sur cette période.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {occurrences.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect?.(item)}
            className="surface w-full rounded-2xl p-4 text-left transition hover:border-[var(--color-sea)]/40"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium text-[var(--color-ink)]">{item.module}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {item.date} · {item.start}–{item.end}
                </p>
              </div>
              <Badge tone={item.online ? 'sea' : 'neutral'}>{item.online ? 'En ligne' : item.type}</Badge>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {item.teachers.join(', ')} · {item.groups.join(', ')} ·{' '}
              {item.online ? 'Sans salle' : item.room}
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}
