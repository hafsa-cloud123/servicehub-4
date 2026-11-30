import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getMe, login as loginRequest, registerUser, setAuthToken, setUnauthorizedHandler } from '../services/api.js';

export const AuthContext = createContext(null);

const TOKEN_KEY = 'servicehub_token';

// localStorage can be blocked by browser settings, so every access is wrapped in try/catch
const storage = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* ignore */
    }
  },
  remove: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

// Keeps the logged-in user in one place so every component can read it with useAuth().
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while we check a saved token on page load
  const [sessionExpired, setSessionExpired] = useState(false);

  const startSession = useCallback((token, nextUser) => {
    storage.set(token);
    setAuthToken(token);
    setUser(nextUser);
    setSessionExpired(false);
  }, []);

  const logout = useCallback(() => {
    storage.remove();
    setAuthToken(null);
    setUser(null);
  }, []);

  // If the server answers 401 (token expired or invalid), log the user out and say why.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      setSessionExpired(true);
    });
  }, [logout]);

  // Restore the session after a page refresh
  useEffect(() => {
    const token = storage.get();
    if (!token) {
      setLoading(false);
      return;
    }
    setAuthToken(token);
    getMe()
      .then((res) => setUser(res.data))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  const login = useCallback(
    async (email, password) => {
      const res = await loginRequest(email, password);
      startSession(res.data.token, res.data.user);
      return res.data.user;
    },
    [startSession]
  );

  const register = useCallback(
    async (data) => {
      const res = await registerUser(data);
      startSession(res.data.token, res.data.user);
      return res.data.user;
    },
    [startSession]
  );

  const value = useMemo(
    () => ({ user, loading, sessionExpired, isAuthenticated: !!user, login, register, logout, updateUser: setUser }),
    [user, loading, sessionExpired, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
