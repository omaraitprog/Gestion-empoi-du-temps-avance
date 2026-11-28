import type { DemoOccurrence } from '../../data/demo';

const weekdayLabels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function parseMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function dayIndex(date: string) {
  const d = new Date(`${date}T12:00:00`);
  const js = d.getDay();
  return js === 0 ? 6 : js - 1;
}

type Props = {
  occurrences: DemoOccurrence[];
  startHour?: number;
  endHour?: number;
  onSelect?: (item: DemoOccurrence) => void;
};

export default function WeekCalendar({
  occurrences,
  startHour = 8,
  endHour = 22,
  onSelect,
}: Props) {
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const total = (endHour - startHour) * 60;

  return (
    <div className="surface-elevated overflow-hidden rounded-2xl">
      <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-[var(--color-line)] bg-[var(--color-sand)]/70">
        <div />
        {weekdayLabels.map((label) => (
          <div key={label} className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
            {label}
          </div>
        ))}
      </div>

      <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]" style={{ minHeight: 520 }}>
        <div className="relative border-r border-[var(--color-line)]">
          {hours.map((hour) => (
            <div
              key={hour}
              className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-slate-400"
              style={{ top: `${((hour - startHour) / (endHour - startHour)) * 100}%` }}
            >
              {String(hour).padStart(2, '0')}:00
            </div>
          ))}
        </div>

        {weekdayLabels.map((_, col) => (
          <div key={col} className="relative border-r border-[var(--color-line)] last:border-r-0">
            {hours.map((hour) => (
              <div
                key={hour}
                className="absolute inset-x-0 border-t border-[var(--color-line)]/70"
                style={{ top: `${((hour - startHour) / (endHour - startHour)) * 100}%` }}
              />
            ))}

            {occurrences
              .filter((item) => dayIndex(item.date) === col)
              .map((item) => {
                const top = ((parseMinutes(item.start) - startHour * 60) / total) * 100;
                const height = ((parseMinutes(item.end) - parseMinutes(item.start)) / total) * 100;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect?.(item)}
                    className={`absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1.5 text-left transition hover:brightness-95 ${
                      item.online
                        ? 'bg-[var(--color-sea-light)] text-[var(--color-sea-deep)] ring-1 ring-[var(--color-sea)]/25'
                        : 'bg-[var(--color-ink)] text-white'
                    }`}
                    style={{ top: `${Math.max(top, 0)}%`, height: `${Math.max(height, 6)}%` }}
                  >
                    <p className="truncate text-[11px] font-semibold leading-tight">{item.module}</p>
                    <p className="truncate text-[10px] opacity-80">
                      {item.start}–{item.end} · {item.online ? 'En ligne' : item.room}
                    </p>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}
