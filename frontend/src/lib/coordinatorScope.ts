import type { User } from '../auth/AuthContext';
import {
  demoAnnouncements,
  demoPrograms,
  demoUnavailabilities,
  demoVersions,
  type DemoAnnouncement,
  type DemoVersion,
} from '../data/demo';

export type DeptProgram = (typeof demoPrograms)[number] & { department: string };

export const programsWithDepartment: DeptProgram[] = [
  { ...demoPrograms[0], department: 'Génie Informatique' },
  { ...demoPrograms[1], department: 'Génie Informatique' },
  { ...demoPrograms[2], department: 'Techniques de Management' },
  { ...demoPrograms[3], department: 'Techniques de communication et de commercialisation' },
];

export function coordinatorDepartment(user: User | null | undefined): string | null {
  const role = user?.roles.find((r) => r.role === 'coordinator');
  return role?.department_name ?? null;
}

export function departmentPrograms(user: User | null | undefined) {
  const dept = coordinatorDepartment(user);
  if (!dept) return programsWithDepartment;
  return programsWithDepartment.filter((p) => p.department === dept);
}

export function departmentProgramCodes(user: User | null | undefined): string[] {
  return departmentPrograms(user).map((p) => p.code);
}

export function departmentVersions(user: User | null | undefined): DemoVersion[] {
  const codes = new Set(departmentProgramCodes(user));
  return demoVersions.filter((v) => codes.has(v.program));
}

export type QueueAnnouncement = DemoAnnouncement & { interDepartment?: boolean };

export function departmentAnnouncements(user: User | null | undefined): QueueAnnouncement[] {
  const codes = new Set(departmentProgramCodes(user));
  return (demoAnnouncements as QueueAnnouncement[]).filter((a) => codes.has(a.program));
}

/** Enseignants du département (démo Génie Informatique). */
export const departmentTeachersDemo = [
  { name: 'A. Benali', email: 'enseignant.demo@uiz.ac.ma' },
  { name: 'M. Ouazzani', email: 'm.ouazzani@uiz.ac.ma' },
  { name: 'K. Idrissi', email: 'k.idrissi@uiz.ac.ma' },
];

export function departmentTeacherUnavailabilities() {
  return departmentTeachersDemo.map((teacher, index) => ({
    teacher: teacher.name,
    email: teacher.email,
    items: index === 0
      ? demoUnavailabilities
      : [
          {
            id: `u-${index}-1`,
            kind: 'weekly' as const,
            weekday: 'Vendredi',
            start: '16:30',
            end: '18:15',
            note: 'Encadrement',
          },
        ],
  }));
}

export function detectSessionConflicts(input: {
  room: string | null;
  teacher: string;
  start: string;
  end: string;
  dateOrWeekday: string;
  online: boolean;
}): { type: string; resource: string; detail: string }[] {
  const found: { type: string; resource: string; detail: string }[] = [];
  // Démo déterministe pour US-16
  if (!input.online && input.room === 'Amphi 1' && input.start === '08:30') {
    found.push({
      type: 'Salle',
      resource: 'Amphi 1',
      detail: 'déjà réservée le lundi 08:30–10:15 (Algorithmique — GLIN)',
    });
  }
  if (input.teacher === 'A. Benali' && input.start === '08:30') {
    found.push({
      type: 'Enseignant',
      resource: 'A. Benali',
      detail: 'déjà affecté le lundi 08:30–10:15',
    });
  }
  if (input.start >= input.end) {
    found.push({
      type: 'Horaire',
      resource: 'Plage',
      detail: 'l’heure de fin doit être postérieure à l’heure de début',
    });
  }
  return found;
}
