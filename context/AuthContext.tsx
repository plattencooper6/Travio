import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginWithEmail, logoutUser, signUpWithEmail, updateStoredUser } from '../lib/auth';
import { getSession } from '../lib/storage';
import { LoginInput, SignUpInput, User } from '../types/user';

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  authNotice: string | null;
  setAuthNotice: (message: string | null) => void;
  login: (input: LoginInput) => Promise<User>;
  signup: (input: SignUpInput) => Promise<User>;
  updateUser: (updater: User | ((current: User) => User)) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    getSession()
      .then((session) => {
        if (mounted) setUser(session);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const loggedInUser = await loginWithEmail(input);
    setUser(loggedInUser);
    setAuthNotice(null);
    return loggedInUser;
  }, []);

  const signup = useCallback(async (input: SignUpInput) => {
    const createdUser = await signUpWithEmail(input);
    setUser(createdUser);
    setAuthNotice(null);
    return createdUser;
  }, []);

  const updateUser = useCallback(
    async (updater: User | ((current: User) => User)) => {
      if (!user) return;
      const nextUser = typeof updater === 'function' ? updater(user) : updater;
      setUser(nextUser);
      await updateStoredUser(nextUser);
    },
    [user]
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setAuthNotice(null);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, authNotice, setAuthNotice, login, signup, updateUser, logout }),
    [authNotice, isLoading, login, logout, signup, updateUser, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return value;
}
