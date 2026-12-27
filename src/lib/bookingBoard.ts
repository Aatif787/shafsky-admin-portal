/**
 * One place that decides where a booking belongs on the team board.
 *
 * Every booking is in exactly one view, so the counts always add up:
 *   check      something needs a decision (paid but not confirmed, flight not verified…)
 *   confirmed  airport service is on, the team has to deliver it
 *   unpaid     airport booking was started, money has not come in
 *   other      hotel, ticket, transport, charter, cargo, medical, travel support…
 *   completed / cancelled
 *   duplicate  unpaid attempt by a guest who then paid under another booking number
 */

import type { BookingRecord } from "../types/dashboard";
import { isQuoteEnquiry } from "./bookingEnquiry";
import { bookedServices, safeText } from "./formatBooking";

export type BoardView =
  | "check"
  | "confirmed"
  | "unpaid"
  | "other"
  | "completed"
  | "cancelled"
  | "duplicate";

export const BOARD_VIEWS: { id: BoardView; label: string; help: string }[] = [
  { id: "confirmed", label: "Confirmed", help: "Airport services the team has to deliver" },
  { id: "unpaid", label: "Unpaid", help: "Airport bookings where payment has not come in" },
  { id: "check", label: "Needs action", help: "Someone must check or decide something" },
  { id: "other", label: "Other services", help: "Hotel, ticket, transport, charter, cargo and more" },
  { id: "completed", label: "Completed", help: "Service delivered" },
  { id: "cancelled", label: "Cancelled", help: "Cancelled or rejected" },
  { id: "duplicate", label: "Duplicate", help: "Unpaid attempts by guests who paid in another booking" },
];

export function parseBoardView(raw: string | null | undefined): BoardView | null {
  const value = (raw || "").toLowerCase();
  if (BOARD_VIEWS.some((v) => v.id === value)) return value as BoardView;
  // Older links used the raw booking status.
  if (value === "pending") return "unpaid";
  if (value === "rejected") return "cancelled";
  return null;
}

/* ── Service type ─────────────────────────────────────────── */

export const SERVICE_GROUPS = [
  "Airport",
  "Hotel",
  "Ticketing",
  "Transport",
  "Round trip",
  "Charter",
  "Cargo",
  "Medical",
  "Travel support",
] as const;
export type ServiceGroup = (typeof SERVICE_GROUPS)[number];

const AIRPORT_CATEGORIES = new Set([
  "airport assistance",
  "airport services",
  "meet & greet",
  "meet and greet",
  "lounge",
  "airport lounge",
  "lounge access",
  "vip lounge",
  "fast track",
]);

const has = (text: string, ...words: string[]) => words.some((w) => text.includes(w));

export function serviceGroup(booking: BookingRecord): ServiceGroup {
  const category = safeText(booking.serviceCategory).toLowerCase();
  const type = safeText(booking.serviceType).toLowerCase();

  if (AIRPORT_CATEGORIES.has(category)) return "Airport";

  // Hotel and ticket forms are saved as "Travel Support"; the service type tells them apart.
  if (has(type, "hotel") || (has(category, "hotel") && !has(category, "transport"))) return "Hotel";
  if (has(type, "ticket") || has(category, "ticket")) return "Ticketing";
  if (has(type, "round trip", "roundtrip") || has(category, "round trip")) return "Round trip";
  if (has(category, "charter") || has(type, "charter")) return "Charter";
  if (has(category, "cargo", "logistics") || has(type, "cargo")) return "Cargo";
  if (has(category, "medical") || has(type, "medical", "ambulance", "stretcher")) return "Medical";
  if (has(category, "transport") || has(type, "transport", "sedan", "chauffeur")) return "Transport";
  if (category) return "Travel support";
  return "Airport";
}

/* ── Payment ──────────────────────────────────────────────── */

export type PaymentState = "paid" | "unpaid" | "processing" | "failed" | "refunded" | "quote";

export function paymentState(booking: BookingRecord): PaymentState {
  const raw = safeText(booking.metadataJson?.payment_status).toUpperCase();
  if (["PAID", "SUCCESSFUL", "SUCCESS", "CAPTURED", "COMPLETED"].includes(raw)) return "paid";
  if (["REFUNDED", "PARTIALLY_REFUNDED"].includes(raw)) return "refunded";
  if (["AUTHORIZED", "PROCESSING"].includes(raw)) return "processing";
  if (isQuoteEnquiry(booking)) return "quote";
  if (["FAILED", "DECLINED"].includes(raw)) return "failed";
  return "unpaid";
}

