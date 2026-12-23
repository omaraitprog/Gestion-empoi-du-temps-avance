import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import api from '../api/client';
import {
  clearDemoStudentSession,
  studentAuth,
  type StudentSession,
} from '../api/studentAuth';
import { clearDemoStaffSession } from '../api/staffAuth';
import { clearAuthToken, getAuthToken, setAuthToken } from '../api/token';
import { hasRole } from '../lib/roles';

export type AssignedRole = {
  role: 'admin' | 'coordinator' | 'teacher' | 'student';
  department_id: number | null;
  department_name: string | null;
};

export type StudentOffering = {
  id: string;
  code: string | null;
  name: string | null;
  semester: number;
  regime?: string;
};

export type User = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  roles: AssignedRole[];
  student_offering?: StudentOffering | null;
  demo?: boolean;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithStudentCode: (email: string, code: string) => Promise<void>;
  requestStudentCode: (email: string) => Promise<{ message: string; demo?: boolean }>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function ensureCsrf() {
  await api.get('/sanctum/csrf-cookie');
}

function toUser(session: StudentSession | User): User {
  return {
    id: session.id,
    name: session.name,
    email: session.email,
    active: session.active,
    roles: session.roles,
    student_offering: 'student_offering' in session ? session.student_offering : undefined,
    demo: 'demo' in session ? session.demo : undefined,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    clearDemoStudentSession();
    clearDemoStaffSession();
    try {
      if (!getAuthToken()) {
        throw new Error('no-token');
      }
      const { data } = await api.get<User>('/api/user');
      setUser(data);
    } catch {
      clearAuthToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      clearDemoStudentSession();
      clearDemoStaffSession();
      await ensureCsrf();
      const { data } = await api.post<{ token: string; user: User }>('/login', { email, password });
      setAuthToken(data.token);
      setUser(data.user);
    },
    [],
  );

  const requestStudentCode = useCallback(async (email: string) => {
    return studentAuth.requestCode(email);
  }, []);

  const loginWithStudentCode = useCallback(async (email: string, code: string) => {
    clearDemoStaffSession();
    const session = await studentAuth.verifyCode(email, code);
    setUser(toUser(session));
  }, []);

  const logout = useCallback(async () => {
    const wasStudent = Boolean(user && hasRole(user, 'student'));
    clearDemoStudentSession();
    clearDemoStaffSession();
    try {
      if (getAuthToken()) {
        await api.post(wasStudent ? '/api/student/logout' : '/logout');
      }
    } catch {
      // session démo ou API indisponible
    }
    clearAuthToken();
    setUser(null);
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      loginWithStudentCode,
      requestStudentCode,
      logout,
      refresh,
    }),
    [user, loading, login, loginWithStudentCode, requestStudentCode, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé dans AuthProvider');
  }
  return ctx;
}
