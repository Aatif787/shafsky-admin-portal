import { apiFetch } from "./client";
import type { StaffAccess } from "../types/auth";

export interface StaffMember {
  id: string;
  email: string;
  name: string | null;
  job: string | null;
  role: string;
  isActive: boolean;
  /** False for super admins, who look after their own account. */
  canManage: boolean;
  access: StaffAccess | null;
  status: "online" | "away" | "offline";
  lastSeenAt: string | null;
  lastInputAt: string | null;
  lastLoginAt: string | null;
  page: string | null;
}

export interface ActivityChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface ActivityItem {
  id: string;
  at: string;
  userId: string | null;
  name: string | null;
  email: string;
  action: string;
  target: string | null;
  targetName: string | null;
  changes: ActivityChange[];
  note: string | null;
  ipAddress: string | null;
  device: string | null;
}

export interface StaffDetails {
  name: string;
  job: string;
  access: StaffAccess | null;
}

const send = <T>(path: string, method: string, body: unknown) =>
  apiFetch<T>(path, { method, body: JSON.stringify(body) }).then((res) =>
    res.status === 429 ? { ...res, error: "Too many tries. Wait one minute and try again." } : res
  );

const one = (id: string) => `/api/admin/staff-accounts/${encodeURIComponent(id)}`;

export const getStaff = () => apiFetch<StaffMember[]>("/api/admin/staff-accounts");

export const createStaff = (
  details: StaffDetails & { email: string; newPassword: string; yourPassword: string }
) =>
  send<StaffMember>("/api/admin/staff-accounts", "POST", {
    email: details.email,
    name: details.name,
    job: details.job,
    access: details.access,
    new_password: details.newPassword,
    your_password: details.yourPassword,
  });

export const updateStaff = (id: string, details: StaffDetails) =>
  send<StaffMember>(one(id), "PATCH", details);

export const setStaffActive = (id: string, active: boolean) =>
  send<StaffMember>(`${one(id)}/active`, "POST", { active });

export const setStaffPassword = (id: string, yourPassword: string, newPassword: string) =>
  send<{ id: string }>(`${one(id)}/password`, "POST", {
    your_password: yourPassword,
    new_password: newPassword,
  });

export function getActivity(filter: {
  userId?: string;
  day?: string;
  actions?: string[];
  target?: string;
  page?: number;
}) {
  const query = new URLSearchParams();
  if (filter.userId) query.set("user_id", filter.userId);
  if (filter.day) query.set("day", filter.day);
  if (filter.actions?.length) query.set("action", filter.actions.join(","));
  if (filter.target) query.set("target", filter.target);
  query.set("page", String(filter.page || 1));
  return apiFetch<{ total: number; items: ActivityItem[] }>(`/api/admin/staff-activity?${query}`);
}
