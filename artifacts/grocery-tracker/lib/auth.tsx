import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  getCurrentAuthUser,
  logout as apiLogout,
  regenerateRecoveryCode as apiRegenerateRecoveryCode,
  type AuthSuccess,
  type AuthUser,
  type SignupSuccess,
} from "@workspace/api-client-react";

import { configureApiClient } from "@/lib/apiBase";
import {
  deleteAuthToken,
  getAuthToken,
  setAuthToken,
} from "@/lib/authTokenStorage";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { authPost } from "@/lib/auth-request";

const GUEST_MODE_KEY = "@goalcery_guest_mode";

const AUTH_BOOT_TIMEOUT_MS = 6000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Auth bootstrap timed out."));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function postPublicAuthJson<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  return authPost<T>(path, body);
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** Guest mode is local-only. It never grants account access or data. */
  isGuest: boolean;
  continueAsGuest: () => Promise<void>;
  exitGuest: () => Promise<void>;
  pendingRecoveryCode: string | null;
  /** False when the server could not send the verification email (e.g. Resend not configured). */
  verificationEmailSent: boolean | null;
  verificationEmailError: string | null;
  clearVerificationEmailSent: () => void;
  /** Refetch /auth/user without clearing the session on failure (e.g. after profile PATCH). */
  syncAuthUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    email: string,
    password: string,
    firstName?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  acknowledgeRecoveryCode: () => void;
  requestPasswordReset: (email: string) => Promise<{ resetLink?: string }>;
  resetPassword: (email: string, token: string, newPassword: string) => Promise<void>;
  regenerateRecoveryCode: () => Promise<string>;
  /** Public: confirm with 6-digit code (preferred) or link token. */
  confirmEmailAddress: (
    email: string,
    options: { token?: string; code?: string },
  ) => Promise<void>;
  /** Authenticated resend for pending verification (no-op if already verified). */
  resendVerificationEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  isGuest: false,
  continueAsGuest: async () => {},
  exitGuest: async () => {},
  pendingRecoveryCode: null,
  verificationEmailSent: null,
  verificationEmailError: null,
  clearVerificationEmailSent: () => {},
  syncAuthUser: async () => {},
  login: async () => {},
  signup: async () => {},
  logout: async () => {},
  acknowledgeRecoveryCode: () => {},
  requestPasswordReset: async () => ({}),
  resetPassword: async () => {},
  regenerateRecoveryCode: async () => "",
  confirmEmailAddress: async () => {},
  resendVerificationEmail: async () => {},
});

