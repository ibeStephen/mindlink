// ─────────────────────────────────────────────────────────────
// src/hooks/useAuth.tsx — who is logged in, available to every screen
//   const { user, isLoggedIn, login, register, logout, refreshUser } = useAuth();
// ─────────────────────────────────────────────────────────────
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import {
  authAPI, getAccessToken, clearTokens, setSessionExpiredHandler, errorStatus, User,
} from '../services/api';

type AuthContextType = {
  user: User | null;
  isLoading: boolean;                 // true while the saved session is being checked at launch
  isLoggedIn: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, onboarding?: object) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;   // re-read the profile (streak etc.) from the server
  updateUser: (updates: Partial<User>) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // If the server refuses to renew the session, drop back to the Login screen
    setSessionExpiredHandler(() => setUser(null));

    (async () => {
      try {
        const token = await getAccessToken();
        if (token) setUser(await authAPI.getMe(10000));
      } catch (err) {
        // Only forget the session if the server really rejected it.
        // A flaky connection at launch must NOT log people out.
        const status = errorStatus(err);
        if (status === 401 || status === 403) await clearTokens();
      } finally {
        setIsLoading(false);
      }
    })();

    return () => setSessionExpiredHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setUser(await authAPI.login(email, password));
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, onboarding?: object) => {
    setUser(await authAPI.register(name, email, password, onboarding));
  }, []);

  const logout = useCallback(async () => {
    await authAPI.logout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try { setUser(await authAPI.getMe()); } catch { /* keep the current user */ }
  }, []);

  const updateUser = useCallback((updates: Partial<User>) => {
    setUser(prev => (prev ? { ...prev, ...updates } : prev));
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, isLoggedIn: !!user, login, register, logout, refreshUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
