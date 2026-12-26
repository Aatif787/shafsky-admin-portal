/**
 * Booking enquiry helpers — quote-only rows from /api/bookings/enquiries.
 */

import type { BookingRecord } from "../types/dashboard";

export function isQuoteEnquiry(booking: BookingRecord | null | undefined): boolean {
  if (!booking) return false;
  const meta = booking.metadataJson || {};
  if (meta.enquiry === true || meta.quote_only === true) return true;
  const selected = booking.selectedServices || {};
  if (selected.enquiry === true) return true;
  if (booking.totalAmount === null) return false; // hidden from this person, not zero
  const amount = Number(booking.totalAmount ?? 0);
  const cat = (booking.serviceCategory || "").toLowerCase();
  const airportLike =
    cat.includes("airport") || cat.includes("meet");
  return amount === 0 && !airportLike && !booking.flightNum;
}

function toText(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  return "";
}

export function enquiryRouteLabel(booking: BookingRecord): string {
  const meta = booking.metadataJson || {};
  const origin =
    toText(meta.origin_label) ||
    toText(booking.serviceOptions?.pickup_location) ||
    toText(booking.serviceOptions?.origin) ||
    toText(booking.originCode);
  const dest =
    toText(meta.destination_label) ||
    toText(booking.serviceOptions?.dropoff_location) ||
    toText(booking.serviceOptions?.destination) ||
    toText(booking.destCode);
  if (origin && dest) return `${origin} → ${dest}`;
  if (origin || dest) return origin || dest;
  return "—";
}

export function enquiryServiceDate(booking: BookingRecord): string | null {
  const meta = booking.metadataJson || {};
  const candidate =
    toText(meta.service_date) ||
    toText(booking.serviceOptions?.service_date) ||
    toText(booking.departureTime);
  return candidate || null;
}
