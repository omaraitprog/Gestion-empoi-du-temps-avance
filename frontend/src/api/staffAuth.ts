import type { User } from '../auth/AuthContext';

const DEMO_STORAGE_KEY = 'esta_staff_demo_session';

/** Compte enseignant de démonstration (H7). */
export const DEMO_TEACHER = {
  email: 'enseignant.demo@uiz.ac.ma',
  password: 'password',
  user: {
    id: -10,
    name: 'A. Benali',
    email: 'enseignant.demo@uiz.ac.ma',
    active: true,
    demo: true,
    roles: [{ role: 'teacher' as const, department_id: 3, department_name: 'Génie Informatique' }],
  } satisfies User,
};

/** Compte coordinateur de démonstration — département Génie Informatique. */
export const DEMO_COORDINATOR = {
  email: 'coordinateur.demo@uiz.ac.ma',
  password: 'password',
  user: {
    id: -20,
    name: 'Coordinateur GLIN',
    email: 'coordinateur.demo@uiz.ac.ma',
    active: true,
    demo: true,
    roles: [{ role: 'coordinator' as const, department_id: 3, department_name: 'Génie Informatique' }],
  } satisfies User,
};

/** Compte administrateur de démonstration. */
export const DEMO_ADMIN = {
  email: 'admin.demo@uiz.ac.ma',
  password: 'password',
  user: {
    id: -1,
    name: 'Administrateur EST',
    email: 'admin.demo@uiz.ac.ma',
    active: true,
    demo: true,
    roles: [{ role: 'admin' as const, department_id: null, department_name: null }],
  } satisfies User,
};

const demoAccounts = [DEMO_ADMIN, DEMO_TEACHER, DEMO_COORDINATOR];

export function tryDemoStaffLogin(email: string, password: string): User | null {
  const normalized = email.trim().toLowerCase();
  const match = demoAccounts.find((account) => account.email === normalized && account.password === password);
  if (!match) return null;
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(match.user));
  return match.user;
}

export function loadDemoStaffSession(): User | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY) ?? sessionStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function clearDemoStaffSession() {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  sessionStorage.removeItem(DEMO_STORAGE_KEY);
}
