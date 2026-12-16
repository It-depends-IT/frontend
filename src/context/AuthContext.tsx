import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  beginPasskeyLogin,
  completePasskeyLogin,
} from '../services/accountSecurityService';
import {
  AuthUser,
  getCurrentUser,
  login,
  LoginResponse,
  loginTwoFactor,
  logout,
  registerAndLogin,
  RegisterPayload,
} from '../services/authService';
import { clearCourseClientState } from '../services/coursesService';
import { clearStoredToken, getStoredToken, setStoredToken } from '../services/tokenStorage';
import { getPasskeyAssertion } from '../utils/webauthn';

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  pendingChallengeToken: string | null;
  signIn: (
    email: string,
    password: string,
    turnstileToken?: string,
  ) => Promise<{ twoFactorRequired: boolean }>;
  verifyTwoFactor: (code: string, turnstileToken?: string) => Promise<void>;
  cancelTwoFactor: () => void;
  registerAccount: (
    payload: RegisterPayload,
    getTurnstileToken?: () => Promise<string>,
  ) => Promise<{ twoFactorRequired: boolean }>;
  signInWithPasskey?: () => Promise<void>;
  refreshUser?: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingChallengeToken, setPendingChallengeToken] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const stored = await getStoredToken();
        if (!stored) {
          return;
        }
        const currentUser = await getCurrentUser(stored);
        if (!cancelled) {
          setToken(stored);
          setUser(currentUser);
        }
      } catch {
        await clearStoredToken();
        clearCourseClientState();
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyLoginResponse = useCallback(async (response: LoginResponse) => {
    if (response.two_factor_required && response.challenge_token) {
      setPendingChallengeToken(response.challenge_token);
      return { twoFactorRequired: true };
    }

    if (!response.token || !response.user) {
      throw new Error('Ongeldige inlogrespons van de server.');
    }

    await setStoredToken(response.token);
    setPendingChallengeToken(null);
    setToken(response.token);
    setUser(response.user);
    return { twoFactorRequired: false };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, turnstileToken?: string) => {
      const response = await login({ email, password }, turnstileToken);
      return applyLoginResponse(response);
    },
    [applyLoginResponse],
  );

  const verifyTwoFactor = useCallback(
    async (code: string, turnstileToken?: string) => {
      if (!pendingChallengeToken) {
        throw new Error('Geen actieve verificatiesessie.');
      }
      const response = await loginTwoFactor(
        {
          challenge_token: pendingChallengeToken,
          code,
        },
        turnstileToken,
      );
      await applyLoginResponse(response);
    },
    [pendingChallengeToken, applyLoginResponse],
  );

  const cancelTwoFactor = useCallback(() => {
    setPendingChallengeToken(null);
  }, []);

  const registerAccount = useCallback(
    async (payload: RegisterPayload, getTurnstileToken?: () => Promise<string>) => {
      const response = await registerAndLogin(payload, getTurnstileToken);
      return applyLoginResponse(response);
    },
    [applyLoginResponse],
  );

  const signInWithPasskey = useCallback(async () => {
    const begin = await beginPasskeyLogin();
    const credential = await getPasskeyAssertion(begin.options);
    const response = await completePasskeyLogin(begin.challenge_token, credential);
    await applyLoginResponse(response);
  }, [applyLoginResponse]);

  const refreshUser = useCallback(async () => {
    if (!token) {
      return;
    }
    const updatedUser = await getCurrentUser(token);
    setUser(updatedUser);
  }, [token]);

  const signOut = useCallback(async () => {
    try {
      if (token) {
        await logout(token);
      }
    } catch {
      await clearStoredToken();
      clearCourseClientState();
      setToken(null);
      setUser(null);
      setPendingChallengeToken(null);
      return;
    }
    await clearStoredToken();
    clearCourseClientState();
    setToken(null);
    setUser(null);
    setPendingChallengeToken(null);
  }, [token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      pendingChallengeToken,
      signIn,
      verifyTwoFactor,
      cancelTwoFactor,
      registerAccount,
      signInWithPasskey,
      refreshUser,
      signOut,
    }),
    [
      user,
      token,
      isLoading,
      pendingChallengeToken,
      signIn,
      verifyTwoFactor,
      cancelTwoFactor,
      registerAccount,
      signInWithPasskey,
      refreshUser,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
