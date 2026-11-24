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
 * Turns internal service codes (e.g. `multi_service`) into clear human-readable labels.
 */
export function formatServiceLabel(booking: BookingRecord): string {
  const raw =
    booking.metadataJson?.package ||
    booking.serviceCategory ||
    booking.serviceType ||
    "";

  const trimmed = String(raw).trim();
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

  return trimmed;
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

