/**
 * Centralized API Client with Cross-Tab Single-Flight Token Refresh Mutex.
 *
 * Implements:
 * 1. Automatic Bearer Access Token injection from persistent tokenStore.
 * 2. Automatic credentials: "include" for first-party HttpOnly refresh cookies.
 * 3. Cross-Tab & In-Tab Single-Flight Mutex (Web Locks API + promise dedup):
 *    Concurrent 401 responses or multi-tab refreshes share a single rotation
 *    so Refresh Token Rotation never triggers false replay-attack revocations.
 * 4. Resilient retry on transient network/5xx errors without logging the user out.
 * 5. Clean session termination ONLY on definitive 401/403 refresh rejection.
 */

import { buildApiUrl, isNgrokBackend } from "./config";
import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  isAccessTokenExpiringSoon,
} from "../auth/tokenStore";
import type { ApiResponse, AuthResponseData } from "../types/auth";

type RefreshPromise = Promise<string | null>;
let activeRefreshPromise: RefreshPromise | null = null;
let onSessionExpiredCallback: (() => void) | null = null;

const REFRESH_LOCK_NAME = "shafsky_admin_token_refresh_lock";

export function registerSessionExpiredCallback(callback: () => void) {
  onSessionExpiredCallback = callback;
}

async function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (
    typeof navigator !== "undefined" &&
    navigator.locks &&
    typeof navigator.locks.request === "function"
  ) {
    return navigator.locks.request(REFRESH_LOCK_NAME, async () => fn());
  }
  return fn();
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a single-flight token refresh call against POST /api/auth/refresh.
 * Multiple simultaneous 401 callers (and multiple browser tabs) coordinate so
 * only one refresh rotation executes at a time.
 */
export async function executeSingleFlightRefresh(
  options: { force?: boolean; silent?: boolean } = {}
): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const tokenBeforeLock = getAccessToken();

  activeRefreshPromise = withCrossTabLock(async () => {
    try {
      // If another tab just refreshed the access token while we waited for the lock,
      // reuse it instead of rotating again.
      const latestToken = getAccessToken();
      if (
        !options.force &&
        latestToken &&
        latestToken !== tokenBeforeLock &&
        !isAccessTokenExpiringSoon(latestToken, 60)
      ) {
        return latestToken;
      }

      const refreshUrl = buildApiUrl("/api/auth/refresh");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (isNgrokBackend()) {
        headers["ngrok-skip-browser-warning"] = "true";
      }

      let res: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch(refreshUrl, {
            method: "POST",
            headers,
            credentials: "include",
          });
          // Retry once on transient gateway/server wake-up errors (e.g. Render cold start)
          if (res.status >= 500 && attempt === 0) {
            await sleep(1200);
            continue;
          }
          break;
        } catch {
          if (attempt === 0) {
            await sleep(1200);
            continue;
          }
          // Transient network/offline error: do NOT wipe session or force re-login.
          return null;
        }
      }

      if (!res) {
        return null;
      }

      // Only definitive auth rejections (401/403) terminate the session.
      if (res.status === 401 || res.status === 403) {
        clearAccessToken();
        if (!options.silent && onSessionExpiredCallback) {
          onSessionExpiredCallback();
        }
        return null;
      }

      if (!res.ok) {
        // Non-auth error (e.g. 502/503/429): keep current session intact.
        return null;
      }

      const json = (await res.json()) as ApiResponse<AuthResponseData>;
      const newAccessToken = json.data?.accessToken;

      if (!json.success || !newAccessToken) {
        clearAccessToken();
        if (!options.silent && onSessionExpiredCallback) {
          onSessionExpiredCallback();
        }
        return null;
      }

      setAccessToken(newAccessToken);
      return newAccessToken;
    } catch {
      // Unexpected parse/network failure: do NOT force logout on transient glitches.
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  });

  return activeRefreshPromise;
}

export interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
  _isRetry?: boolean;
}

/**
 * Primary Fetch wrapper with automatic RS256 token attachment,
 * single-flight refresh on 401, and 1-time retry.
 */
export async function apiFetch<T = any>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<{ data: T | null; error: string | null; status: number }> {
  const url = buildApiUrl(path);
  const headers = new Headers(options.headers || {});

  if (isNgrokBackend()) {
    headers.set("ngrok-skip-browser-warning", "true");
  }

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (!options.skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const fetchInit: RequestInit = {
    ...options,
    headers,
    credentials: "include",
  };

  try {
    const response = await fetch(url, fetchInit);

    if (response.status === 401 && !options.skipAuth && !options._isRetry) {
      const newToken = await executeSingleFlightRefresh({ force: true });

      if (newToken) {
        return apiFetch<T>(path, {
          ...options,
          _isRetry: true,
        });
      }

      return {
        data: null,
        error: "Session expired. Please sign in again.",
        status: 401,
      };
    }

    if (!response.ok) {
      let errorMessage = `Request failed with status ${response.status}`;
      try {
        const errJson = await response.json();
        const detail = errJson.detail;
        if (typeof detail === "string" && detail.trim()) {
          errorMessage = detail;
        } else if (Array.isArray(detail)) {
          errorMessage = detail
            .map((e: { msg?: string; loc?: unknown; message?: string } | string) => {
              if (typeof e === "string") return e;
              const loc = Array.isArray(e.loc) ? e.loc.slice(1).join(".") : "";
              const msg = e.msg || e.message || JSON.stringify(e);
              return loc ? `${loc}: ${msg}` : msg;
            })
            .filter(Boolean)
            .join("; ");
        } else if (detail && typeof detail === "object") {
          errorMessage = (detail as { message?: string }).message || JSON.stringify(detail);
        } else {
          errorMessage = errJson.error || errJson.message || errorMessage;
        }
      } catch {
        try {
          const text = await response.text();
          if (text) errorMessage = text;
        } catch {
          /* keep default */
        }
      }

      return {
        data: null,
        error: errorMessage,
        status: response.status,
      };
    }

    const json = await response.json();
    return {
      data: (json.data !== undefined ? json.data : json) as T,
      error: null,
      status: response.status,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || "Network request failed.",
      status: 0,
    };
  }
}