const readToken = getAuthToken;
const writeToken = setAuthToken;
const clearToken = deleteAuthToken;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(
    null,
  );
  const [verificationEmailSent, setVerificationEmailSent] = useState<
    boolean | null
  >(null);
  const [verificationEmailError, setVerificationEmailError] = useState<
    string | null
  >(null);

  const refresh = useCallback(async () => {
    try {
      const token = await readToken();
      if (!token) {
        setUser(null);
        return;
      }
      const data = await withTimeout(getCurrentAuthUser(), AUTH_BOOT_TIMEOUT_MS);
      if (data?.user) {
        setUser(data.user);
      } else {
        await clearToken();
        setUser(null);
      }
    } catch {
      await clearToken();
      setUser(null);
    }
  }, []);

  const syncAuthUser = useCallback(async (): Promise<void> => {
    try {
      const token = await readToken();
      if (!token) return;
      const data = await getCurrentAuthUser();
      if (data?.user) setUser(data.user);
    } catch {
      /* keep existing user; network or transient errors */
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const guestFlag = await AsyncStorage.getItem(GUEST_MODE_KEY);
        if (active && guestFlag === "true") setIsGuest(true);
      } catch {
        /* guest mode simply stays off */
      }
      await refresh();
      if (active) setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  const continueAsGuest = useCallback(async () => {
    try {
      await AsyncStorage.setItem(GUEST_MODE_KEY, "true");
      await AsyncStorage.setItem("@grocery_onboarded", "true");
    } catch {
      /* still enter guest mode for this session */
    }
    setIsGuest(true);
  }, []);

  const exitGuest = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      /* ignore */
    }
    setIsGuest(false);
  }, []);

  const handleAuthSuccess = useCallback(
    async (token: string, nextUser: AuthUser) => {
      await writeToken(token);
      // A real account replaces guest mode. Guest data stays on this
      // device and is not merged into the account.
      try {
        await AsyncStorage.removeItem(GUEST_MODE_KEY);
      } catch {
        /* ignore */
      }
      setIsGuest(false);
      setUser(nextUser);
    },
    [],
  );

  const login = useCallback<AuthContextValue["login"]>(
    async (email, password) => {
      await clearToken();
      setUser(null);
      const result = await authPost<AuthSuccess>("/api/auth/login", {
        email,
        password,
      });
      await handleAuthSuccess(result.token, result.user);
    },
    [handleAuthSuccess],
  );

  const signup = useCallback<AuthContextValue["signup"]>(
    async (email, password, firstName) => {
      await clearToken();
      setUser(null);
      const payload: Record<string, unknown> = { email, password };
      const trimmedName = firstName?.trim();
      if (trimmedName) payload.firstName = trimmedName;

      const result = await authPost<
        SignupSuccess & {
          verificationEmailSent?: boolean;
          verificationEmailError?: string;
        }
      >("/api/auth/signup", payload);
      setPendingRecoveryCode(result.recoveryCode);
      setVerificationEmailSent(result.verificationEmailSent !== false);
      setVerificationEmailError(result.verificationEmailError ?? null);
      await handleAuthSuccess(result.token, result.user);
    },
    [handleAuthSuccess],
  );

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {}
    await clearToken();
    try {
      await AsyncStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      /* ignore */
    }
    setIsGuest(false);
    setUser(null);
    setPendingRecoveryCode(null);
  }, []);

  const acknowledgeRecoveryCode = useCallback(() => {
    setPendingRecoveryCode(null);
  }, []);

  const requestPasswordReset = useCallback<AuthContextValue["requestPasswordReset"]>(
    async (email) => {
      return postPublicAuthJson<{ success: boolean; resetLink?: string }>(
        "/api/auth/forgot-password",
        { email },
      );
    },
    [],
  );

  const resetPassword = useCallback<AuthContextValue["resetPassword"]>(
    async (email, token, newPassword) => {
      await postPublicAuthJson<{ success: boolean }>("/api/auth/reset-password", {
        email,
        token,
        newPassword,
      });
    },
    [],
  );

  const regenerateRecoveryCode = useCallback(async () => {
    const result = await apiRegenerateRecoveryCode();
    return result.recoveryCode;
  }, []);

  const confirmEmailAddress = useCallback<
    AuthContextValue["confirmEmailAddress"]
  >(async (email, options) => {
    const normalizedEmail = email.trim().toLowerCase();
    const body: Record<string, unknown> = { email: normalizedEmail };
    if (options.code) {
      body.code = options.code.replace(/\D/g, "").slice(0, 6);
    } else if (options.token) {
      body.token = options.token;
    } else {
      throw new Error("Enter the 6-digit code from your email.");
    }
    await authPost<{ success: boolean }>("/api/auth/verify-email/confirm", body);
  }, []);

  const resendVerificationEmail = useCallback<
    AuthContextValue["resendVerificationEmail"]
  >(async () => {
    configureApiClient();
    const result = await authPost<{
      success: boolean;
      emailSent?: boolean;
      error?: string;
    }>("/api/auth/verify-email/send", {});
    const sent = result.emailSent !== false && result.success !== false;
    setVerificationEmailSent(sent);
    setVerificationEmailError(result.error ?? null);
    if (!sent) {
      throw new Error(
        result.error ||
          "The server could not send email. Check Render env vars and Resend domain verification.",
      );
    }
  }, []);

  const clearVerificationEmailSent = useCallback(() => {
    setVerificationEmailSent(null);
    setVerificationEmailError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isGuest: isGuest && !user,
        continueAsGuest,
        exitGuest,
        pendingRecoveryCode,
        verificationEmailSent,
        verificationEmailError,
        clearVerificationEmailSent,
        syncAuthUser,
        login,
        signup,
        logout,
        acknowledgeRecoveryCode,
        requestPasswordReset,
        resetPassword,
        regenerateRecoveryCode,
        confirmEmailAddress,
        resendVerificationEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
