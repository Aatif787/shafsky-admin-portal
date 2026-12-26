import { apiFetch, executeSingleFlightRefresh } from "./client";
import { buildApiUrl, isNgrokBackend } from "./config";
import {
  getAccessToken,
  setAccessToken,
  getCachedUser,
  setCachedUser,
  clearAccessToken,
  isAccessTokenExpiringSoon,
} from "../auth/tokenStore";
import type { ApiResponse, AuthResponseData, AuthUser, MyAccess } from "../types/auth";

export interface LoginResult {
  success: boolean;
  user?: AuthUser;
  error?: string;
}

function normalizeUser(raw: any): AuthUser {
  const user = raw?.user || raw || {};
  return {
    id: user.id || user.user_id || "",
    email: user.email || "",
    role: (user.role || "").toUpperCase(),
    fullName:
      user.fullName ||
      user.full_name ||
      (user.email ? user.email.split("@")[0].toUpperCase() : "OPERATOR"),
    isVerified: user.isVerified ?? user.is_verified ?? true,
  };
}

export function applyAccess(user: AuthUser, mine: MyAccess): AuthUser {
  return { ...user, fullName: mine.name || user.fullName, job: mine.job, access: mine.access };
}

/** Adds what this person may open. If the server cannot say, keep what was known before. */
async function withAccess(user: AuthUser, before?: AuthUser | null): Promise<AuthUser> {
  const { data } = await apiFetch<MyAccess>("/api/admin/me");
  if (data) return applyAccess(user, data);
  return before && before.id === user.id ? { ...user, job: before.job, access: before.access } : user;
}

export async function sendHeartbeat(page: string, idleSeconds: number): Promise<MyAccess | null> {
  const { data } = await apiFetch<MyAccess>("/api/admin/me/heartbeat", {
    method: "POST",
    body: JSON.stringify({ page: page.slice(0, 120), idle_seconds: Math.min(idleSeconds, 86400) }),
  });
  return data;
}

/**
 * Authenticates against POST /api/auth/login.
 * Saves the access token & user snapshot in tokenStore; refresh token is stored
 * in a first-party HttpOnly cookie managed by the backend.
 */
export async function loginApi(email: string, password: string): Promise<LoginResult> {
  try {
    const url = buildApiUrl("/api/auth/login");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (isNgrokBackend()) {
      headers["ngrok-skip-browser-warning"] = "true";
    }
    const res = await fetch(url, {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    });

    if (!res.ok) {
      let errorMsg = "Invalid email or password.";
      try {
        const errJson = await res.json();
        errorMsg = errJson.detail || errJson.error || errorMsg;
      } catch {
        // Use standard error message on parse error
      }
      return { success: false, error: errorMsg };
    }

    const json = (await res.json()) as ApiResponse<AuthResponseData>;
    const token = json.data?.accessToken;
    const rawUser = json.data?.user;

    if (!json.success || !token || !rawUser) {
      return {
        success: false,
        error: json.error || "Authentication failed. Invalid response from server.",
      };
    }

    setAccessToken(token);
    const user = await withAccess(normalizeUser(rawUser));
    setCachedUser(user);

    return {
      success: true,
      user,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Server connectivity error. Please check if the backend is running.",
    };
  }
}

/**
 * Restores session on page load/refresh:
 * 1. If a non-expired access token is already stored, validates it via GET /api/auth/me
 *    (which automatically triggers single-flight refresh if rejected with 401).
 * 2. Otherwise refreshes via POST /api/auth/refresh (first-party HttpOnly cookie)
 *    and then fetches GET /api/auth/me.
 * 3. On transient network/5xx errors (e.g. backend cold start), preserves cached
 *    session instead of kicking the admin out to the login page.
 */
export async function restoreSessionApi(): Promise<AuthUser | null> {
  const existingToken = getAccessToken();
  const cachedUser = getCachedUser();

  if (!existingToken || isAccessTokenExpiringSoon(existingToken, 30)) {
    const refreshed = await executeSingleFlightRefresh({ silent: true });
    if (!refreshed) {
      // If we had a valid cached user and token wasn't cleared (transient network/5xx),
      // keep the user signed in rather than forcing re-login on a momentary blip.
      if (getAccessToken() && cachedUser) {
        return cachedUser;
      }
      return null;
    }
  }

  // Validate token and load fresh user profile
  const { data, error, status } = await apiFetch<any>("/api/auth/me");
  if (data && !error) {
    const user = await withAccess(normalizeUser(data), cachedUser);
    setCachedUser(user);
    return user;
  }

  // Transient network or 5xx error: keep cached user if still holding a token
  if ((status === 0 || status >= 500) && getAccessToken() && cachedUser) {
    return cachedUser;
  }

  if (status === 401 || status === 403) {
    clearAccessToken();
  }
  return null;
}

/**
 * Logs out via POST /api/auth/logout and clears all stored tokens & cached user.
 */
export async function logoutApi(): Promise<void> {
  try {
    await apiFetch("/api/auth/logout", {
      method: "POST",
    });
  } catch {
    // Ignore network error on logout
  } finally {
    clearAccessToken();
  }
}

/**
 * Fetches user profile from GET /api/auth/me.
 */
export async function getMeApi(): Promise<AuthUser | null> {
  const { data, error } = await apiFetch<any>("/api/auth/me");
  if (error || !data) {
    return null;
  }

  const user = normalizeUser(data);
  setCachedUser(user);
  return user;
}

export type PasswordResult = { ok: true } | { ok: false; error: string };

async function postChangePassword(currentPassword: string, newPassword: string) {
  if (isAccessTokenExpiringSoon(getAccessToken(), 30)) await executeSingleFlightRefresh();
  return apiFetch("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    // The server answers 401 for a wrong password. That is not an expired session,
    // so it must not start a token refresh and a second attempt.
    _isRetry: true,
  });
}

function passwordError(status: number, error: string | null): string {
  if (status === 401) {
    return error && /password/i.test(error)
      ? "Old password is wrong."
      : "Your session has expired. Sign in again.";
  }
  if (status === 429) return "Too many tries. Wait one minute and try again.";
  if (status === 0) return "The server could not be reached. Check the internet and try again.";
  return error || "Something went wrong. The password was not changed.";
}

/**
 * Checks the old password without changing anything. The server first checks the old
 * password (401 if wrong) and then refuses a new password equal to it (400), so sending
 * the old one twice answers the question.
 */
export async function checkOldPassword(password: string): Promise<PasswordResult> {
  const res = await postChangePassword(password, password);
  if (res.status === 400) return { ok: true };
  return { ok: false, error: passwordError(res.status, res.error) };
}

/** Changes the password. The server signs this account out everywhere. */
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<PasswordResult> {
  const res = await postChangePassword(currentPassword, newPassword);
  if (res.error) return { ok: false, error: passwordError(res.status, res.error) };
  clearAccessToken();
  return { ok: true };
}
