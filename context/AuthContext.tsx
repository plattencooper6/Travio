import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  confirmEmailWithCode,
  demoConfirmationCodeForEmail,
  loginWithEmail,
  logoutUser,
  resendEmailConfirmation,
  signUpWithEmail,
  updateStoredUser,
} from '../lib/auth';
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
  confirmEmail: (code: string) => Promise<User>;
  resendConfirmation: () => Promise<string>;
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
    setAuthNotice(
      loggedInUser.emailConfirmed === false
        ? `Demo confirmation code: ${demoConfirmationCodeForEmail(loggedInUser.email)}`
        : null
    );
    return loggedInUser;
  }, []);

  const signup = useCallback(async (input: SignUpInput) => {
    const createdUser = await signUpWithEmail(input);
    setUser(createdUser);
    setAuthNotice(`Demo confirmation code: ${demoConfirmationCodeForEmail(createdUser.email)}`);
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

  const confirmEmail = useCallback(
    async (code: string) => {
      if (!user) {
        throw new Error('Please sign in to confirm your email.');
      }

      const confirmedUser = await confirmEmailWithCode(user, code);
      setUser(confirmedUser);
      setAuthNotice('Email confirmed.');
      return confirmedUser;
    },
    [user]
  );

  const resendConfirmation = useCallback(async () => {
    if (!user) {
      throw new Error('Please sign in to resend confirmation.');
    }

    const code = await resendEmailConfirmation(user);
    setAuthNotice(`Demo confirmation code: ${code}`);
    return code;
  }, [user]);

  const logout = useCallback(async () => {
    setUser(null);
    setAuthNotice(null);
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setAuthNotice(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      authNotice,
      setAuthNotice,
      login,
      signup,
      updateUser,
      confirmEmail,
      resendConfirmation,
      logout,
    }),
    [authNotice, confirmEmail, isLoading, login, logout, resendConfirmation, signup, updateUser, user]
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
