import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getStoredUser, getToken, clearAuthStorage, setStoredUser } from '../utils/auth';
import { restoreSession } from '../utils/authBootstrap';
import { apiLogout, validateSession } from '../api/authApi';
import { refreshAccessToken } from '../api/request';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function run() {
      setLoading(true);
      try {
        const result = await restoreSession(getToken(), refreshAccessToken, validateSession);
        if (!alive) return;
        if (result?.valid) {
          const nextUser = result.user || result;
          setUser(nextUser);
          setStoredUser(nextUser);
        } else {
          clearAuthStorage();
          setUser(null);
        }
      } catch {
        if (!alive) return;
        clearAuthStorage();
        setUser(null);
      } finally {
        if (alive) setLoading(false);
      }
    }
    run();
    return () => {
      alive = false;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      /* best effort: still clear the local session */
    }
    clearAuthStorage();
    setUser(null);
    window.location.href = '/';
  }, []);

  const setUserContext = useCallback((nextUser) => {
    try {
      setStoredUser(nextUser);
    } catch {
      /* ignore */
    }
    setUser(nextUser);
  }, []);

  const value = useMemo(() => ({ user, loading, logout, setUserContext }), [user, loading, logout, setUserContext]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);