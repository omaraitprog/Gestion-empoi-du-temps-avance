/** Identifiants seed locaux (voir docs/DEMO.md). Affichés sur l’écran de connexion. */
export const SEED_ACCOUNTS = {
  admin: { email: 'admin@univ.local', password: 'password' },
  coordinator: { email: 'coordinateur.gi@uiz.ac.ma', password: 'password' },
  teacher: { email: 'enseignant01@uiz.ac.ma', password: 'password' },
} as const;

const DEMO_STORAGE_KEY = 'esta_staff_demo_session';

/** Nettoyage d’anciennes sessions démo locales (plus utilisées). */
export function clearDemoStaffSession() {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  sessionStorage.removeItem(DEMO_STORAGE_KEY);
}
