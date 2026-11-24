/**
 * Persistent Access Token & Cached User Store
 *
 * Persists the short-lived access token and lightweight user profile in
 * localStorage (with in-memory mirror) so page refreshes restore the session
 * immediately without forcing a refresh-token rotation on every F5, and open
 * tabs stay synchronized without triggering refresh-token replay collisions.
 *
 * The long-lived Refresh Token remains strictly in an HttpOnly, Secure cookie
 * managed by the FastAPI backend (proxied first-party via vercel.json).
 */

import type { AuthUser } from "../types/auth";

export const ACCESS_TOKEN_STORAGE_KEY = "shafsky_admin_access_token";
export const AUTH_USER_STORAGE_KEY = "shafsky_admin_user";

let inMemoryAccessToken: string | null = null;
let inMemoryUser: AuthUser | null = null;

function readStorage(key: string): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Storage quota or privacy mode — keep in-memory fallback
  }
}

export function getAccessToken(): string | null {
  const stored = readStorage(ACCESS_TOKEN_STORAGE_KEY);
  if (stored) {
    inMemoryAccessToken = stored;
    return stored;
  }
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
  writeStorage(ACCESS_TOKEN_STORAGE_KEY, token);
}

export function getCachedUser(): AuthUser | null {
  const raw = readStorage(AUTH_USER_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as AuthUser;
      inMemoryUser = parsed;
      return parsed;
    } catch {
      // Ignore malformed cache
    }
  }
  return inMemoryUser;
}

export function setCachedUser(user: AuthUser | null): void {
  inMemoryUser = user;
  writeStorage(AUTH_USER_STORAGE_KEY, user ? JSON.stringify(user) : null);
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
  inMemoryUser = null;
  writeStorage(ACCESS_TOKEN_STORAGE_KEY, null);
  writeStorage(AUTH_USER_STORAGE_KEY, null);
}

/**
 * Decodes the JWT `exp` claim (seconds since epoch) without external deps.
 */
export function getTokenExpiryEpochSeconds(token: string | null): number | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Returns true if the token is missing, malformed, or expires within `bufferSeconds`.
 */
export function isAccessTokenExpiringSoon(
  token: string | null = getAccessToken(),
  bufferSeconds = 180
): boolean {
  if (!token) return true;
  const exp = getTokenExpiryEpochSeconds(token);
  if (!exp) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return exp <= nowSec + bufferSeconds;
}