export type Tone = "green" | "amber" | "red" | "grey";

/** The payment label always reads the same way, wherever a booking is shown. */
export function paymentLabel(booking: BookingRecord): { label: string; tone: Tone } {
  const status = safeText(booking.status).toUpperCase();
  const closed = status === "CANCELLED" || status === "REJECTED";
  const active = ["CONFIRMED", "ASSIGNED", "IN_PROGRESS", "COMPLETED"].includes(status);
  switch (paymentState(booking)) {
    case "paid":
      return closed
        ? { label: "Paid, check refund", tone: "red" }
        : { label: "Paid", tone: "green" };
    case "refunded":
      return { label: "Refunded", tone: "grey" };
    case "processing":
      return { label: "Payment processing", tone: "amber" };
    case "failed":
      return { label: "Payment failed", tone: "red" };
    case "quote":
      return { label: "Quote", tone: "grey" };
    default:
      if (closed) return { label: "Not paid", tone: "grey" };
      return active
        ? { label: "Payment not recorded", tone: "amber" }
        : { label: "Not paid", tone: "amber" };
  }
}

/* ── Which view ───────────────────────────────────────────── */

const WAITING = new Set(["PENDING", "DRAFT"]);
const ACTIVE = new Set(["CONFIRMED", "ASSIGNED", "IN_PROGRESS"]);

/** Why a booking needs someone's attention, in plain words. Null when it does not. */
export function checkReason(booking: BookingRecord): string | null {
  const status = safeText(booking.status).toUpperCase();
  const pay = paymentState(booking);
  if (serviceGroup(booking) !== "Airport") return null;
  if (status === "PENDING_VERIFICATION") {
    return pay === "paid"
      ? "Paid, but the flight is not verified"
      : "Flight not verified yet";
  }
  if (WAITING.has(status)) {
    if (pay === "paid") return "Paid, but not confirmed";
    if (pay === "processing") return "Payment is processing, check it before confirming";
    if (pay === "quote") return "Enquiry: guest is waiting for a price";
  }
  return null;
}

/** The view from the booking alone. Screens use viewOf() from the board, which also knows duplicates. */
export function boardView(booking: BookingRecord): BoardView {
  const status = safeText(booking.status).toUpperCase();
  if (status === "CANCELLED" || status === "REJECTED") return "cancelled";
  if (status === "COMPLETED") return "completed";
  if (serviceGroup(booking) !== "Airport") return "other";
  if (checkReason(booking)) return "check";
  if (ACTIVE.has(status)) return "confirmed";
  if (WAITING.has(status)) return "unpaid";
  return "check"; // a status this portal does not know must stay visible
}

/* ── Passengers ───────────────────────────────────────────── */

export interface PassengerInfo {
  name: string;
  age?: string;
  phone?: string;
  email?: string;
}

function toPassenger(raw: unknown): PassengerInfo | null {
  if (typeof raw === "string") return raw.trim() ? { name: raw.trim() } : null;
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const name =
    safeText(p.name) || safeText(p.full_name) || safeText(p.fullName) || safeText(p.passenger_name);
  if (!name) return null;
  return {
    name,
    age: safeText(p.age) || undefined,
    phone: safeText(p.phone) || safeText(p.contact_phone) || undefined,
    email: safeText(p.email) || safeText(p.contact_email) || undefined,
  };
}

/** Everyone travelling. Website bookings list all; WhatsApp bookings list the companions. */
export function getPassengers(booking: BookingRecord): PassengerInfo[] {
  const meta = booking.metadataJson || {};
  const lead: PassengerInfo = {
    name: safeText(booking.passengerName) || "Name not given",
    phone: safeText(booking.passengerPhone) || undefined,
    email: safeText(booking.passengerEmail) || undefined,
  };
  if (Array.isArray(meta.passengers)) {
    const list = meta.passengers.map(toPassenger).filter((p): p is PassengerInfo => Boolean(p));
    if (list.length > 0) {
      return list.map((p, i) =>
        i === 0 ? { ...p, phone: p.phone || lead.phone, email: p.email || lead.email } : p
      );
    }
  }
  const companions = Array.isArray(meta.passenger_names)
    ? meta.passenger_names.map(toPassenger).filter((p): p is PassengerInfo => Boolean(p))
    : [];
  return [lead, ...companions];
}

