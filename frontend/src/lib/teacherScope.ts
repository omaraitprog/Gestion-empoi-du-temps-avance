import type { User } from '../auth/AuthContext';
import {
  demoAnnouncements,
  demoOccurrences,
  demoUnavailabilities,
  type DemoAnnouncement,
  type DemoOccurrence,
} from '../data/demo';

/** Nom d’affichage enseignant utilisé dans les données démo. */
export function teacherDisplayName(user: User | null | undefined): string {
  if (!user) return '';
  if (user.name) return user.name;
  return user.email.split('@')[0] ?? '';
}

export function myPublishedSessions(user: User | null | undefined): DemoOccurrence[] {
  const name = teacherDisplayName(user);
  return demoOccurrences.filter((item) => item.teachers.some((t) => t === name || t.includes(name) || name.includes(t)));
}

export function myAnnouncements(user: User | null | undefined): DemoAnnouncement[] {
  const name = teacherDisplayName(user);
  return demoAnnouncements.filter((item) => item.teacher === name || item.teacher.includes(name));
}

export function initialUnavailabilities() {
  return [...demoUnavailabilities];
}

/** Avertissement non bloquant : salle déjà utilisée sur une autre séance démo (US-25). */
export function roomOccupationWarning(room: string, date: string, start: string, end: string): string | null {
  if (!room || !date) return null;
  const occupied = demoOccurrences.some((item) => {
    if (item.online || item.room !== room || item.date !== date) return false;
    return timesOverlap(item.start, item.end, start, end);
  });
  if (!occupied) return null;
  return `La salle ${room} semble déjà prise le ${date} entre ${start} et ${end}. Vous pouvez quand même proposer l’avis (avertissement non bloquant).`;
}

function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  const as = toMinutes(aStart);
  const ae = toMinutes(aEnd);
  const bs = toMinutes(bStart);
  const be = toMinutes(bEnd);
  return as < be && bs < ae;
}
