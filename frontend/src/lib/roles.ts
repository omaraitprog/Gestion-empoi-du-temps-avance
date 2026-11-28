import type { AssignedRole, User } from '../auth/AuthContext';

export const roleLabels: Record<AssignedRole['role'], string> = {
  admin: 'Administrateur',
  coordinator: 'Coordinateur',
  teacher: 'Enseignant',
  student: 'Étudiant',
};

export function hasRole(user: User | null | undefined, role: AssignedRole['role']) {
  return Boolean(user?.roles.some((item) => item.role === role));
}

export function formatRole(assignment: AssignedRole): string {
  const label = roleLabels[assignment.role] ?? assignment.role;
  return assignment.department_name ? `${label} — ${assignment.department_name}` : label;
}

export function primaryWorkspace(user: User | null | undefined): string {
  if (!user) return '/calendrier';
  if (hasRole(user, 'admin')) return '/app';
  if (hasRole(user, 'coordinator')) return '/app';
  if (hasRole(user, 'teacher')) return '/app';
  if (hasRole(user, 'student')) return '/calendrier';
  return '/app';
}
