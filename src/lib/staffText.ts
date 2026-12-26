/** Plain words for presence and activity. */

import type { ActivityChange, ActivityItem, StaffMember } from "../api/staff";
import { BOARD_VIEWS } from "./bookingBoard";
import { formatShortRef } from "./formatBooking";

const TZ = "Asia/Kolkata";

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export const todayKey = () => dayKey(new Date());

export function dayTitle(iso: string): string {
  const d = new Date(iso);
  if (dayKey(d) === todayKey()) return "Today";
  if (dayKey(d) === dayKey(new Date(Date.now() - 86_400_000))) return "Yesterday";
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(d);
}

export const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export function ago(iso: string | null): string {
  if (!iso) return "never";
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const day = dayTitle(iso);
  return `${day === "Today" || day === "Yesterday" ? day.toLowerCase() : day}, ${clock(iso)}`;
}

const PAGES: [RegExp, string][] = [
  [/^\/$/, "Overview"],
  [/^\/bookings\/bin/, "Recycle Bin"],
  [/^\/bookings\/new/, "New booking"],
  [/^\/payment-links/, "Payment Links"],
  [/^\/charter/, "Charter Desk"],
  [/^\/operations/, "Live Operations"],
  [/^\/pricing/, "Services & Pricing"],
  [/^\/contact-settings/, "Website Contacts"],
  [/^\/whatsapp-notifications/, "WhatsApp Routing"],
  [/^\/team/, "Staff"],
  [/^\/activity/, "Activity"],
  [/^\/account/, "Account"],
];

export function pageName(page: string | null): string {
  if (!page) return "";
  const view = page.match(/^\/bookings\?view=(\w+)/)?.[1];
  if (view) return `${BOARD_VIEWS.find((v) => v.id === view)?.label || "Bookings"} bookings`;
  const ref = page.match(/^\/bookings\/(?!bin|new$)([^/]+)/)?.[1];
  if (ref) return `Booking ${formatShortRef(ref)}`;
  return PAGES.find(([pattern]) => pattern.test(page))?.[1] || "Bookings";
}

export function presenceText(person: StaffMember): string {
  if (!person.isActive) return "Switched off";
  if (person.status === "online") return `Online, ${pageName(person.page)}`;
  if (person.status === "away") return `Portal open, not used since ${person.lastInputAt ? clock(person.lastInputAt) : "a while"}`;
  return person.lastSeenAt ? `Last seen ${ago(person.lastSeenAt)}` : "Has not signed in yet";
}

const VERBS: Record<string, string> = {
  LOGIN: "signed in",
  LOGOUT: "signed out",
  LOGIN_FAILED: "wrong password at sign in",
  LOGIN_BLOCKED: "tried to sign in while switched off",
  BOOKING_OPEN: "opened booking",
  BOOKING_CREATE: "made booking",
  BOOKING_LINK: "made a payment link for booking",
  BOOKING_LINK_CANCEL: "cancelled the payment link of booking",
  BOOKING_PAID: "paid for booking",
  LINK_CREATE: "made a payment link for",
  LINK_CANCEL: "cancelled the payment link of",
  LINK_PAID: "paid the payment link",
  LINK_REFUNDED: "got money back for payment link",
  BOOKING_STATUS: "changed booking",
  BOOKING_CANCEL: "cancelled booking",
  BOOKING_TEST_FLAG: "changed the test mark on",
  BOOKING_BIN: "moved to bin: booking",
  BOOKING_RESTORE: "restored booking",
  BOOKING_PURGE: "deleted forever: booking",
  FLIGHT_CHECK: "checked the flight of booking",
  FLIGHT_APPROVE: "approved the flight by hand for booking",
  FLIGHT_REJECT: "rejected the flight of booking",
  FLIGHT_CORRECTION: "asked for a flight correction on booking",
  MESSAGES_RESEND: "sent the messages again for booking",
  PAYMENT_CHECK: "checked the payment of booking",
  OPERATIONS_OPEN: "opened airport work for",
  OPERATIONS_STATUS: "updated airport work for",
  OPERATIONS_ASSIGN: "assigned a duty officer for",
  OPERATIONS_NOTE: "added a note on",
  CHARTER_OPEN: "opened charter request",
  CHARTER_UPDATE: "updated charter request",
  SERVICE_ADD: "added service",
  SERVICE_UPDATE: "changed service",
  SERVICE_BIN: "moved to bin: service",
  SERVICE_RESTORE: "restored service",
  SERVICE_PURGE: "deleted forever: service",
  CONTACTS_UPDATE: "changed the website contacts",
  ROUTING_UPDATE: "changed WhatsApp routing",
  STAFF_ADD: "added staff login",
  STAFF_UPDATE: "changed the access of",
  STAFF_PASSWORD: "set a new password for",
  STAFF_ON: "switched on",
  STAFF_OFF: "switched off",
  OWN_PASSWORD: "changed their own password",
  OTHER: "used",
};

