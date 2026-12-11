import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, loadSession, saveSession, SESSION_EXPIRED, type Session } from './api';

interface AuthContextValue {
  session: Session | null;
  /** True when the last session ended because the API rejected the token. */
  expired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(loadSession);
  const [expired, setExpired] = useState(false);

  const update = (next: Session | null, wasExpired = false) => {
    saveSession(next);
    setSession(next);
    setExpired(wasExpired);
  };

  useEffect(() => {
    const expire = () => update(null, true);
    window.addEventListener(SESSION_EXPIRED, expire);
    return () => window.removeEventListener(SESSION_EXPIRED, expire);
  }, []);

  const value: AuthContextValue = {
    session,
    expired,
    login: async (email, password) => update(await api.login(email, password)),
    register: async (name, email, password) => update(await api.register(name, email, password)),
    logout: () => update(null),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
