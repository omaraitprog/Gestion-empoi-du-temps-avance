import { useMemo } from 'react';
import type { DemoOccurrence } from '../../data/demo';
import { sessionTone } from './sessionStyles';

const weekdayLabels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const HOUR_HEIGHT_PX = 68;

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

export type CalendarOccurrenceStatus = 'placed' | 'trying' | 'conflict';

type Props = {
  occurrences: DemoOccurrence[];
  weekStart: Date;
  selectedId?: string | null;
  /** États visuels pour le mode jeu solveur (tentative / conflit). */
  statusById?: Record<string, CalendarOccurrenceStatus>;
  startHour?: number;
  endHour?: number;
  maxBodyHeight?: number;
  onSelect?: (item: DemoOccurrence) => void;
};

export default function WeekCalendar({
  occurrences,
  weekStart,
  selectedId = null,
  statusById,
  startHour: startHourProp,
  endHour: endHourProp,
  maxBodyHeight = 560,
  onSelect,
}: Props) {
  const { startHour, endHour } = useMemo(() => {
    let start = startHourProp ?? 8;
    let end = endHourProp ?? 19;

    if (occurrences.length > 0) {
      const starts = occurrences.map((item) => parseMinutes(item.start));
      const ends = occurrences.map((item) => parseMinutes(item.end));
      const minStart = Math.min(...starts);
      const maxEnd = Math.max(...ends);
      start = Math.min(start, Math.max(7, Math.floor(minStart / 60)));
      end = Math.max(end, Math.min(23, Math.ceil(maxEnd / 60)));
    }

    // Temps aménagé : créneaux jusqu'à 21:30
    if (endHourProp == null) {
      end = Math.max(end, 22);
    }

    if (end <= start) end = start + 1;
    return { startHour: start, endHour: end };
  }, [endHourProp, occurrences, startHourProp]);

  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const totalMinutes = (endHour - startHour) * 60;
  const bodyHeight = hours.length * HOUR_HEIGHT_PX;
  const today = new Date();

  const days = weekdayLabels.map((label, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return { label, date, isToday: sameDay(date, today) };
  });

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_24px_rgba(26,35,50,0.06)]">
      <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-[var(--color-line)]">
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

      <div
        className="calendar-scroll relative overflow-y-auto overscroll-contain"
        style={{ maxHeight: maxBodyHeight }}
        role="region"
        aria-label="Grille horaire de la semaine"
      >
        <div
          className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]"
          style={{ height: bodyHeight }}
        >
          <div className="sticky left-0 z-20 border-r border-[var(--color-line)] bg-[var(--color-foam)]/95 backdrop-blur-[2px]">
            {hours.map((hour) => (
              <div
                key={hour}
                className="absolute right-2 -translate-y-1/2 text-[10px] font-medium tabular-nums text-slate-400"
                style={{ top: ((hour - startHour) / (endHour - startHour)) * bodyHeight }}
              >
                {String(hour).padStart(2, '0')}:00
              </div>
            ))}
            <div
              className="absolute right-2 text-[10px] font-medium tabular-nums text-slate-400"
              style={{ bottom: 4 }}
            >
              {String(endHour).padStart(2, '0')}:00
            </div>
          </div>

          {days.map((day, col) => (
            <div
              key={day.label}
              className={`relative border-r border-[var(--color-line)] last:border-r-0 ${
                day.isToday ? 'bg-[var(--color-sea-light)]/35' : 'bg-white'
              }`}
            >
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="absolute inset-x-0 border-t border-[var(--color-line)]/80"
                  style={{ top: ((hour - startHour) / (endHour - startHour)) * bodyHeight }}
                />
              ))}
              <div
                className="absolute inset-x-0 border-t border-[var(--color-line)]/80"
                style={{ top: bodyHeight - 1 }}
              />

              {occurrences
                .filter((item) => dayIndex(item.date) === col)
                .map((item) => {
                  const topPx =
                    ((parseMinutes(item.start) - startHour * 60) / totalMinutes) * bodyHeight;
                  const heightPx = Math.max(
                    ((parseMinutes(item.end) - parseMinutes(item.start)) / totalMinutes) * bodyHeight,
                    36,
                  );
                  const tone = sessionTone(item.type, item.online);
                  const selected = selectedId === item.id;
                  const status = statusById?.[item.id];
                  const statusClass =
                    status === 'trying'
                      ? 'bg-amber-400 text-amber-950 shadow-lg shadow-amber-400/40 ring-2 ring-amber-200 animate-pulse z-20'
                      : status === 'conflict'
                        ? 'bg-red-500 text-white shadow-lg shadow-red-500/45 ring-2 ring-red-200 z-20 animate-bounce'
                        : selected
                          ? 'bg-[var(--color-sea)] text-white shadow-lg shadow-[var(--color-sea)]/35 ring-2 ring-white'
                          : tone.block;
                  const lightText = selected || status === 'conflict';
                  return (
                    <button
                      key={`${item.id}-${item.date}-${item.start}`}
                      type="button"
                      onClick={() => onSelect?.(item)}
                      className={`absolute inset-x-1 z-10 overflow-hidden rounded-xl px-2 py-1.5 text-left transition ${statusClass} hover:-translate-y-0.5`}
                      style={{ top: Math.max(topPx, 0), height: heightPx }}
                      title={`${item.module} · ${item.start}–${item.end}`}
                    >
                      <p className="truncate text-[11px] font-semibold leading-tight">{item.module}</p>
                      <p
                        className={`truncate text-[10px] ${
                          lightText ? 'text-white/80' : status === 'trying' ? 'text-amber-950/80' : 'opacity-80'
                        }`}
                      >
                        {item.start}–{item.end}
                      </p>
                      <p
                        className={`truncate text-[10px] ${
                          lightText ? 'text-white/70' : status === 'trying' ? 'text-amber-950/70' : 'opacity-70'
                        }`}
                      >
                        {item.online ? 'En ligne' : item.room ?? item.type}
                      </p>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[var(--color-line)] bg-[var(--color-foam)] px-3 py-1.5 text-[10px] text-slate-400">
        <span>
          {String(startHour).padStart(2, '0')}:00 – {String(endHour).padStart(2, '0')}:00
        </span>
        <span>Faites défiler pour voir tous les créneaux</span>
      </div>
    </div>
  );
}
