import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  loginWithEmail,
  logoutUser,
  refreshCurrentUser,
  signUpWithEmail,
  updateProfileFromUser,
  userFromSession,
  verifyEmailOtp,
} from '../lib/auth';
import { createDemoUser, isDemoUserId } from '../lib/demoAccount';
import { getPremiumIntroState, PremiumIntroState, savePremiumIntroState } from '../lib/storage';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';
import { LoginInput, SignUpInput, SignUpResult, User } from '../types/user';

const PENDING_OTP_KEY = 'travio.pendingEmailOtp';
const DEMO_SESSION_KEY = 'travio.demoSession';
const DEFAULT_PREMIUM_INTRO: PremiumIntroState = {
  introSeen: false,
  discountSeen: false,
  premiumUnlocked: false,
};

type PendingOtp = {
  email: string;
  name: string;
};

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  authNotice: string | null;
  pendingOtp: PendingOtp | null;
  premiumIntro: PremiumIntroState;
  shouldShowPremiumIntro: boolean;
  setAuthNotice: (message: string | null) => void;
  login: (input: LoginInput) => Promise<SignUpResult>;
  loginDemo: () => Promise<User>;
  signup: (input: SignUpInput) => Promise<SignUpResult>;
  verifyOtp: (code: string, email?: string) => Promise<User>;
  resendOtp: () => Promise<void>;
  clearPendingOtp: () => Promise<void>;
  showPremiumDiscount: () => Promise<void>;
  completePremiumIntro: () => Promise<void>;
  unlockPremiumAccess: () => Promise<void>;
  updateUser: (updater: User | ((current: User) => User)) => Promise<void>;
  refreshSession: () => Promise<User | null>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function parsePendingOtp(raw: string | null): PendingOtp | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as PendingOtp;
    return parsed.email && parsed.name ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(supabaseConfigError);
  const [pendingOtp, setPendingOtp] = useState<PendingOtp | null>(null);
  const [premiumIntro, setPremiumIntro] = useState<PremiumIntroState>(DEFAULT_PREMIUM_INTRO);

  const rememberPendingOtp = useCallback(async (nextPendingOtp: PendingOtp | null) => {
    setPendingOtp(nextPendingOtp);

    if (nextPendingOtp) {
      await AsyncStorage.setItem(PENDING_OTP_KEY, JSON.stringify(nextPendingOtp));
    } else {
      await AsyncStorage.removeItem(PENDING_OTP_KEY);
    }
  }, []);

  const enterDemoSession = useCallback(
    async (persist = true) => {
      const demoUser = createDemoUser();
      const demoPremiumIntro = {
        introSeen: true,
        discountSeen: true,
        premiumUnlocked: true,
      };

      setUser(demoUser);
      setSession(null);
      setPremiumIntro(demoPremiumIntro);
      setAuthNotice(null);
      await rememberPendingOtp(null);

      if (persist) {
        await AsyncStorage.setItem(DEMO_SESSION_KEY, 'true');
      }

      return demoUser;
    },
    [rememberPendingOtp]
  );

  const syncSessionUser = useCallback(
    async (nextSession: Session | null) => {
      setSession(nextSession);

      if (!nextSession) {
        setUser(null);
        setPremiumIntro(DEFAULT_PREMIUM_INTRO);
        return null;
      }

      const profileUser = await userFromSession(nextSession);
      const nextPremiumIntro = await getPremiumIntroState(profileUser.id);
      const nextUser = {
        ...profileUser,
        isPremium: profileUser.isPremium || nextPremiumIntro.premiumUnlocked,
      };

      setPremiumIntro(nextPremiumIntro);
      setUser(nextUser);
      await rememberPendingOtp(null);
      return nextUser;
    },
    [rememberPendingOtp]
  );

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      if (!isSupabaseConfigured()) {
        if (mounted) setIsLoading(false);
        return;
      }

      try {
        const storedPendingOtp = parsePendingOtp(await AsyncStorage.getItem(PENDING_OTP_KEY));
        if (mounted) {
          setPendingOtp(storedPendingOtp);
        }

        const hasDemoSession = (await AsyncStorage.getItem(DEMO_SESSION_KEY)) === 'true';
        if (hasDemoSession) {
          if (mounted) {
            await enterDemoSession(false);
          }
          return;
        }

        const {
          data: { session: restoredSession },
        } = await supabase.auth.getSession();

        if (mounted) {
          await syncSessionUser(restoredSession);
        }
      } catch (caught) {
        if (mounted) {
          setUser(null);
          setAuthNotice(caught instanceof Error ? caught.message : 'Could not restore your session.');
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    hydrate();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setTimeout(() => {
        void syncSessionUser(nextSession).catch((caught) => {
          setUser(null);
          setAuthNotice(caught instanceof Error ? caught.message : 'Could not update your session.');
        });
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncSessionUser]);

  const requestOtp = useCallback(
    async (input: LoginInput | SignUpInput, mode: 'login' | 'signup') => {
      setAuthNotice(null);
      const result = mode === 'login' ? await loginWithEmail(input) : await signUpWithEmail(input);
      await rememberPendingOtp(result);
      setUser(null);
      setSession(null);
      setPremiumIntro(DEFAULT_PREMIUM_INTRO);
      setAuthNotice('We sent a Travio sign-in token to your email.');
      return result;
    },
    [rememberPendingOtp]
  );

  const login = useCallback(
    async (input: LoginInput) => requestOtp(input, 'login'),
    [requestOtp]
  );

  const loginDemo = useCallback(async () => enterDemoSession(), [enterDemoSession]);

  const signup = useCallback(
    async (input: SignUpInput) => requestOtp(input, 'signup'),
    [requestOtp]
  );

  const verifyOtp = useCallback(
    async (code: string, email?: string) => {
      const targetEmail = email ?? pendingOtp?.email;
      if (!targetEmail) {
        throw new Error('Request a new code before verifying.');
      }

      const verifiedUser = await verifyEmailOtp({ email: targetEmail, code });
      const {
        data: { session: verifiedSession },
      } = await supabase.auth.getSession();

      const nextUser = verifiedSession ? await syncSessionUser(verifiedSession) : verifiedUser;
      await rememberPendingOtp(null);
      setAuthNotice(null);
      return nextUser ?? verifiedUser;
    },
    [pendingOtp?.email, rememberPendingOtp, syncSessionUser]
  );

  const resendOtp = useCallback(async () => {
    if (!pendingOtp) {
      throw new Error('Enter your name and email to request a new code.');
    }

    const result = await loginWithEmail(pendingOtp);
    await rememberPendingOtp(result);
    setAuthNotice('New Travio token sent.');
  }, [pendingOtp, rememberPendingOtp]);

  const clearPendingOtp = useCallback(async () => {
    await rememberPendingOtp(null);
  }, [rememberPendingOtp]);

  const persistPremiumIntro = useCallback(
    async (nextPremiumIntro: PremiumIntroState, requireRemote = false) => {
      if (!user) return DEFAULT_PREMIUM_INTRO;

      const savedState = await savePremiumIntroState(nextPremiumIntro, user.id, { requireRemote });
      setPremiumIntro(savedState);
      setUser((current) =>
        current
          ? {
              ...current,
              isPremium: current.isPremium || savedState.premiumUnlocked,
            }
          : current
      );
      return savedState;
    },
    [user]
  );

  const showPremiumDiscount = useCallback(async () => {
    await persistPremiumIntro({ ...premiumIntro, discountSeen: true });
  }, [persistPremiumIntro, premiumIntro]);

  const completePremiumIntro = useCallback(async () => {
    await persistPremiumIntro({ ...premiumIntro, introSeen: true, discountSeen: true });
  }, [persistPremiumIntro, premiumIntro]);

  const unlockPremiumAccess = useCallback(async () => {
    await persistPremiumIntro(
      {
        ...premiumIntro,
        introSeen: true,
        discountSeen: true,
        premiumUnlocked: true,
      },
      true
    );
  }, [persistPremiumIntro, premiumIntro]);

  const updateUser = useCallback(
    async (updater: User | ((current: User) => User)) => {
      if (!user) return;

      const requestedUser = typeof updater === 'function' ? updater(user) : updater;
      const nextUser = {
        ...requestedUser,
        email: user.email,
        emailConfirmed: true,
        isPremium: user.isPremium,
      };

      if (requestedUser.isPremium !== user.isPremium) {
        setAuthNotice('Premium access is updated from your Travio account.');
      }

      setUser(nextUser);

      if (nextUser.name !== user.name) {
        await updateProfileFromUser(nextUser);
      }
    },
    [user]
  );

  const refreshSession = useCallback(async () => {
    const refreshedUser = await refreshCurrentUser();
    if (!refreshedUser) {
      setUser(null);
      setPremiumIntro(DEFAULT_PREMIUM_INTRO);
      return null;
    }

    const nextPremiumIntro = await getPremiumIntroState(refreshedUser.id);
    const nextUser = {
      ...refreshedUser,
      isPremium: refreshedUser.isPremium || nextPremiumIntro.premiumUnlocked,
    };
    setPremiumIntro(nextPremiumIntro);
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    setSession(null);
    setPremiumIntro(DEFAULT_PREMIUM_INTRO);
    await rememberPendingOtp(null);
    await AsyncStorage.removeItem(DEMO_SESSION_KEY);
    setAuthNotice(null);
    if (!isDemoUserId(user?.id)) {
      await logoutUser();
    }
  }, [rememberPendingOtp, user?.id]);

  const shouldShowPremiumIntro = Boolean(user && !user.isPremium && !premiumIntro.introSeen);

  const value = useMemo(
    () => ({
      user,
      session,
      isLoading,
      authNotice,
      pendingOtp,
      premiumIntro,
      shouldShowPremiumIntro,
      setAuthNotice,
      login,
      loginDemo,
      signup,
      verifyOtp,
      resendOtp,
      clearPendingOtp,
      showPremiumDiscount,
      completePremiumIntro,
      unlockPremiumAccess,
      updateUser,
      refreshSession,
      logout,
    }),
    [
      authNotice,
      clearPendingOtp,
      isLoading,
      login,
      loginDemo,
      logout,
      pendingOtp,
      premiumIntro,
      refreshSession,
      resendOtp,
      session,
      shouldShowPremiumIntro,
      showPremiumDiscount,
      signup,
      completePremiumIntro,
      unlockPremiumAccess,
      updateUser,
      user,
      verifyOtp,
    ]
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
