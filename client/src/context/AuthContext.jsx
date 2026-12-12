import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, getToken, setToken } from '../api/client';
import { AuthContext } from './auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));

  // Restore the session on page load if a token is saved.
  useEffect(() => {
    if (!getToken()) return;
    authApi
      .me()
      .then(setUser)
      .catch((err) => {
        // A 401 means the token is bad. Any other failure (server down, no network)
        // shouldn't throw away a session that may still be valid.
        if (err.response?.status === 401) setToken(null);
      })
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('plateful:logout', onLogout);
    return () => window.removeEventListener('plateful:logout', onLogout);
  }, []);

  const login = useCallback(async (credentials) => {
    const { token, user: loggedIn } = await authApi.login(credentials);
    setToken(token);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (details) => {
    const { token, user: created } = await authApi.register(details);
    setToken(token);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, checking, login, register, logout }),
    [user, checking, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
