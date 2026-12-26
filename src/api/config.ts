/**
 * API Configuration Module
 * Resolves the backend base URL dynamically from environment variables.
 */

// Backends that vercel.json serves under this site's own /api path. The Render
// address stays listed because an old Vercel setting may still name it; that
// service is switched off, so it must also go to the live server.
const SAME_ORIGIN_BACKENDS = [
  "https://api.shafskyaviation.com",
  "https://shafsky-backend-1.onrender.com",
];

function readEnvUrl(...keys: string[]): string | null {
  for (const key of keys) {
    const value = import.meta.env[key];
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim().replace(/\/+$/, "");
    }
  }
  return null;
}

function isLocalDevUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

export function getApiBaseUrl(): string {
  // Collect both supported Vite env names (order preserved for local preference).
  const candidates = [
    readEnvUrl("VITE_API_BASE_URL"),
    readEnvUrl("VITE_BACKEND_API_URL"),
  ].filter((u): u is string => Boolean(u));

  if (import.meta.env.PROD) {
    // Use same-origin `/api/*` (proxied by vercel.json to the live server) so the
    // HttpOnly refresh cookie is first-party and the browser never blocks it.
    const remote = candidates.find((u) => !isLocalDevUrl(u));
    if (!remote || SAME_ORIGIN_BACKENDS.includes(remote.toLowerCase())) {
      return "";
    }
    return remote;
  }

  // In local dev, prefer same-origin Vite proxy unless a custom remote URL is set.
  if (candidates[0] && !isLocalDevUrl(candidates[0])) {
    return candidates[0];
  }
  return "";
}

export function isNgrokBackend(): boolean {
  const base = getApiBaseUrl().toLowerCase();
  return base.includes("ngrok");
}

export function buildApiUrl(path: string): string {
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}
