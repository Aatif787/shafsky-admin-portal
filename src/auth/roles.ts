/**
 * Canonical role sets aligned with backend app.security.dependencies.
 */

export const ADMIN_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "OPERATIONS_MANAGER",
] as const;

export const STAFF_OR_ADMIN_ROLES = [
  ...ADMIN_ROLES,
  "DUTY_OFFICER",
  "DISPATCHER",
  "MEET_AND_ASSIST_STAFF",
  "CONCIERGE_TEAM",
  "CUSTOMER_SUPPORT",
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];
export type StaffOrAdminRole = (typeof STAFF_OR_ADMIN_ROLES)[number];

export function isAdminRole(role?: string | null): boolean {
  return !!role && (ADMIN_ROLES as readonly string[]).includes(role.toUpperCase());
}

export function isSuperAdminRole(role?: string | null): boolean {
  return (role || "").toUpperCase() === "SUPER_ADMIN";
}

export function isStaffOrAdminRole(role?: string | null): boolean {
  return !!role && (STAFF_OR_ADMIN_ROLES as readonly string[]).includes(role.toUpperCase());
}
