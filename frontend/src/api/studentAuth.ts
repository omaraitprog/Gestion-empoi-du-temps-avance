import api from './client';
import { clearAuthToken, setAuthToken } from './token';

export const STUDENT_EMAIL_DOMAIN = '@edu.uiz.ac.ma';
export const DEMO_STUDENT_CODE = '123456';
const DEMO_STORAGE_KEY = 'esta_student_session';

export type StudentSession = {
  id: number;
  name: string;
  email: string;
  active: true;
  roles: [{ role: 'student'; department_id: null; department_name: null }];
  demo: boolean;
};

export function isStudentEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(STUDENT_EMAIL_DOMAIN);
}

export function normalizeStudentEmail(email: string): string {
  return email.trim().toLowerCase();
}

function displayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'étudiant';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Interface alignée sur StudentAuthenticator (US-26) — prêt pour brancher l’API Laravel. */
export type StudentAuthenticator = {
  requestCode: (email: string) => Promise<{ message: string; demo?: boolean }>;
  verifyCode: (email: string, code: string) => Promise<StudentSession>;
};

async function ensureCsrf() {
  await api.get('/sanctum/csrf-cookie');
}

const apiAuthenticator: StudentAuthenticator = {
  async requestCode(email) {
    await ensureCsrf();
    const { data } = await api.post<{ message?: string }>('/api/student/request-code', { email });
    return { message: data.message ?? 'Si l’adresse est valide, un code a été envoyé.' };
  },
  async verifyCode(email, code) {
    await ensureCsrf();
    const { data } = await api.post<{
      token: string;
      data: Omit<StudentSession, 'demo'>;
    }>('/api/student/verify-code', { email, code });
    setAuthToken(data.token);
    return {
      ...data.data,
      demo: false,
      active: true as const,
      roles: data.data.roles as StudentSession['roles'],
    };
  },
};

/** Authentification locale de démonstration tant que l’API US-26 n’est pas disponible. */
const demoAuthenticator: StudentAuthenticator = {
  async requestCode(email) {
    if (!isStudentEmail(email)) {
      throw new Error(`Utilisez une adresse se terminant par ${STUDENT_EMAIL_DOMAIN}.`);
    }
    await new Promise((r) => setTimeout(r, 350));
    return {
      message: `Un code a été envoyé à ${email}. En démonstration, utilisez ${DEMO_STUDENT_CODE}.`,
      demo: true,
    };
  },
  async verifyCode(email, code) {
    if (!isStudentEmail(email)) {
      throw new Error(`Utilisez une adresse se terminant par ${STUDENT_EMAIL_DOMAIN}.`);
    }
    const normalized = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(normalized)) {
      throw new Error('Le code doit contenir exactement 6 chiffres.');
    }
    await new Promise((r) => setTimeout(r, 350));
    if (normalized !== DEMO_STUDENT_CODE) {
      throw new Error('Code incorrect ou expiré.');
    }
    const session: StudentSession = {
      id: -1,
      name: displayNameFromEmail(email),
      email: normalizeStudentEmail(email),
      active: true,
      roles: [{ role: 'student', department_id: null, department_name: null }],
      demo: true,
    };
    clearAuthToken();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(session));
    return session;
  },
};

function isNetworkOrMissingRoute(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === undefined || status === 404 || status === 501;
}

export const studentAuth: StudentAuthenticator = {
  async requestCode(email) {
    const normalized = normalizeStudentEmail(email);
    if (!isStudentEmail(normalized)) {
      throw new Error(`Utilisez une adresse se terminant par ${STUDENT_EMAIL_DOMAIN}.`);
    }
    try {
      return await apiAuthenticator.requestCode(normalized);
    } catch (error) {
      if (isNetworkOrMissingRoute(error)) {
        return demoAuthenticator.requestCode(normalized);
      }
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        (error instanceof Error ? error.message : 'Impossible d’envoyer le code.');
      throw new Error(message);
    }
  },
  async verifyCode(email, code) {
    const normalized = normalizeStudentEmail(email);
    try {
      return await apiAuthenticator.verifyCode(normalized, code);
    } catch (error) {
      if (isNetworkOrMissingRoute(error)) {
        return demoAuthenticator.verifyCode(normalized, code);
      }
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        (error instanceof Error ? error.message : 'Code invalide.');
      throw new Error(message);
    }
  },
};

export function loadDemoStudentSession(): StudentSession | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY) ?? sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StudentSession;
  } catch {
    return null;
  }
}

export function clearDemoStudentSession() {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  sessionStorage.removeItem(DEMO_STORAGE_KEY);
}