export function passengerCount(booking: BookingRecord): number {
  const meta = booking.metadataJson || {};
  const parts =
    (Number(meta.pax_adults) || 0) + (Number(meta.pax_children) || 0) + (Number(meta.pax_infants) || 0);
  const stated = Number(meta.guest_count) || Number(meta.passenger_count) || parts || 0;
  return Math.max(1, stated, getPassengers(booking).length);
}

/* ── When and where ───────────────────────────────────────── */

const TIMEZONE = "Asia/Kolkata";

/** With several services this is the first of them: that is where the team has to be first. */
export function journeyType(booking: BookingRecord): string {
  const first = bookedServices(booking)[0];
  if (first) return first.service.toUpperCase();
  const meta = booking.metadataJson || {};
  const raw = (safeText(meta.journey_type) || safeText(meta.direction)).toUpperCase();
  return ["ARRIVAL", "DEPARTURE", "TRANSIT"].includes(raw) ? raw : "";
}

/** The moment the team has to be there. Null when the guest gave no date. */
export function serviceMoment(booking: BookingRecord): { at: Date; hasTime: boolean } | null {
  const meta = booking.metadataJson || {};
  const scheduled =
    journeyType(booking) === "ARRIVAL"
      ? booking.arrivalTime || booking.departureTime
      : booking.departureTime || booking.arrivalTime;
  const candidates = [bookedServices(booking)[0]?.at, scheduled, meta.service_date, meta.flight_date, meta.travel_date];
  for (const candidate of candidates) {
    const text = safeText(candidate);
    if (!text) continue;
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text);
    const at = new Date(dateOnly ? `${text}T00:00:00+05:30` : text);
    if (!Number.isNaN(at.getTime())) return { at, hasTime: !dateOnly };
  }
  return null;
}

const dayKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(date);

export type DayGroup = "today" | "tomorrow" | "upcoming" | "past" | "nodate";

export function dayGroup(booking: BookingRecord, now: Date = new Date()): DayGroup {
  const moment = serviceMoment(booking);
  if (!moment) return "nodate";
  const day = dayKey(moment.at);
  const today = dayKey(now);
  if (day === today) return "today";
  if (day < today) return "past";
  return day === dayKey(new Date(now.getTime() + 86_400_000)) ? "tomorrow" : "upcoming";
}

export function formatServiceDay(booking: BookingRecord): string {
  const moment = serviceMoment(booking);
  if (!moment) return "Date not given";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(moment.at);
}

export function formatServiceTime(booking: BookingRecord): string {
  const moment = serviceMoment(booking);
  if (!moment || !moment.hasTime) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(moment.at);
}

/** The airport where the service happens, not the start of the route. */
export function serviceAirport(booking: BookingRecord): string {
  const first = bookedServices(booking)[0];
  if (first?.airport) return first.airport.toUpperCase();
  const meta = booking.metadataJson || {};
  const stated = safeText(meta.service_airport) || safeText(meta.transit_hub);
  if (stated) return stated.toUpperCase();
  const code = journeyType(booking) === "ARRIVAL" ? booking.destCode : booking.originCode;
  return safeText(code || booking.originCode || booking.destCode).toUpperCase();
}

/** Every airport where this booking has a service. */
export function serviceAirports(booking: BookingRecord): string[] {
  const several = bookedServices(booking).map((s) => s.airport.toUpperCase()).filter(Boolean);
  return several.length ? several : [serviceAirport(booking)];
}

/* ── Search, order, text ──────────────────────────────────── */

const digits = (value: unknown) => safeText(value).replace(/\D/g, "");

export function matchesSearch(booking: BookingRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const people = getPassengers(booking);
  const text = [
    booking.bookingRef,
    booking.passengerName,
    booking.passengerEmail,
    booking.flightNum,
    booking.originCode,
    booking.destCode,
    serviceAirport(booking),
    booking.serviceType,
    booking.serviceCategory,
    booking.metadataJson?.razorpay_payment_id,
    ...people.flatMap((p) => [p.name, p.email]),
  ]
    .map((v) => safeText(v).toLowerCase())
    .join(" | ");
  if (text.includes(q) || text.replace(/\s/g, "").includes(q.replace(/\s/g, ""))) return true;
  const number = q.replace(/\D/g, "");
  return (
    number.length >= 4 &&
    !/[a-z]/.test(q) &&
    [booking.passengerPhone, ...people.map((p) => p.phone)].some((p) => digits(p).includes(number))
  );
}

