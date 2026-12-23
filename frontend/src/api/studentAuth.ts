import api from './client';
import { setAuthToken } from './token';

export const STUDENT_EMAIL_DOMAIN = '@edu.uiz.ac.ma';
const DEMO_STORAGE_KEY = 'esta_student_session';

export type StudentSession = {
  id: number;
  name: string;
  email: string;
  active: true;
  roles: [{ role: 'student'; department_id: null; department_name: null }];
  student_offering?: {
    id: string;
    code: string | null;
    name: string | null;
    semester: number;
    regime?: string;
  } | null;
  demo: boolean;
};

export function isStudentEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(STUDENT_EMAIL_DOMAIN);
}

export function normalizeStudentEmail(email: string): string {
  return email.trim().toLowerCase();
}

export type StudentAuthenticator = {
  requestCode: (email: string) => Promise<{ message: string; demo?: boolean }>;
  verifyCode: (email: string, code: string) => Promise<StudentSession>;
};

async function ensureCsrf() {
  await api.get('/sanctum/csrf-cookie');
}

function apiMessage(error: unknown, fallback: string): string {
  const data = (error as {
    response?: { data?: { message?: string; errors?: Record<string, string[]> } };
  })?.response?.data;
  return Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? fallback;
}

export const studentAuth: StudentAuthenticator = {
  async requestCode(email) {
    const normalized = normalizeStudentEmail(email);
    if (!isStudentEmail(normalized)) {
      throw new Error(`Utilisez une adresse se terminant par ${STUDENT_EMAIL_DOMAIN}.`);
    }
    try {
      await ensureCsrf();
      const { data } = await api.post<{ message?: string }>('/api/student/request-code', { email: normalized });
      return { message: data.message ?? 'Si l’adresse est valide, un code a été envoyé.' };
    } catch (error) {
      throw new Error(apiMessage(error, 'Impossible d’envoyer le code.'));
    }
  },
  async verifyCode(email, code) {
    const normalized = normalizeStudentEmail(email);
    try {
      await ensureCsrf();
      const { data } = await api.post<{
        token: string;
        data: Omit<StudentSession, 'demo'>;
      }>('/api/student/verify-code', { email: normalized, code });
      setAuthToken(data.token);
      return {
        ...data.data,
        demo: false,
        active: true as const,
        roles: data.data.roles as StudentSession['roles'],
      };
    } catch (error) {
      throw new Error(apiMessage(error, 'Code invalide.'));
    }
  },
};

/** Nettoyage d’anciennes sessions démo locales (plus utilisées). */
export function clearDemoStudentSession() {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  sessionStorage.removeItem(DEMO_STORAGE_KEY);
}
