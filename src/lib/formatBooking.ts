import type { BookingRecord } from "../types/dashboard";
import { isQuoteEnquiry } from "./bookingEnquiry";

const AIRPORT_CITIES: Record<string, string> = {
  DEL: "Delhi",
  BOM: "Mumbai",
  BLR: "Bengaluru",
  HYD: "Hyderabad",
  MAA: "Chennai",
  CCU: "Kolkata",
  GOI: "Goa",
  GOX: "Goa (Mopa)",
  COK: "Kochi",
  AMD: "Ahmedabad",
  PNQ: "Pune",
  JAI: "Jaipur",
  LKO: "Lucknow",
  ATQ: "Amritsar",
  IXC: "Chandigarh",
  PAT: "Patna",
  TRV: "Thiruvananthapuram",
  CCJ: "Kozhikode",
  BBI: "Bhubaneswar",
  GAU: "Guwahati",
  SXR: "Srinagar",
  VNS: "Varanasi",
  IDR: "Indore",
  NAG: "Nagpur",
  UDR: "Udaipur",
  DXB: "Dubai",
  AUH: "Abu Dhabi",
  DOH: "Doha",
  SIN: "Singapore",
  LHR: "London",
  JFK: "New York",
  CDG: "Paris",
  FRA: "Frankfurt",
  BKK: "Bangkok",
  KUL: "Kuala Lumpur",
  MLE: "Malé",
  RUH: "Riyadh",
  JED: "Jeddah",
};

const SERVICE_LABEL_MAP: Record<string, string> = {
  multi_service: "Multiple Services",
  airport_assistance: "Airport Assistance",
  meet_and_greet: "Meet & Greet",
  meet_greet: "Meet & Greet",
  porter_service: "Porter Service",
  lounge_access: "VIP Lounge Access",
  ground_transport: "Chauffeur & Ground Transfer",
  private_charter: "Private Charter",
  air_ambulance: "Air Ambulance",
  medical_assistance: "Medical Assistance",
  infant_care: "Infant Care Assistance",
  elderly_care: "Elderly Care Assistance",
  pet_travel: "Pet Travel Assistance",
  cargo_logistics: "Cargo & Logistics",
  visa_passport: "Visa & Passport Support",
  hotel_booking: "Hotel & Travel Support",
  ticketing: "Flight Ticketing",
};

/**
 * Safely converts any unknown backend metadata value into a plain display string.
 * Guarantees React will never receive a raw object as a child.
 */
export function safeText(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) {
    return val.map((item) => safeText(item)).filter(Boolean).join(", ");
  }
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    for (const key of ["name", "label", "title", "value", "code", "text"]) {
      if (typeof obj[key] === "string" && (obj[key] as string).trim()) {
        return (obj[key] as string).trim();
      }
    }
    return "";
  }
  return "";
}

/**
 * Safely formats passenger counts from metadataJson (supports number, string,
 * array of passenger records, or `{ adults, children, infants }` object).
 */
export function formatPassengerCount(booking: BookingRecord): string | null {
  const meta = booking.metadataJson || {};
  const raw = meta.passenger_count ?? meta.passengers ?? meta.pax ?? null;
  if (raw === null || raw === undefined || raw === "") return null;

  if (typeof raw === "number") {
    return raw > 0 ? String(raw) : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed ? trimmed : null;
  }
  if (Array.isArray(raw)) {
    return raw.length > 0 ? `${raw.length} passenger${raw.length === 1 ? "" : "s"}` : null;
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const adults = Number(obj.adults ?? obj.adult ?? 0);
    const children = Number(obj.children ?? obj.child ?? 0);
    const infants = Number(obj.infants ?? obj.infant ?? 0);
    const parts: string[] = [];
    if (adults > 0) parts.push(`${adults} Adult${adults === 1 ? "" : "s"}`);
    if (children > 0) parts.push(`${children} Child${children === 1 ? "" : "ren"}`);
    if (infants > 0) parts.push(`${infants} Infant${infants === 1 ? "" : "s"}`);
    if (parts.length > 0) return parts.join(", ");
    const total = Number(obj.total ?? obj.count ?? 0);
    return total > 0 ? String(total) : null;
  }
  return null;
}

