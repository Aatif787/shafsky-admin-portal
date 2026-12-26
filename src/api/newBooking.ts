import { apiFetch } from "./client";

export type Journey = "ARRIVAL" | "DEPARTURE" | "TRANSIT";

export interface Airport {
  code: string;
  name: string;
  city: string;
}

/** An airport where we work, and the services on sale there. */
export interface ServiceAirport extends Airport {
  journeys: Journey[];
}

export interface FoundFlight {
  number: string;
  airline: string | null;
  origin: string;
  destination: string;
  /** The clock at that airport, such as 2026-12-28T09:15. */
  departs: string | null;
  arrives: string | null;
  departsTerminal: string | null;
  arrivesTerminal: string | null;
}

export interface TripLeg {
  number: string;
  origin: string;
  destination: string;
  departs: string | null;
  arrives: string | null;
  departs_terminal: string | null;
  arrives_terminal: string | null;
}

export interface Trip {
  services: Journey[];
  legs: TripLeg[];
  adults: number;
}

export interface Package {
  slug: string;
  name: string;
  perAdult: number;
  price: number;
  expressFee: number;
  total: number;
  includes: string[];
}

/** What is on sale for one service of the trip. */
export interface Offer {
  service: Journey;
  airport: string;
  flightType: string;
  packages: Package[];
}

export interface BookingLink {
  bookingRef: string;
  status: string;
  amount: number;
  paid: boolean;
  url: string | null;
  expiresAt: string | null;
  /** Why a link cannot be made now, in words for staff. */
  problem: string | null;
}

export interface NewBookingResult {
  created: boolean;
  duplicate?: { bookingRef: string; passengerName: string; status: string; paid: boolean };
  bookingRef?: string;
  status?: string;
  total?: number;
  link?: BookingLink | null;
  linkProblem?: string | null;
}

export type GuestKind = "adult" | "child" | "infant";

export interface NewBooking {
  trip: Trip;
  packages: Partial<Record<Journey, string>>;
  typed_flight: boolean;
  guests: { name: string; kind: GuestKind; age: number | null }[];
  phone: string;
  email: string | null;
  notes: string | null;
  gst_company: string | null;
  gst_number: string | null;
  gst_address: string | null;
  expected_total: number;
  /** What the customer pays instead of the usual price. Super admin only. */
  amount: number | null;
  amount_reason: string | null;
  allow_duplicate: boolean;
}

export interface StaffPaymentLink {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  amount: number;
  purpose: string;
  status: "PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | "PART_REFUNDED" | "REFUNDED";
  url: string | null;
  expiresAt: string;
  paymentId: string | null;
  paidAt: string | null;
  refundedAmount: number;
  createdBy: string;
  createdAt: string;
}

export interface PaymentLinkList {
  items: StaffPaymentLink[];
  total: number;
  counts: { pending: number; paid: number; closed: number };
  received: number;
}

/**
 * The same body sent twice (a double press, or a retry after a lost answer) carries the
 * same key, and the server then repeats its first answer instead of doing the work again.
 */
const sent = new Map<string, string>();
function post<T>(path: string, body?: unknown, once = false) {
  const text = JSON.stringify(body ?? {});
  const headers: Record<string, string> = {};
  if (once) {
    const id = `${path} ${text}`;
    if (!sent.has(id)) sent.set(id, crypto.randomUUID());
    headers["Idempotency-Key"] = sent.get(id)!;
  }
  return apiFetch<T>(path, { method: "POST", body: text, headers }).then((res) => {
    // After success the same details may be sent again on purpose.
    if (once && res.data) sent.delete(`${path} ${text}`);
    return res;
  });
}

const base = "/api/admin/new-booking";
export const getServiceAirports = () => apiFetch<ServiceAirport[]>(`${base}/airports`);
export const searchAirports = (text: string) => apiFetch<Airport[]>(`/api/journey/global-airports?q=${encodeURIComponent(text)}`);
export const findFlight = (q: { number: string; origin: string; destination: string; day: string; day_of: "ARRIVAL" | "DEPARTURE" }) =>
  post<FoundFlight>(`${base}/flight`, q);
export const getPackages = (trip: Trip) => post<{ services: Offer[] }>(`${base}/quote`, trip);
export const createBooking = (booking: NewBooking) => post<NewBookingResult>(base, booking, true);

const link = (ref: string) => `/api/admin/booking-links/${encodeURIComponent(ref)}`;
export const getBookingLink = (ref: string) => apiFetch<BookingLink>(link(ref));
export const makeBookingLink = (ref: string) => post<BookingLink>(link(ref));
export const checkBookingLink = (ref: string) => post<BookingLink>(`${link(ref)}/check`);
export const cancelBookingLink = (ref: string) => post<BookingLink>(`${link(ref)}/cancel`);

export function getPaymentLinks(filter: { status?: string; search?: string; page?: number }) {
  const query = new URLSearchParams({ page: String(filter.page || 1) });
  if (filter.status) query.set("status", filter.status);
  if (filter.search) query.set("search", filter.search);
  return apiFetch<PaymentLinkList>(`/api/admin/payment-links?${query}`);
}
export const createPaymentLink = (body: {
  name: string;
  phone: string;
  email: string | null;
  amount: number;
  purpose: string;
  days: number;
}) => post<StaffPaymentLink>("/api/admin/payment-links", body, true);
export const checkPaymentLink = (id: string) => post<StaffPaymentLink>(`/api/admin/payment-links/${id}/check`);
export const cancelPaymentLink = (id: string) => post<StaffPaymentLink>(`/api/admin/payment-links/${id}/cancel`);
