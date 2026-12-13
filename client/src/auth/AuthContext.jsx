import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);
const STORAGE_KEY = 'session';

const readSession = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const next = await apiRequest('/auth/login', { method: 'POST', body: credentials });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const register = useCallback(
    async (details) => {
      await apiRequest('/auth/register', { method: 'POST', body: details });
      await login({ email: details.email, password: details.password });
    },
    [login],
  );

  /** API call as the logged-in user; an expired session logs out. */
  const api = useCallback(
    async (path, options) => {
      try {
        return await apiRequest(path, { ...options, token: session?.token });
      } catch (error) {
        if (error.status === 401) logout();
        throw error;
      }
    },
    [session, logout],
  );

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user.role === 'ADMIN',
      login,
      register,
      logout,
      api,
    }),
    [session, login, register, logout, api],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