/**
 * Turns internal service codes (e.g. `multi_service`) into clear human-readable labels.
 */
export interface BookedService {
  service: string;
  airport: string;
  package: string;
  flight: string;
  /** The moment at that airport. Empty when it is not known. */
  at: string;
  when: string;
  terminal: string;
}

const clockAt = (at: string, parts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", ...parts }).format(new Date(at));

/** The services of a booking that has more than one, in the order of the trip. */
export function bookedServices(booking: BookingRecord): BookedService[] {
  const meta = booking.metadataJson || {};
  const rows = [meta.available_services, meta.services].find((r) => Array.isArray(r) && r.length > 1) as Record<string, unknown>[] | undefined;
  const title = (v: unknown) =>
    (safeText(v) || "").toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const order = ["Departure", "Transit", "Arrival"];
  const main = title(meta.journey_type || meta.direction);
  const hubTime = Array.isArray(meta.legs) ? safeText(meta.legs[0]?.time) : "";
  // Each service has its own time. One is never shown with the time of another.
  const moment = (r: Record<string, unknown>) => {
    const service = title(r.service_type);
    const text =
      service === "Departure"
        ? safeText(r.departure_time) || safeText(booking.departureTime)
        : safeText(r.arrival_time) || (service === "Transit" ? hubTime : safeText(booking.arrivalTime));
    const at = text && !/(Z|[+-]\d{2}:?\d{2})$/.test(text) ? `${text}+05:30` : text;
    return at && !Number.isNaN(new Date(at).getTime()) ? at : "";
  };
  return (rows || [])
    .filter((r) => r && typeof r === "object")
    .map((r) => ({
      service: title(r.service_type),
      airport: safeText(r.airport_code) || "",
      package: title(r.package),
      flight: safeText(r.flight_number) || "",
      at: moment(r),
      when: moment(r)
        ? `${clockAt(moment(r), { day: "2-digit", month: "short", year: "numeric" })}, ${clockAt(moment(r), { hour: "2-digit", minute: "2-digit", hour12: false })} IST`
        : [safeText(r.travel_date), safeText(r.scheduled_time)].filter(Boolean).join(", ") || "Time not known",
      terminal: safeText(r.terminal) || (title(r.service_type) === main ? safeText(meta.terminal) : ""),
    }))
    .sort((a, b) => order.indexOf(a.service) - order.indexOf(b.service));
}

export function formatServiceLabel(booking: BookingRecord): string {
  const several = bookedServices(booking);
  if (several.length > 1) {
    return several.map((s) => `${s.service} ${s.package}${s.airport ? ` at ${s.airport}` : ""}`).join(", ");
  }
  const raw =
    safeText(booking.metadataJson?.package) ||
    safeText(booking.serviceCategory) ||
    safeText(booking.serviceType) ||
    "";

  const trimmed = raw.trim();
  if (!trimmed) return "Airport Concierge";

  const normalizedKey = trimmed.toLowerCase().replace(/[\s-]+/g, "_");
  if (SERVICE_LABEL_MAP[normalizedKey]) {
    if (normalizedKey === "multi_service") {
      const services = booking.metadataJson?.services || booking.metadataJson?.selected_services;
      if (Array.isArray(services) && services.length > 0) {
        return `Multiple Services (${services.length})`;
      }
    }
    return SERVICE_LABEL_MAP[normalizedKey];
  }

  // If it looks like snake_case, convert to Title Case
  if (trimmed.includes("_") && trimmed === trimmed.toLowerCase()) {
    return trimmed
      .split("_")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  // Packages are stored in lower case ("silver").
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Returns a concise readable ref like `#37CE6585` from `SHF-20261118-37CE6585`.
 */
export function formatShortRef(bookingRef?: string | null): string {
  if (!bookingRef) return "—";
  const parts = bookingRef.split("-");
  if (parts.length >= 3) {
    return `#${parts[parts.length - 1]}`;
  }
  return bookingRef;
}

/**
 * Formats airport code with city name when recognized (e.g., `DEL` -> `Delhi (DEL)`).
 */
export function formatAirportCode(code?: string | null): string {
  const clean = (code || "").trim();
  if (!clean) return "";
  const upper = clean.toUpperCase();
  if (upper.length === 3 && AIRPORT_CITIES[upper]) {
    return `${AIRPORT_CITIES[upper]} (${upper})`;
  }
  return clean;
}

/**
 * Formats route cleanly, avoiding harsh `— → —` dashes when missing.
 */
export function formatRouteDisplay(origin?: string | null, dest?: string | null): {
  text: string;
  compact: string;
  isEmpty: boolean;
} {
  const o = (origin || "").trim();
  const d = (dest || "").trim();
  if (!o && !d) {
    return { text: "Route not specified", compact: "No route", isEmpty: true };
  }
  if (o && d) {
    return {
      text: `${formatAirportCode(o)} → ${formatAirportCode(d)}`,
      compact: `${o} → ${d}`,
      isEmpty: false,
    };
  }
  const single = formatAirportCode(o || d);
  return { text: single, compact: o || d, isEmpty: false };
}

/**
 * Plain-English payment label and semantic tone.
 */
export function formatPaymentBadge(booking: BookingRecord): {
  label: string;
  tone: "emerald" | "amber" | "rose" | "slate";
} {
  if (isQuoteEnquiry(booking)) {
    return { label: "Quote Enquiry", tone: "amber" };
  }
  const raw = String(booking.metadataJson?.payment_status || "").toUpperCase().trim();
  if (["PAID", "CAPTURED", "SUCCESS", "COMPLETED"].includes(raw)) {
    return { label: "Paid", tone: "emerald" };
  }
  if (["FAILED", "DECLINED"].includes(raw)) {
    return { label: "Failed", tone: "rose" };
  }
  if (["REFUNDED", "PARTIALLY_REFUNDED"].includes(raw)) {
    return { label: "Refunded", tone: "slate" };
  }
  if (["PENDING", "UNPAID", "CREATED", "INITIATED"].includes(raw)) {
    return { label: "Unpaid", tone: "amber" };
  }
  return { label: "Not billed", tone: "slate" };
}

/**
 * Builds a clean WhatsApp click-to-chat URL for the passenger.
 */
export function buildWhatsAppUrl(booking: BookingRecord): string | null {
  const rawPhone = (booking.passengerPhone || "").replace(/[^\d+]/g, "");
  if (!rawPhone || rawPhone.replace(/\D/g, "").length < 7) return null;
  let digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  const name = booking.passengerName || "Guest";
  const text = `Hello ${name}, this is Shafsky Aviation Concierge regarding your booking ${booking.bookingRef}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Relative sync text like "Updated just now" or "Updated 3m ago".
 */
export function formatRelativeSync(iso?: string | null): string {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 15) return "Synced just now";
  if (diffSec < 60) return `Synced ${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Synced ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Synced ${diffHr}h ago`;
}

const AIRPORT_MEET_GREET_KEYWORDS = [
  "airport assistance",
  "airport_assistance",
  "meet & greet",
  "meet and greet",
  "meet_and_greet",
  "meet_greet",
  "multi_service",
  "multiple services",
  "round trip",
  "round_trip",
  "lounge",
  "porter",
  "buggy",
  "fast track",
  "fast_track",
  "vip assistance",
  "airport concierge",
  "arrival",
  "departure",
  "transit",
];

const OTHER_SERVICE_KEYWORDS = [
  "charter",
  "ground transport",
  "chauffeur",
  "toyota",
  "mercedes",
  "sedan",
  "suv",
  "cab",
  "taxi",
  "car",
  "hotel",
  "visa",
  "passport",
  "cargo",
  "logistics",
  "ticketing",
  "pet",
  "spa",
  "wellness",
  "medical",
  "ambulance",
  "repatriation",
  "travel support",
];

/**
 * Classifies a booking as Airport Services / Meet & Greet vs Other Services.
 */
export function isAirportMeetGreetBooking(booking: BookingRecord): boolean {
  const haystack = [
    booking.serviceCategory,
    booking.serviceType,
    booking.metadataJson?.package,
    booking.metadataJson?.service_name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!haystack) return true;

  if (AIRPORT_MEET_GREET_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return true;
  }
  if (OTHER_SERVICE_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return false;
  }
  return false;
}

