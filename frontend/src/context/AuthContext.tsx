import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { apiFetch, setAuthToken } from '../api/client.ts';

export interface SessionUser {
  userId: number;
  roleId: number;
  roleName: string;
  username: string;
  fullName: string;
  email: string;
  permissions: string[];
}

interface AuthContextValue {
  user: SessionUser | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  setSession: (token: string, user: SessionUser) => void;
  logout: () => void;
  hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Token kept strictly in React memory (never persisted to localStorage)
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const setSession = useCallback((nextToken: string, nextUser: SessionUser) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: SessionUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setSession(data.token, data.user);
  }, [setSession]);

  const logout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (code: string) => Boolean(user?.permissions?.includes(code)),
    [user],
  );

  return (
    <AuthContext.Provider value={{ user, token, login, setSession, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
