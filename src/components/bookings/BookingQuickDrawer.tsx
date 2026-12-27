import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  Phone,
  Mail,
  MessageCircle,
  Plane,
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
  bookingAsText,
  checkReason,
  formatServiceDay,
  formatServiceTime,
  getPassengers,
  journeyType,
  passengerCount,
  serviceAirport,
  serviceGroup,
} from "../../lib/bookingBoard";
import { PaymentPill } from "./PaymentPill";
import { FlightCheck } from "./FlightCheck";
import {
  buildWhatsAppUrl,
  formatRouteDisplay,
  bookedServices,
  formatServiceLabel,
  formatShortRef,
  safeText,
} from "../../lib/formatBooking";
import { isQuoteEnquiry, enquiryRouteLabel } from "../../lib/bookingEnquiry";

interface BookingQuickDrawerProps {
  booking: BookingRecord | null;
  onClose: () => void;
  canRecycle?: boolean;
  busy?: boolean;
  /** Called after the drawer itself changed the booking. */
  onChanged?: () => void | Promise<void>;
  onQuickConfirm?: (booking: BookingRecord) => void | Promise<void>;
  onToggleTestFlag?: (booking: BookingRecord) => void | Promise<void>;
  onRecycle?: (booking: BookingRecord) => void;
}

/** Answers from an enquiry form, such as hotel dates or cargo weight. */
function requestDetails(booking: BookingRecord): [string, string][] {
  const details = booking.metadataJson?.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  return Object.entries(details as Record<string, unknown>)
    .map(([key, value]): [string, string] => [key.replace(/_/g, " "), safeText(value)])
    .filter(([, value]) => value !== "");
}

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4">
    <span className="shrink-0" style={{ color: "var(--portal-muted)" }}>{label}</span>
    <span className="min-w-0 break-words text-right font-medium">{children}</span>
  </div>
);

