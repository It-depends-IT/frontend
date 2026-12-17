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
import { getPasskeyAssertion } from '../utils/webauthn';

type AuthContextValue = {
  user: AuthUser | null;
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
  signInWithPasskey?: (getTurnstileToken?: () => Promise<string>) => Promise<void>;
  refreshUser?: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingChallengeToken, setPendingChallengeToken] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const currentUser = await getCurrentUser();
        if (!cancelled) {
          setUser(currentUser);
        }
      } catch {
        clearCourseClientState();
        if (!cancelled) {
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

  const applyLoginResponse = useCallback((response: LoginResponse) => {
    if (response.two_factor_required && response.challenge_token) {
      setPendingChallengeToken(response.challenge_token);
      return { twoFactorRequired: true };
    }

    if (!response.user) {
      throw new Error('Ongeldige inlogrespons van de server.');
    }

    setPendingChallengeToken(null);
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
      applyLoginResponse(response);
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

  const signInWithPasskey = useCallback(
    async (getTurnstileToken?: () => Promise<string>) => {
      const beginTurnstileToken = getTurnstileToken ? await getTurnstileToken() : undefined;
      const begin = await beginPasskeyLogin(beginTurnstileToken);
      const credential = await getPasskeyAssertion(begin.options);
      const completeTurnstileToken = getTurnstileToken ? await getTurnstileToken() : undefined;
      const response = await completePasskeyLogin(
        begin.challenge_token,
        credential,
        completeTurnstileToken,
      );
      applyLoginResponse(response);
    },
    [applyLoginResponse],
  );

  const refreshUser = useCallback(async () => {
    if (!user) {
      return;
    }
    const updatedUser = await getCurrentUser();
    setUser(updatedUser);
  }, [user]);

  const signOut = useCallback(async () => {
    try {
      if (user) {
        await logout();
      }
    } catch {
      return;
    } finally {
      clearCourseClientState();
      setUser(null);
      setPendingChallengeToken(null);
    }
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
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
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
