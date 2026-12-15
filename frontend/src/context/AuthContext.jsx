import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { clearAuthToken, getAuthToken, setAuthToken } from '../api/client';
import { authApi } from '../api/endpoints';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const unauthorizedNotifiedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();

    if (!token) {
      setInitializing(false);
      return undefined;
    }

    authApi
      .me()
      .then((res) => {
        if (active) {
          setUser(res.data || null);
        }
      })
      .catch(() => {
        clearAuthToken();
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setInitializing(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      if (!unauthorizedNotifiedRef.current) {
        unauthorizedNotifiedRef.current = true;
        toast.warning('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
        window.setTimeout(() => {
          unauthorizedNotifiedRef.current = false;
        }, 3000);
      }
    }

    window.addEventListener('factoryflow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('factoryflow:unauthorized', handleUnauthorized);
  }, [toast]);

  const login = useCallback(async (username, password) => {
    const res = await authApi.login({ username, password });
    const data = res.data;
    setAuthToken(data.accessToken);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    toast.info('로그아웃되었습니다.');
  }, [toast]);

  const value = useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'ADMIN',
      login,
      logout,
    }),
    [user, initializing, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
