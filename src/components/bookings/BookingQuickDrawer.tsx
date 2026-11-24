import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  Phone,
  Mail,
  MessageCircle,
  Plane,
  Calendar,
  CreditCard,
  FlaskConical,
  Trash2,
  User,
  FileText,
} from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { isBookingTestRecord } from "../../api/bookings";
import { formatCurrencyINR, formatOperationalDateTime } from "../../lib/dateUtils";
import {
  buildWhatsAppUrl,
  formatPassengerCount,
  formatPaymentBadge,
  formatRouteDisplay,
  formatServiceLabel,
  formatShortRef,
  safeText,
} from "../../lib/formatBooking";
import { isQuoteEnquiry, enquiryRouteLabel, enquiryServiceDate } from "../../lib/bookingEnquiry";

interface BookingQuickDrawerProps {
  booking: BookingRecord | null;
  onClose: () => void;
  canRecycle?: boolean;
  busy?: boolean;
  onQuickConfirm?: (booking: BookingRecord) => void | Promise<void>;
  onToggleTestFlag?: (booking: BookingRecord) => void | Promise<void>;
  onRecycle?: (booking: BookingRecord) => void;
}

const PAY_TONE_CLASSES: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  rose: "bg-rose-50 text-rose-800 border-rose-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

export const BookingQuickDrawer: React.FC<BookingQuickDrawerProps> = ({
  booking,
  onClose,
  canRecycle = false,
  busy = false,
  onQuickConfirm,
  onToggleTestFlag,
  onRecycle,
}) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!booking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [booking, onClose]);

  if (!booking) return null;

  const isTest = isBookingTestRecord(booking);
  const quote = isQuoteEnquiry(booking);
  const statusUpper = (booking.status || "").toUpperCase();
  const canConfirm = statusUpper === "PENDING" || statusUpper === "DRAFT";
  const route = quote
    ? { text: enquiryRouteLabel(booking), compact: enquiryRouteLabel(booking), isEmpty: false }
    : formatRouteDisplay(booking.originCode, booking.destCode);
  const travelDate = quote
    ? enquiryServiceDate(booking) || formatOperationalDateTime(booking.departureTime || booking.createdAt)
    : formatOperationalDateTime(booking.departureTime || booking.createdAt);
  const payBadge = formatPaymentBadge(booking);
  const whatsappUrl = buildWhatsAppUrl(booking);
  const passengerSummary = formatPassengerCount(booking);
  const cleanNotes =
    typeof booking.notes === "string"
      ? booking.notes.replace(/\[TEST_BOOKING\]/g, "").trim()
      : "";
  const safeFlightNum = safeText(booking.flightNum);
  const safePhone = safeText(booking.passengerPhone);
  const safeEmail = safeText(booking.passengerEmail);
  const safeName = safeText(booking.passengerName) || "Unnamed Passenger";

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(booking.bookingRef);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside
        className="relative z-10 flex h-full w-full max-w-lg flex-col shadow-2xl border-l overflow-hidden"
        style={{
          backgroundColor: "var(--portal-surface)",
          borderColor: "var(--portal-border)",
          color: "var(--portal-text)",
        }}
      >
        {/* 1. Header */}
        <div
          className="flex items-start justify-between gap-3 px-6 py-5 border-b"
          style={{ borderColor: "var(--portal-border)" }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyRef}
                title={`Copy full reference: ${booking.bookingRef}`}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#0c4a5b] hover:underline"
              >
                <span>{formatShortRef(booking.bookingRef)}</span>
                <span className="text-[11px] opacity-60 font-normal hidden sm:inline">
                  ({booking.bookingRef})
                </span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3 opacity-60" />
                )}
              </button>
              {isTest && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-amber-500/15 text-amber-700 border border-amber-500/30">
                  TEST
                </span>
              )}
            </div>

            <h2 className="mt-1.5 text-lg font-semibold tracking-tight truncate">
              {safeName}
            </h2>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={booking.status} size="md" />
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                  PAY_TONE_CLASSES[payBadge.tone]
                }`}
              >
                {payBadge.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking preview"
            className="rounded-lg p-1.5 opacity-60 hover:opacity-100 hover:bg-slate-500/10 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Primary Action Card */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: "var(--portal-surface-2)",
              borderColor: "var(--portal-border)",
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              {canConfirm && onQuickConfirm && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onQuickConfirm(booking)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b1b2b] hover:bg-[#132c45] text-white px-4 py-2.5 text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#d4b26a]" />
                  Confirm Booking
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/bookings/${booking.bookingRef}`);
                }}
                className={`${
                  canConfirm && onQuickConfirm ? "" : "flex-1"
                } inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition hover:opacity-90`}
                style={{
                  backgroundColor: "var(--portal-surface)",
                  borderColor: "var(--portal-border)",
                }}
              >
                <span>Open Full Details</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onToggleTestFlag && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onToggleTestFlag(booking)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-90 disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--portal-surface)",
                    borderColor: "var(--portal-border)",
                  }}
                >
                  <FlaskConical className="h-3.5 w-3.5 text-amber-600" />
                  {isTest ? "Move to Live Bookings" : "Mark as Test Booking"}
                </button>
              )}
              {canRecycle && onRecycle && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onClose();
                    onRecycle(booking);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Move to Recycle Bin
                </button>
              )}
            </div>
          </div>

          {/* 2. Trip & Flight Summary */}
          <div className="space-y-2.5">
            <h3
              className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
              style={{ color: "var(--portal-muted)" }}
            >
              <Plane className="h-3.5 w-3.5" />
              Trip & Service
            </h3>
            <div
              className="rounded-2xl border p-4 space-y-3 text-xs"
              style={{ borderColor: "var(--portal-border)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <span style={{ color: "var(--portal-muted)" }}>Service</span>
                <span className="font-semibold text-right">{formatServiceLabel(booking)}</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span style={{ color: "var(--portal-muted)" }}>Route</span>
                <span
                  className={`font-medium text-right ${
                    route.isEmpty ? "italic opacity-60" : ""
                  }`}
                >
                  {route.text}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span style={{ color: "var(--portal-muted)" }}>Flight Number</span>
                <span className="font-mono font-semibold">
                  {safeFlightNum || <span className="font-sans font-normal italic opacity-60">Not provided</span>}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex items-center gap-1" style={{ color: "var(--portal-muted)" }}>
                  <Calendar className="h-3 w-3" />
                  Travel Date
                </span>
                <span className="font-medium tabular-nums text-right">{travelDate}</span>
              </div>
              {passengerSummary ? (
                <div className="flex items-start justify-between gap-3">
                  <span style={{ color: "var(--portal-muted)" }}>Passengers</span>
                  <span className="font-semibold tabular-nums text-right">
                    {passengerSummary}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* 3. Billing & Payment */}
          <div className="space-y-2.5">
            <h3
              className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
              style={{ color: "var(--portal-muted)" }}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Billing Summary
            </h3>
            <div
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{ borderColor: "var(--portal-border)" }}
            >
              <div>
                <div className="text-[11px]" style={{ color: "var(--portal-muted)" }}>
                  Total Amount
                </div>
                <div className="text-xl font-semibold tabular-nums mt-0.5">
                  {quote ? (
                    <span className="text-sm font-normal italic opacity-70">Quote requested</span>
                  ) : (
                    formatCurrencyINR(booking.totalAmount)
                  )}
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                  PAY_TONE_CLASSES[payBadge.tone]
                }`}
              >
                {payBadge.label}
              </span>
            </div>
          </div>

          {/* 4. Quick Passenger Contact */}
          <div className="space-y-2.5">
            <h3
              className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
              style={{ color: "var(--portal-muted)" }}
            >
              <User className="h-3.5 w-3.5" />
              Passenger Contact
            </h3>
            <div
              className="rounded-2xl border p-4 space-y-3 text-xs"
              style={{ borderColor: "var(--portal-border)" }}
            >
              <div className="space-y-1">
                <div className="font-semibold">{safeName}</div>
                {safePhone && (
                  <div className="tabular-nums" style={{ color: "var(--portal-muted)" }}>
                    {safePhone}
                  </div>
                )}
                {safeEmail && (
                  <div className="truncate" style={{ color: "var(--portal-muted)" }}>
                    {safeEmail}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-semibold transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                ) : (
                  <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs opacity-40">
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </span>
                )}

                {safePhone ? (
                  <a
                    href={`tel:${safePhone}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold hover:opacity-90 transition"
                    style={{
                      backgroundColor: "var(--portal-surface-2)",
                      borderColor: "var(--portal-border)",
                    }}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </a>
                ) : (
                  <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs opacity-40">
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </span>
                )}

                {safeEmail ? (
                  <a
                    href={`mailto:${safeEmail}?subject=${encodeURIComponent(
                      `Shafsky Aviation Booking ${booking.bookingRef}`
                    )}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold hover:opacity-90 transition"
                    style={{
                      backgroundColor: "var(--portal-surface-2)",
                      borderColor: "var(--portal-border)",
                    }}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </a>
                ) : (
                  <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs opacity-40">
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Notes (if any) */}
          {cleanNotes && (
            <div className="space-y-2">
              <h3
                className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: "var(--portal-muted)" }}
              >
                <FileText className="h-3.5 w-3.5" />
                Notes
              </h3>
              <div
                className="rounded-2xl border p-3.5 text-xs whitespace-pre-wrap leading-relaxed"
                style={{ borderColor: "var(--portal-border)" }}
              >
                {cleanNotes}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