export const BookingQuickDrawer: React.FC<BookingQuickDrawerProps> = ({
  booking,
  onClose,
  canRecycle = false,
  busy = false,
  onChanged,
  onQuickConfirm,
  onToggleTestFlag,
  onRecycle,
}) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState<"ref" | "all" | null>(null);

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
  const canConfirm = ["PENDING", "DRAFT", "PENDING_VERIFICATION"].includes(statusUpper);
  const route = quote
    ? { text: enquiryRouteLabel(booking), compact: enquiryRouteLabel(booking), isEmpty: false }
    : formatRouteDisplay(booking.originCode, booking.destCode);
  const airport = serviceGroup(booking) === "Airport";
  const people = getPassengers(booking);
  const total = passengerCount(booking);
  const time = formatServiceTime(booking);
  const several = bookedServices(booking);
  const reason = checkReason(booking);
  const request = requestDetails(booking);
  const paymentId =
    safeText(booking.metadataJson?.razorpay_payment_id) || safeText(booking.metadataJson?.payment_id);
  const whatsappUrl = buildWhatsAppUrl(booking);
  const cleanNotes =
    typeof booking.notes === "string"
      ? booking.notes.replace(/\[TEST_BOOKING\]/g, "").trim()
      : "";
  const safeFlightNum = safeText(booking.flightNum);
  const safePhone = safeText(booking.passengerPhone);
  const safeEmail = safeText(booking.passengerEmail);
  const safeName = safeText(booking.passengerName) || "Unnamed Passenger";

  const copy = async (what: "ref" | "all") => {
    try {
      await navigator.clipboard.writeText(
        what === "ref" ? booking.bookingRef : bookingAsText(booking, formatServiceLabel(booking))
      );
      setCopied(what);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // The browser refused clipboard access; the text stays on screen to copy by hand.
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
                onClick={() => copy("ref")}
                title={`Copy full reference: ${booking.bookingRef}`}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#0c4a5b] hover:underline"
              >
                <span>{formatShortRef(booking.bookingRef)}</span>
                <span className="text-[11px] opacity-60 font-normal hidden sm:inline">
                  ({booking.bookingRef})
                </span>
                {copied === "ref" ? (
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
              <PaymentPill booking={booking} />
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
          {reason && (
            <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-[13px] font-medium text-orange-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {reason}
            </div>
          )}

          {onChanged && <FlightCheck key={booking.id} booking={booking} onDone={onChanged} />}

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
              <button
                type="button"
                onClick={() => copy("all")}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--portal-surface)",
                  borderColor: "var(--portal-border)",
                }}
              >
                {copied === "all" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "all" ? "Copied" : "Copy details"}
              </button>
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

          {/* 4. Quick Passenger Contact */}
          <div className="space-y-2.5">
            <h3
              className="text-[13px] font-semibold flex items-center gap-1.5"
              style={{ color: "var(--portal-muted)" }}
            >
              <User className="h-3.5 w-3.5" />
              Passengers ({total})
            </h3>
            <div
              className="rounded-2xl border p-4 space-y-3 text-xs"
              style={{ borderColor: "var(--portal-border)" }}
            >
              <ol className="space-y-2">
                {people.map((p, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-4 shrink-0 text-right tabular-nums" style={{ color: "var(--portal-muted)" }}>{i + 1}</span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold break-words">
                        {p.name}
                        {p.age && <span className="font-normal" style={{ color: "var(--portal-muted)" }}> · age {p.age}</span>}
                      </div>
                      {i > 0 && p.phone && p.phone !== safePhone && (
                        <div className="tabular-nums" style={{ color: "var(--portal-muted)" }}>{p.phone}</div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              {total > people.length && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  Booked for {total}. {total - people.length} name{total - people.length === 1 ? " is" : "s are"} not given.
                </div>
              )}
              <div className="space-y-1 border-t pt-3" style={{ borderColor: "var(--portal-border)" }}>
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

          {/* 2. Trip & Flight Summary */}
          <div className="space-y-2.5">
            <h3
              className="text-[13px] font-semibold flex items-center gap-1.5"
              style={{ color: "var(--portal-muted)" }}
            >
              <Plane className="h-3.5 w-3.5" />
              Trip and service
            </h3>
            <div
              className="rounded-2xl border p-4 space-y-3 text-xs"
              style={{ borderColor: "var(--portal-border)" }}
            >
              <Row label="When">
                {formatServiceDay(booking)}
                {time && `, ${time} IST`}
              </Row>
              <Row label="Service">{airport ? formatServiceLabel(booking) : safeText(booking.serviceType) || formatServiceLabel(booking)}</Row>
              {airport && several.length > 1 && (
                <Row label="Each service">
                  {several.map((s) => (
                    <span key={`${s.service}-${s.airport}`} className="block">
                      {s.service} {s.airport}, {s.when}
                    </span>
                  ))}
                </Row>
              )}
              {airport && several.length < 2 && (
                <Row label="Service airport">
                  {serviceAirport(booking) || "Not given"}
                  {journeyType(booking) && ` (${journeyType(booking).toLowerCase()})`}
                </Row>
              )}
              {several.length < 2 && safeText(booking.metadataJson?.terminal) && (
                <Row label="Terminal">{safeText(booking.metadataJson?.terminal)}</Row>
              )}
              <Row label="Route">
                <span className={route.isEmpty ? "opacity-60" : ""}>{route.text}</span>
              </Row>
              {(airport || safeFlightNum) && <Row label="Flight">{safeFlightNum || "Not given"}</Row>}
              <Row label="Booked on">{formatOperationalDateTime(booking.createdAt)}</Row>
            </div>
          </div>

          {request.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-[13px] font-semibold flex items-center gap-1.5" style={{ color: "var(--portal-muted)" }}>
                <FileText className="h-3.5 w-3.5" />
                What the guest asked for
              </h3>
              <div className="rounded-2xl border p-4 space-y-2.5 text-xs" style={{ borderColor: "var(--portal-border)" }}>
                {request.map(([label, value]) => (
                  <Row key={label} label={label.charAt(0).toUpperCase() + label.slice(1)}>{value}</Row>
                ))}
              </div>
            </div>
          )}

          {/* 3. Billing & Payment */}
          <div className="space-y-2.5">
            <h3
              className="text-[13px] font-semibold flex items-center gap-1.5"
              style={{ color: "var(--portal-muted)" }}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Payment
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
              <PaymentPill booking={booking} />
            </div>
            {paymentId && (
              <div className="text-xs" style={{ color: "var(--portal-muted)" }}>
                Payment ID <span className="font-mono">{paymentId}</span>
              </div>
            )}
          </div>

          {/* Notes (if any) */}
          {cleanNotes && (
            <div className="space-y-2">
              <h3
                className="text-[13px] font-semibold flex items-center gap-1.5"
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
