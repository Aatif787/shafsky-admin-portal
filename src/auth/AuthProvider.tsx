import React, { createContext, useState, useEffect, useCallback } from "react";
import type { AuthContextType, AuthState, AuthUser, MyAccess } from "../types/auth";
import { applyAccess, loginApi, logoutApi, restoreSessionApi } from "../api/auth";
import { can as userCan } from "./access";
import {
  executeSingleFlightRefresh,
  registerSessionExpiredCallback,
} from "../api/client";
import {
  ACCESS_TOKEN_STORAGE_KEY,
  clearAccessToken,
  getAccessToken,
  getCachedUser,
  isAccessTokenExpiringSoon,
  setCachedUser,
} from "./tokenStore";

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PROACTIVE_CHECK_INTERVAL_MS = 2 * 60 * 1000; // Check every 2 minutes
const REFRESH_BEFORE_EXPIRY_SECONDS = 5 * 60; // Refresh when <5 minutes remain

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Hydrate immediately from cached session when a valid token exists so page
  // refresh never flashes the login screen while verifying in the background.
  const [state, setState] = useState<AuthState>(() => {
    const token = getAccessToken();
    const cachedUser = getCachedUser();
    if (token && cachedUser && !isAccessTokenExpiringSoon(token, 0)) {
      return {
        user: cachedUser,
        role: cachedUser.role,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };
    }
    return {
      user: null,
      role: null,
      isAuthenticated: false,
      isLoading: true,
      error: null,
    };
  });

  const handleSessionExpired = useCallback(() => {
    clearAccessToken();
    setState({
      user: null,
      role: null,
      isAuthenticated: false,
      isLoading: false,
      error: "Your session has expired. Please sign in again.",
    });
  }, []);

  // Register the 401 expiration handler on client
  useEffect(() => {
    registerSessionExpiredCallback(handleSessionExpired);
  }, [handleSessionExpired]);

  // Attempt initial session restore / background verification on mount
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      try {
        const user = await restoreSessionApi();
        if (isMounted) {
          if (user) {
            setState({
              user,
              role: user.role,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
          } else {
            setState({
              user: null,
              role: null,
              isAuthenticated: false,
              isLoading: false,
              error: null,
            });
          }
        }
      } catch {
        if (isMounted) {
          const fallbackUser = getAccessToken() ? getCachedUser() : null;
          setState(
            fallbackUser
              ? {
                  user: fallbackUser,
                  role: fallbackUser.role,
                  isAuthenticated: true,
                  isLoading: false,
                  error: null,
                }
              : {
                  user: null,
                  role: null,
                  isAuthenticated: false,
                  isLoading: false,
                  error: null,
                }
          );
        }
      }
    }

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  // Proactive keep-alive refresh while authenticated + wakeup refresh after long idle
  useEffect(() => {
    if (!state.isAuthenticated) return;

    const ensureFreshToken = () => {
      if (isAccessTokenExpiringSoon(getAccessToken(), REFRESH_BEFORE_EXPIRY_SECONDS)) {
        void executeSingleFlightRefresh();
      }
    };

    const intervalId = window.setInterval(ensureFreshToken, PROACTIVE_CHECK_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        ensureFreshToken();
      }
    };

    const handleWindowWake = () => {
      ensureFreshToken();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowWake);
    window.addEventListener("online", handleWindowWake);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowWake);
      window.removeEventListener("online", handleWindowWake);
    };
  }, [state.isAuthenticated]);

  // Synchronize logout across browser tabs
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === ACCESS_TOKEN_STORAGE_KEY && !event.newValue) {
        setState({
          user: null,
          role: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
        });
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const login = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; role?: string }> => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    const result = await loginApi(email, password);

    if (result.success && result.user) {
      const user: AuthUser = {
        ...result.user,
        role: (result.user.role || "").toUpperCase(),
      };
      setState({
        user,
        role: user.role,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return { success: true, role: user.role };
    } else {
      const errorMsg = result.error || "Invalid email or password.";
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: errorMsg,
      }));
      return { success: false, error: errorMsg };
    }
  };

  const logout = async (): Promise<void> => {
    setState((prev) => ({ ...prev, isLoading: true }));
    await logoutApi();
    setState({
      user: null,
      role: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  };

  const refreshSession = async (): Promise<boolean> => {
    try {
      const user = await restoreSessionApi();
      if (user) {
        setState({
          user,
          role: user.role,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return true;
      }
    } catch {
      // Ignore refresh error
    }
    handleSessionExpired();
    return false;
  };

  // Called by the heartbeat, so a change made by the super admin shows without signing in again.
  const setAccess = useCallback((mine: MyAccess) => {
    setState((prev) => {
      if (!prev.user) return prev;
      const user = applyAccess(prev.user, mine);
      if (JSON.stringify(user) === JSON.stringify(prev.user)) return prev;
      setCachedUser(user);
      return { ...prev, user };
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        logout,
        refreshSession,
        can: (permission) => userCan(state.user, permission),
        setAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
