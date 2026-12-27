/**
 * The booking list used on every board view: a table on a computer, cards on a phone.
 * Reading order is what a team member asks first: when, who, which flight, what, paid or not.
 */

import React from "react";
import { AlertTriangle, CheckSquare, MessageCircle, Phone, Square } from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { isBookingTestRecord } from "../../api/bookings";
import { formatCurrencyINR } from "../../lib/dateUtils";
import { bookedServices, buildWhatsAppUrl, formatServiceLabel, formatShortRef, safeText } from "../../lib/formatBooking";
import { enquiryRouteLabel } from "../../lib/bookingEnquiry";
import {
  checkReason,
  formatServiceDay,
  formatServiceTime,
  journeyType,
  paymentState,
  serviceAirport,
  serviceGroup,
} from "../../lib/bookingBoard";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { PassengerNames } from "./PassengerNames";
import { PaymentPill } from "./PaymentPill";

interface BoardListProps {
  bookings: BookingRecord[];
  onOpen: (booking: BookingRecord) => void;
  paidTwins?: Map<string, string>;
  selected?: Set<string>;
  onToggle?: (ref: string) => void;
}

const JOURNEY_LABEL: Record<string, string> = {
  ARRIVAL: "Arrival",
  DEPARTURE: "Departure",
  TRANSIT: "Transit",
};

const flightOf = (b: BookingRecord) => {
  const flight = safeText(b.flightNum);
  return flight && flight.toUpperCase() !== "N/A" ? flight : "";
};

const amountOf = (b: BookingRecord) =>
  b.totalAmount === null
    ? ""
    : Number(b.totalAmount) > 0
    ? formatCurrencyINR(b.totalAmount)
    : paymentState(b) === "quote"
      ? "Price not sent"
      : formatCurrencyINR(0);

const When: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const time = formatServiceTime(booking);
  return (
    <div className="tabular-nums">
      {time && <div className="text-base font-semibold leading-tight text-slate-900">{time}</div>}
      <div className={time ? "text-xs text-slate-500" : "text-[13px] font-medium text-slate-700"}>
        {formatServiceDay(booking)}
      </div>
    </div>
  );
};

const Where: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const flight = flightOf(booking);
  if (serviceGroup(booking) !== "Airport") {
    return (
      <div className="text-xs text-slate-700">
        <div className="break-words font-medium">{enquiryRouteLabel(booking)}</div>
        {flight && <div className="font-mono text-slate-500">{flight}</div>}
      </div>
    );
  }
  const several = bookedServices(booking);
  if (several.length > 1) {
    return (
      <div className="text-xs text-slate-700">
        {several.map((s) => (
          <div key={`${s.service}-${s.airport}`} className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-[13px] font-semibold text-slate-900">{s.airport}</span>
            <span>{s.service}</span>
            <span className="tabular-nums">{s.at ? s.when.replace(/ \d{4},/, "").replace(" IST", "") : "time not known"}</span>
            {s.terminal && <span className="text-slate-500">{/^\d/.test(s.terminal) ? `T${s.terminal}` : s.terminal}</span>}
          </div>
        ))}
        <div className="mt-0.5 font-mono text-slate-700">{flight || "No flight number"}</div>
      </div>
    );
  }
  const journey = journeyType(booking);
  const terminal = safeText(booking.metadataJson?.terminal);
  return (
    <div className="text-xs text-slate-700">
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[13px] font-semibold text-slate-900">
          {serviceAirport(booking) || "Airport not given"}
        </span>
        {journey && <span>{JOURNEY_LABEL[journey]}</span>}
        {terminal && <span className="text-slate-500">{/^\d/.test(terminal) ? `T${terminal}` : terminal}</span>}
      </div>
      <div className="mt-0.5 text-slate-500">
        <span className="font-mono text-slate-700">{flight || "No flight number"}</span>
        {booking.originCode && booking.destCode && ` ${booking.originCode} → ${booking.destCode}`}
      </div>
    </div>
  );
};

const Notes: React.FC<{ booking: BookingRecord; twin?: string }> = ({ booking, twin }) => {
  const reason = checkReason(booking);
  if (!reason && !twin) return null;
  return (
    <div className="mt-1.5 space-y-1 text-xs font-medium">
      {reason && (
        <div className="flex items-start gap-1 text-orange-800">
          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
          {reason}
        </div>
      )}
      {twin && (
        <div className="text-emerald-800">
          Same guest paid in {formatShortRef(twin)}
        </div>
      )}
    </div>
  );
};

