import { useMemo } from 'react';
import type { DemoOccurrence } from '../../data/demo';
import { formatDayHeading, sessionTone } from './sessionStyles';

export default function SessionList({
  occurrences,
  selectedId = null,
  onSelect,
}: {
  occurrences: DemoOccurrence[];
  selectedId?: string | null;
  onSelect?: (item: DemoOccurrence) => void;
}) {
  const byDay = useMemo(() => {
    const map = new Map<string, DemoOccurrence[]>();
    const sorted = [...occurrences].sort((a, b) =>
      a.date === b.date ? a.start.localeCompare(b.start) : a.date.localeCompare(b.date),
    );
    for (const item of sorted) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return [...map.entries()];
  }, [occurrences]);

  if (occurrences.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white px-4 py-12 text-center text-sm text-slate-400">
        Aucune séance sur cette période.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {byDay.map(([date, items]) => (
        <section key={date}>
          <h3 className="mb-3 text-sm font-semibold capitalize text-[var(--color-ink)]">
            {formatDayHeading(date)}
            <span className="ml-2 font-normal text-slate-400">
              · {items.length} séance{items.length > 1 ? 's' : ''}
            </span>
          </h3>
          <ul className="space-y-3">
            {items.map((item) => {
              const tone = sessionTone(item.type, item.online);
              const selected = selectedId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect?.(item)}
                    className={`data-row w-full px-4 py-4 text-left ${selected ? 'data-row-active' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`font-semibold ${selected ? 'text-white' : 'text-[var(--color-ink)]'}`}>
                          {item.module}
                        </p>
                        <p className={`mt-1 text-sm ${selected ? 'text-white/80' : 'text-slate-400'}`}>
                          {item.start}–{item.end} · {item.teachers.join(', ') || '—'}
                        </p>
                        <p className={`mt-1 text-sm ${selected ? 'text-white/70' : 'text-slate-500'}`}>
                          {item.groups.join(', ')} · {item.online ? 'En ligne' : item.room ?? 'Salle —'}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          selected ? 'bg-white/20 text-white' : tone.chip
                        }`}
                      >
                        {item.online ? 'En ligne' : item.type}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
