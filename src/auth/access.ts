/**
 * What the signed-in person may open. The server refuses everything else on its own;
 * this only keeps menus and buttons in step with it.
 */

import type { AuthUser, StaffAccess } from "../types/auth";
import { isAdminRole, isStaffOrAdminRole, isSuperAdminRole } from "./roles";

export type Permission =
  | "bookings"
  | "bookings_edit"
  | "bookings_create"
  | "payment_links"
  | "money"
  | "bin"
  | "operations"
  | "charter"
  | "pricing"
  | "contacts"
  /** Staff, activity, WhatsApp routing: the super admin alone. */
  | "super";

export const PERMISSIONS: { id: Exclude<Permission, "super">; label: string; help: string }[] = [
  { id: "bookings", label: "See bookings", help: "Names, phone numbers, flights and status" },
  { id: "bookings_edit", label: "Change bookings", help: "Confirm, cancel, approve flights, resend messages" },
  { id: "bookings_create", label: "Make airport bookings", help: "For a customer, with a payment link. Prices come from the price list" },
  { id: "money", label: "See amounts and payments", help: "Without this every amount and invoice is hidden" },
  { id: "payment_links", label: "Payment links for any amount", help: "Writes the amount by hand, with a reason" },
  { id: "bin", label: "Recycle bin", help: "Delete bookings to the bin and restore them" },
  { id: "operations", label: "Live operations", help: "Assign duty officers and update airport work" },
  { id: "charter", label: "Charter desk", help: "Private jet requests" },
  { id: "pricing", label: "Services and prices", help: "Changes prices on the website" },
  { id: "contacts", label: "Website contacts", help: "Phone numbers shown on the website" },
];

export const SERVICES: { id: string; label: string }[] = [
  { id: "airport", label: "Airport" },
  { id: "hotel", label: "Hotel" },
  { id: "ticketing", label: "Ticketing" },
  { id: "transport", label: "Transport" },
  { id: "charter", label: "Charter" },
  { id: "cargo", label: "Cargo" },
  { id: "medical", label: "Medical" },
  { id: "travel", label: "Travel support" },
];

export function can(user: AuthUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  if (isSuperAdminRole(user.role)) return true;
  if (permission === "super") return false;
  const access = user.access;
  if (access) {
    if (!access.pages.includes(permission)) return false;
    if (!access.services) return true;
    if (permission === "operations" || permission === "bookings_create") return access.services.includes("airport");
    if (permission === "charter") return access.services.includes("charter");
    return true;
  }
  if (permission === "operations") return isStaffOrAdminRole(user.role);
  if (permission === "bin") return user.role.toUpperCase() === "ADMIN";
  return isAdminRole(user.role);
}

const HOMES: [Permission, string][] = [
  ["bookings", "/"],
  ["operations", "/operations"],
  ["charter", "/charter"],
  ["payment_links", "/payment-links"],
  ["pricing", "/pricing"],
  ["contacts", "/contact-settings"],
];

/** The first page this person may open. */
export function homePath(user: AuthUser | null | undefined): string {
  return HOMES.find(([permission]) => can(user, permission))?.[1] || "/access-denied";
}

const NEEDS: [RegExp, Permission][] = [
  [/^\/bookings\/bin/, "bin"],
  [/^\/bookings\/new/, "bookings_create"],
  [/^\/payment-links/, "payment_links"],
  [/^\/(bookings.*)?$/, "bookings"],
  [/^\/operations/, "operations"],
  [/^\/charter/, "charter"],
  [/^\/pricing/, "pricing"],
  [/^\/contact-settings/, "contacts"],
];

/** After sign in: the page that was asked for if this person may open it, else their first page. */
export function startPath(user: AuthUser | null, asked?: string): string {
  const need = asked && (NEEDS.find(([pattern]) => pattern.test(asked))?.[1] || "super");
  return asked && need && can(user, need) ? asked : homePath(user);
}

export function describeAccess(access: StaffAccess | null): string {
  if (!access) return "Everything except staff, activity and WhatsApp routing";
  const pages = PERMISSIONS.filter((p) => access.pages.includes(p.id)).map((p) => p.label);
  const services = access.services
    ? `Only ${SERVICES.filter((s) => access.services!.includes(s.id)).map((s) => s.label).join(", ")}`
    : "";
  return [pages.join(", "), services].filter(Boolean).join(". ");
}
