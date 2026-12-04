import type { DemoOccurrence } from '../../data/demo';
import { sessionTone } from './sessionStyles';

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

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

type Props = {
  occurrences: DemoOccurrence[];
  weekStart: Date;
  selectedId?: string | null;
  startHour?: number;
  endHour?: number;
  onSelect?: (item: DemoOccurrence) => void;
};

export default function WeekCalendar({
  occurrences,
  weekStart,
  selectedId = null,
  startHour = 8,
  endHour = 19,
  onSelect,
}: Props) {
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const total = (endHour - startHour) * 60;
  const today = new Date();

  const days = weekdayLabels.map((label, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return { label, date, isToday: sameDay(date, today) };
  });

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_24px_rgba(26,35,50,0.06)]">
      <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-[var(--color-line)]">
        <div className="border-r border-[var(--color-line)] bg-[var(--color-foam)]" />
        {days.map((day) => (
          <div
            key={day.label}
            className={`border-r border-[var(--color-line)] px-1 py-3 text-center last:border-r-0 ${
              day.isToday ? 'bg-[var(--color-sea-light)]' : 'bg-[var(--color-foam)]'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-wide ${
                day.isToday ? 'text-[var(--color-sea)]' : 'text-slate-400'
              }`}
            >
              {day.label}
            </p>
            <p
              className={`mt-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                day.isToday ? 'bg-[var(--color-sea)] text-white' : 'text-[var(--color-ink)]'
              }`}
            >
              {day.date.getDate()}
            </p>
          </div>
        ))}
      </div>

      <div className="relative grid grid-cols-[52px_repeat(7,minmax(0,1fr))]" style={{ minHeight: 560 }}>
        <div className="relative border-r border-[var(--color-line)] bg-[var(--color-foam)]/50">
          {hours.map((hour) => (
            <div
              key={hour}
              className="absolute right-2 -translate-y-1/2 text-[10px] tabular-nums text-slate-400"
              style={{ top: `${((hour - startHour) / (endHour - startHour)) * 100}%` }}
            >
              {String(hour).padStart(2, '0')}:00
            </div>
          ))}
        </div>

        {days.map((day, col) => (
          <div
            key={day.label}
            className={`relative border-r border-[var(--color-line)] last:border-r-0 ${
              day.isToday ? 'bg-[var(--color-sea-light)]/35' : ''
            }`}
          >
            {hours.map((hour) => (
              <div
                key={hour}
                className="absolute inset-x-0 border-t border-[var(--color-line)]/80"
                style={{ top: `${((hour - startHour) / (endHour - startHour)) * 100}%` }}
              />
            ))}

            {occurrences
              .filter((item) => dayIndex(item.date) === col)
              .map((item) => {
                const top = ((parseMinutes(item.start) - startHour * 60) / total) * 100;
                const height = ((parseMinutes(item.end) - parseMinutes(item.start)) / total) * 100;
                const tone = sessionTone(item.type, item.online);
                const selected = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect?.(item)}
                    className={`absolute inset-x-1 z-10 overflow-hidden rounded-xl px-2 py-1.5 text-left transition ${
                      selected
                        ? 'bg-[var(--color-sea)] text-white shadow-lg shadow-[var(--color-sea)]/35 ring-2 ring-white'
                        : tone.block
                    } hover:-translate-y-0.5`}
                    style={{ top: `${Math.max(top, 0)}%`, height: `${Math.max(height, 7)}%` }}
                    title={`${item.module} · ${item.start}–${item.end}`}
                  >
                    <p className="truncate text-[11px] font-semibold leading-tight">{item.module}</p>
                    <p className={`truncate text-[10px] ${selected ? 'text-white/80' : 'opacity-80'}`}>
                      {item.start}–{item.end}
                    </p>
                    <p className={`truncate text-[10px] ${selected ? 'text-white/70' : 'opacity-70'}`}>
                      {item.online ? 'En ligne' : item.room ?? item.type}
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
