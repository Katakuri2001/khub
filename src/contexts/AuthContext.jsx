import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getUser, setUser, clearUser } from '../utils/auth';
import { getCurrentUser, signIn as apiSignIn, logout as apiSignOut } from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const storedUser = getUser();
    if (storedUser) {
      setUserState(storedUser);
      setLoading(false);
      return;
    }

    getCurrentUser()
      .then((resp) => {
        if (resp?.user) {
          setUserState(resp.user);
          setUser(resp.user);
        }
      })
      .catch(() => {
        clearUser();
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const signin = async (email, password) => {
    setError(null);
    const resp = await apiSignIn(email, password);
    if (!resp?.user) {
      throw new Error('Unable to sign in.');
    }
    setUserState(resp.user);
    setUser(resp.user);
    return resp.user;
  };

  const signout = async () => {
    await apiSignOut();
    clearUser();
    setUserState(null);
  };

  const value = useMemo(
    () => ({ user, loading, error, signin, signout }),
    [user, loading, error]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
