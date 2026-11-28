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
  loadDemoStudentSession,
  studentAuth,
  type StudentSession,
} from '../api/studentAuth';
import {
  clearDemoStaffSession,
  loadDemoStaffSession,
  tryDemoStaffLogin,
} from '../api/staffAuth';

export type AssignedRole = {
  role: 'admin' | 'coordinator' | 'teacher' | 'student';
  department_id: number | null;
  department_name: string | null;
};

export type User = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  roles: AssignedRole[];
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
    demo: 'demo' in session ? session.demo : undefined,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get<User>('/api/user');
      clearDemoStudentSession();
      clearDemoStaffSession();
      setUser(data);
    } catch {
      const staff = loadDemoStaffSession();
      const student = loadDemoStudentSession();
      setUser(staff ? toUser(staff) : student ? toUser(student) : null);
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
      try {
        await ensureCsrf();
        await api.post('/login', { email, password });
        clearDemoStaffSession();
        await refresh();
        return;
      } catch (error) {
        const demo = tryDemoStaffLogin(email, password);
        if (demo) {
          setUser(demo);
          return;
        }
        throw error;
      }
    },
    [refresh],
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
    clearDemoStudentSession();
    clearDemoStaffSession();
    try {
      await ensureCsrf();
      await api.post('/logout');
    } catch {
      // session démo ou API indisponible
    }
    setUser(null);
  }, []);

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