const Contact: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const phone = safeText(booking.passengerPhone);
  const whatsapp = buildWhatsAppUrl(booking);
  const cls =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c4a5b]";
  return (
    <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
      {phone && (
        <a href={`tel:${phone}`} aria-label={`Call ${booking.passengerName}`} title={`Call ${phone}`} className={`${cls} hover:bg-slate-100 hover:text-slate-900`}>
          <Phone className="h-4 w-4" />
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${booking.passengerName}`} title="WhatsApp" className={`${cls} hover:bg-emerald-50 hover:text-emerald-700`}>
          <MessageCircle className="h-4 w-4" />
        </a>
      )}
    </div>
  );
};

const Tick: React.FC<{ booking: BookingRecord; on: boolean; onToggle: (ref: string) => void }> = ({
  booking,
  on,
  onToggle,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={on}
    aria-label={`Select ${booking.bookingRef}`}
    onClick={(e) => {
      e.stopPropagation();
      onToggle(booking.bookingRef);
    }}
    className="-m-2 p-2 text-slate-400 hover:text-slate-700"
  >
    {on ? <CheckSquare className="h-4 w-4 text-[#0c4a5b]" /> : <Square className="h-4 w-4" />}
  </button>
);

export const BoardList: React.FC<BoardListProps> = ({
  bookings,
  onOpen,
  paidTwins,
  selected,
  onToggle,
}) => {
  const ref = (b: BookingRecord) => (
    <button
      type="button"
      title={b.bookingRef}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(b);
      }}
      className="font-mono text-xs text-slate-500 hover:text-[#0c4a5b] hover:underline"
    >
      {formatShortRef(b.bookingRef)}
    </button>
  );
  const service = (b: BookingRecord) => (
    <>
      <div className="text-[13px] font-medium text-slate-900 break-words">
        {serviceGroup(b) === "Airport" ? formatServiceLabel(b) : safeText(b.serviceType) || serviceGroup(b)}
      </div>
      <div className="mt-0.5 flex items-center gap-2">
        {ref(b)}
        {isBookingTestRecord(b) && (
          <span className="rounded bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800">Test</span>
        )}
      </div>
    </>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Computer */}
      <table className="hidden w-full table-fixed text-left md:table">
        <colgroup>
          {selected && <col className="w-10" />}
          <col className="w-[104px]" />
          <col />
          <col className="w-[21%]" />
          <col className="w-[20%]" />
          <col className="w-[164px]" />
          <col className="w-[88px]" />
        </colgroup>
        <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
          <tr>
            {selected && <th className="py-2 pl-4"><span className="sr-only">Select</span></th>}
            <th className="px-4 py-2 font-medium">When (IST)</th>
            <th className="px-3 py-2 font-medium">Passengers</th>
            <th className="px-3 py-2 font-medium">Airport and flight</th>
            <th className="px-3 py-2 font-medium">Service</th>
            <th className="px-3 py-2 font-medium">Payment and status</th>
            <th className="px-2 py-2 font-medium">Contact</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {bookings.map((b) => (
            <tr key={b.id} onClick={() => onOpen(b)} className="cursor-pointer align-top hover:bg-slate-50">
              {selected && onToggle && (
                <td className="py-3 pl-4">
                  <Tick booking={b} on={selected.has(b.bookingRef)} onToggle={onToggle} />
                </td>
              )}
              <td className="px-4 py-3"><When booking={b} /></td>
              <td className="px-3 py-3">
                <PassengerNames booking={b} />
                <Notes booking={b} twin={paidTwins?.get(b.bookingRef)} />
              </td>
              <td className="px-3 py-3"><Where booking={b} /></td>
              <td className="px-3 py-3">{service(b)}</td>
              <td className="px-3 py-3">
                <div className="mb-1 text-[13px] font-semibold tabular-nums text-slate-900">{amountOf(b)}</div>
                <div className="flex flex-col items-start gap-1">
                  <PaymentPill booking={b} />
                  <BookingStatusBadge status={b.status} />
                </div>
              </td>
              <td className="px-1 py-2"><Contact booking={b} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Phone */}
      <ul className="divide-y divide-slate-200 md:hidden">
        {bookings.map((b) => (
          <li key={b.id} onClick={() => onOpen(b)} className="cursor-pointer space-y-2.5 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {selected && onToggle && (
                  <span className="pt-0.5">
                    <Tick booking={b} on={selected.has(b.bookingRef)} onToggle={onToggle} />
                  </span>
                )}
                <When booking={b} />
              </div>
              <div className="flex flex-col items-end gap-1">
                <PaymentPill booking={b} />
                <BookingStatusBadge status={b.status} />
              </div>
            </div>
            <PassengerNames booking={b} />
            <Where booking={b} />
            <Notes booking={b} twin={paidTwins?.get(b.bookingRef)} />
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">{service(b)}</div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="text-[13px] font-semibold tabular-nums text-slate-900">{amountOf(b)}</span>
                <Contact booking={b} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