const createdAt = (b: BookingRecord) => new Date(b.createdAt || 0).getTime() || 0;
export const byNewest = (a: BookingRecord, b: BookingRecord) => createdAt(b) - createdAt(a);
export const byServiceTime = (a: BookingRecord, b: BookingRecord) =>
  (serviceMoment(a)?.at.getTime() ?? Infinity) - (serviceMoment(b)?.at.getTime() ?? Infinity) ||
  byNewest(a, b);

const nameKey = (name: string) => name.toLowerCase().replace(/[^\p{L}]/gu, "");

/** Same phone, flight and day. A travel agent can share all three between different guests. */
const tripKey = (b: BookingRecord) => {
  const phone = digits(b.passengerPhone).slice(-10);
  const flight = safeText(b.flightNum).replace(/\s/g, "").toUpperCase();
  const moment = serviceMoment(b);
  return phone && flight && flight !== "N/A" && moment
    ? `${phone}|${flight}|${dayKey(moment.at)}|${serviceAirport(b)}|${journeyType(b)}`
    : "";
};

/**
 * Unpaid booking ref -> paid booking ref for the same guests on the same trip.
 * Guests often leave a payment and start again; nobody should chase the first attempt.
 * Every named passenger must be in the paid booking, otherwise someone is still unpaid.
 */
export function findPaidTwins(bookings: BookingRecord[]): Map<string, string> {
  const paid = new Map<string, BookingRecord[]>();
  for (const b of bookings) {
    const key = tripKey(b);
    if (key && paymentState(b) === "paid" && ["confirmed", "check", "completed"].includes(boardView(b))) {
      paid.set(key, [...(paid.get(key) || []), b]);
    }
  }
  const twins = new Map<string, string>();
  for (const b of bookings) {
    if (boardView(b) !== "unpaid") continue;
    const names = getPassengers(b).map((p) => nameKey(p.name));
    const match = (paid.get(tripKey(b)) || []).find((other) => {
      const covered = new Set(getPassengers(other).map((p) => nameKey(p.name)));
      return passengerCount(b) <= passengerCount(other) && names.every((n) => covered.has(n));
    });
    if (match) twins.set(b.bookingRef, match.bookingRef);
  }
  return twins;
}

/** Plain text a team member can paste into WhatsApp. */
export function bookingAsText(booking: BookingRecord, serviceLabel: string): string {
  const meta = booking.metadataJson || {};
  const people = getPassengers(booking);
  const time = formatServiceTime(booking);
  const several = bookedServices(booking);
  const route = [booking.originCode, booking.destCode].map(safeText).filter(Boolean).join(" → ");
  const requests = safeText(booking.notes).replace(/\[TEST_BOOKING\]/g, "").trim();
  return [
    `Booking: ${booking.bookingRef}`,
    `Service: ${serviceLabel}`,
    ...(several.length
      ? several.map((s) => `${s.service} at ${s.airport}: ${s.when}`)
      : [`When: ${formatServiceDay(booking)}${time ? `, ${time} IST` : ""}`]),
    !several.length &&
      serviceAirport(booking) &&
      `Airport: ${serviceAirport(booking)}${journeyType(booking) ? ` (${journeyType(booking).toLowerCase()})` : ""}`,
    safeText(meta.terminal) && `Terminal: ${safeText(meta.terminal)}`,
    safeText(booking.flightNum) && `Flight: ${safeText(booking.flightNum)}${route ? `, ${route}` : ""}`,
    `Passengers (${passengerCount(booking)}):`,
    ...people.map((p, i) => `  ${i + 1}. ${p.name}${p.age ? `, age ${p.age}` : ""}`),
    safeText(booking.passengerPhone) && `Phone: ${safeText(booking.passengerPhone)}`,
    `Payment: ${paymentLabel(booking).label}`,
    requests && `Notes: ${requests}`,
  ]
    .filter(Boolean)
    .join("\n");
}
