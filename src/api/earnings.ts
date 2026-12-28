import { apiFetch } from "./client";

export interface EarningsRow {
  name: string;
  payments: number;
  received: number;
  refunded: number;
  earned: number;
}

export interface EarningsPayment {
  id: string;
  /** "link" is a payment link made without a booking */
  kind: "booking" | "link";
  reference: string;
  customer: string;
  service: string;
  about: string;
  paidAt: string;
  /** "2026-12", in Indian time */
  month: string;
  paymentId: string | null;
  received: number;
  refunded: number;
  earned: number;
}

export interface Earnings {
  firstBookingAt: string | null;
  bookings: number;
  total: Omit<EarningsRow, "name">;
  thisMonth: string;
  months: EarningsRow[];
  services: EarningsRow[];
  airports: Pick<EarningsRow, "name" | "payments" | "earned">[];
  payments: EarningsPayment[];
  leftOut: { id: string; name: string; count: number; amount: number }[];
}

export const getEarnings = () => apiFetch<Earnings>("/api/admin/earnings");