export const ACTIVITY_GROUPS: { id: string; label: string; actions: string[] }[] = [
  { id: "changes", label: "Changes only", actions: Object.keys(VERBS).filter((a) => !/^(LOGIN|LOGOUT|.*_OPEN$)/.test(a)) },
  { id: "bookings", label: "Bookings", actions: Object.keys(VERBS).filter((a) => /^(BOOKING|FLIGHT|MESSAGES|OPERATIONS|CHARTER)/.test(a)) },
  { id: "money", label: "Prices and payments", actions: ["PAYMENT_CHECK", "BOOKING_PAID", "BOOKING_LINK", "BOOKING_LINK_CANCEL", "LINK_CREATE", "LINK_CANCEL", "LINK_PAID", "LINK_REFUNDED", ...Object.keys(VERBS).filter((a) => a.startsWith("SERVICE"))] },
  { id: "deleted", label: "Cancelled or deleted", actions: ["BOOKING_CANCEL", "BOOKING_BIN", "BOOKING_PURGE", "SERVICE_BIN", "SERVICE_PURGE"] },
  { id: "signin", label: "Sign in and out", actions: ["LOGIN", "LOGOUT", "LOGIN_FAILED", "LOGIN_BLOCKED"] },
  { id: "staff", label: "Staff and settings", actions: ["STAFF_ADD", "STAFF_UPDATE", "STAFF_PASSWORD", "STAFF_ON", "STAFF_OFF", "OWN_PASSWORD", "CONTACTS_UPDATE", "ROUTING_UPDATE"] },
];

export const verb = (item: ActivityItem) => VERBS[item.action] || item.action.toLowerCase().replace(/_/g, " ");

/** What it was done to. A long internal id is no help, so services show their name only. */
export function objectOf(item: ActivityItem): string {
  if (/^(SERVICE|STAFF|LINK)/.test(item.action)) return item.targetName || item.target || "";
  const ref = item.target?.startsWith("SHF-") ? formatShortRef(item.target) : item.target || "";
  return [ref, item.targetName].filter(Boolean).join(", ");
}

const bookingRef = /^(BOOKING|FLIGHT|MESSAGES|PAYMENT)/;
export const linkOf = (item: ActivityItem) =>
  item.target && bookingRef.test(item.action) && !["BOOKING_BIN", "BOOKING_PURGE"].includes(item.action)
    ? `/bookings/${encodeURIComponent(item.target)}`
    : null;

function show(value: unknown, field: string): string {
  if (value === null || value === undefined || value === "") return "empty";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (/^(Price|Amount|Discount|Refunded)$/.test(field) && typeof value === "number") {
    return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2 })}`;
  }
  const text = String(value);
  return /^[A-Z][A-Z_]+$/.test(text) ? text.charAt(0) + text.slice(1).toLowerCase().replace(/_/g, " ") : text;
}

export const changeText = (c: ActivityChange) => ({
  field: c.field,
  from: show(c.from, c.field),
  to: show(c.to, c.field),
  isNew: c.from === null || c.from === undefined,
});
