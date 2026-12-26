/**
 * BookingDetailSections — Phase 18
 * Card-based read-only sections for the booking detail page.
 * Renders: Overview, Customer, Flight, Service, Financial, Notes, Metadata.
 */

import React from "react";
import {
  Plane,
  User,
  CreditCard,
  Package,
  FileText,
  Tag,
  Hash,
  Info,
  ClipboardList,
} from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { getPassengers, passengerCount } from "../../lib/bookingBoard";
import { bookedServices, formatServiceLabel } from "../../lib/formatBooking";
import {
  formatOperationalDateTime,
  formatOperationalDate,
  formatOperationalTime,
  formatCurrencyINR,
} from "../../lib/dateUtils";
import {
  enquiryRouteLabel,
  enquiryServiceDate,
  isQuoteEnquiry,
} from "../../lib/bookingEnquiry";

/* ═══════════════════════════════════════════
   Section Card Wrapper
   ═══════════════════════════════════════════ */

interface SectionCardProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

const SectionCard: React.FC<SectionCardProps> = ({ title, icon, children }) => (
  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
    <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50/50">
      {icon}
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">{title}</h3>
    </div>
    <div className="p-5">{children}</div>
  </div>
);

/* ═══════════════════════════════════════════
   Field Row
   ═══════════════════════════════════════════ */

interface FieldProps {
  label: string;
  value: unknown;
  mono?: boolean;
}

function renderSafeFieldValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "") {
    return <span className="text-slate-400">—</span>;
  }
  if (React.isValidElement(value)) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((v) => (typeof v === "object" && v !== null ? JSON.stringify(v) : String(v))).join(", ");
  }
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "—";
    }
  }
  return String(value);
}

const Field: React.FC<FieldProps> = ({ label, value, mono }) => (
  <div className="flex flex-col gap-1">
    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
      {label}
    </span>
    <span
      className={`text-xs font-medium text-slate-900 break-words ${
        mono ? "font-mono tracking-wide" : ""
      }`}
    >
      {renderSafeFieldValue(value)}
    </span>
  </div>
);

/* ═══════════════════════════════════════════
   Overview Section
   ═══════════════════════════════════════════ */

export const OverviewSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const quote = isQuoteEnquiry(booking);
  return (
    <SectionCard title="Overview" icon={<Hash className="h-4 w-4 text-lime-600" />}>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
        <Field label="Booking Ref" value={booking.bookingRef} mono />
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Status
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <BookingStatusBadge status={booking.status} size="md" />
            {quote && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                Quote enquiry
              </span>
            )}
          </div>
        </div>
        <Field label="Created" value={formatOperationalDateTime(booking.createdAt)} />
        <Field label="Version" value={`v${booking.version}`} mono />
        <Field label="Service Category" value={booking.serviceCategory} />
        <Field label="Service" value={formatServiceLabel(booking)} />
        <Field
          label="Channel"
          value={booking.metadataJson?.source || booking.metadataJson?.channel || "web"}
        />
        <Field label="ID" value={booking.id} mono />
        {booking.metadataJson?.created_by_staff && (
          <Field label="Made by" value={String(booking.metadataJson.created_by_staff)} />
        )}
        {Number(booking.metadataJson?.usual_price) > 0 && (
          <Field
            label="Usual price"
            value={`${formatCurrencyINR(Number(booking.metadataJson?.usual_price))}. Changed because: ${booking.metadataJson?.amount_reason || ""}`}
          />
        )}
        {Number(booking.metadataJson?.discount_amount) > 0 && (
          <Field
            label="Discount"
            value={`${formatCurrencyINR(Number(booking.metadataJson?.discount_amount))}, ${booking.metadataJson?.discount_reason || ""}`}
          />
        )}
      </div>
    </SectionCard>
  );
};

/* ═══════════════════════════════════════════
   Enquiry / Quote Section (non-airport)
   ═══════════════════════════════════════════ */

export const EnquirySection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const meta = booking.metadataJson || {};
  const details =
    meta.details && typeof meta.details === "object" && !Array.isArray(meta.details)
      ? (meta.details as Record<string, unknown>)
      : {};
  const serviceDate = enquiryServiceDate(booking);

  return (
    <SectionCard
      title="Enquiry Details"
      icon={<ClipboardList className="h-4 w-4 text-amber-600" />}
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
        <Field label="Category" value={booking.serviceCategory} />
        <Field label="Service" value={booking.serviceType} />
        <Field label="Route / Locations" value={enquiryRouteLabel(booking)} />
        <Field label="Requested date" value={serviceDate} />
        <Field label="Quoted amount" value={formatCurrencyINR(booking.totalAmount)} />
        <Field label="Currency" value={booking.currency || "INR"} />
      </div>
      {Object.keys(details).length > 0 && (
        <div className="border-t border-slate-100 pt-4 mt-5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-2.5">
            Request details
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(details).map(([key, val]) => {
              if (val === null || val === undefined || val === "") return null;
              if (typeof val === "object") return null;
              return (
                <Field
                  key={key}
                  label={key.replace(/_/g, " ")}
                  value={String(val)}
                />
              );
            })}
          </div>
        </div>
      )}
    </SectionCard>
  );
};

/* ═══════════════════════════════════════════
   Customer Section
   ═══════════════════════════════════════════ */

export const CustomerSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const people = getPassengers(booking);
  const missing = passengerCount(booking) - people.length;
  return (
    <SectionCard
      title={`Passengers (${passengerCount(booking)})`}
      icon={<User className="h-4 w-4 text-sky-600" />}
    >
      <ol className="divide-y divide-slate-100">
        {people.map((p, i) => (
          <li key={i} className="grid grid-cols-[24px_1fr] gap-x-2 py-2.5 first:pt-0 sm:grid-cols-[24px_1.4fr_1fr_1.4fr]">
            <span className="text-[13px] tabular-nums text-slate-400">{i + 1}</span>
            <span className="text-[13px] font-semibold text-slate-900 break-words">
              {p.name}
              {p.age && <span className="font-normal text-slate-500"> · age {p.age}</span>}
              {i === 0 && people.length > 1 && (
                <span className="font-normal text-slate-500"> · booked by</span>
              )}
            </span>
            <span className="col-start-2 text-xs tabular-nums text-slate-700 sm:col-start-auto">
              {p.phone && <a href={`tel:${p.phone}`} className="hover:underline">{p.phone}</a>}
            </span>
            <span className="col-start-2 text-xs text-slate-700 break-all sm:col-start-auto">{p.email}</span>
          </li>
        ))}
      </ol>
      {missing > 0 && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {missing} name{missing === 1 ? " is" : "s are"} not given. Ask the guest before the service.
        </p>
      )}
    </SectionCard>
  );
};

/* ═══════════════════════════════════════════
   Flight Section
   ═══════════════════════════════════════════ */

export const FlightSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const meta = booking.metadataJson || {};
  const isTransit =
    meta.journey_type === "TRANSIT" ||
    meta.direction === "transit" ||
    Boolean(meta.connecting_flight_number) ||
    Boolean(meta.connecting_flight);

  const transitHub = meta.transit_hub || meta.transit_code || meta.service_airport;
  const inboundFlight = meta.incoming_flight || {};
  const connectingFlight = meta.connecting_flight || {};

  if (isTransit) {
    return (
      <SectionCard title="Flight Information (Transit Journey)" icon={<Plane className="h-4 w-4 text-violet-600" />}>
        <div className="space-y-4">
          {/* Journey Route Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-purple-50/70 border border-purple-200 text-xs">
            <div className="flex items-center gap-2 font-mono font-bold text-purple-950">
              <span className="bg-white px-2 py-0.5 rounded border border-purple-200">{booking.originCode || inboundFlight.origin || "Origin"}</span>
              <span className="text-purple-600">→</span>
              <span className="bg-purple-100 text-purple-900 px-2.5 py-0.5 rounded border border-purple-300 font-extrabold">
                {transitHub || "Transit Hub"} (Hub)
              </span>
              <span className="text-purple-600">→</span>
              <span className="bg-white px-2 py-0.5 rounded border border-purple-200">{booking.destCode || connectingFlight.destination || "Destination"}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider bg-purple-200/80 text-purple-900 font-bold px-2 py-0.5 rounded">
                {meta.flight_type || meta.transit_type || "TRANSIT"}
              </span>
            </div>
          </div>

          {/* Two Legs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Incoming Flight */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  Incoming Flight (Leg 1)
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-500">
                  {booking.originCode || inboundFlight.origin || "Origin"} → {transitHub}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <Field
                  label="Flight Number"
                  value={meta.incoming_flight_number || inboundFlight.flight_number || booking.flightNum?.split("/")[0]?.trim()}
                  mono
                />
                <Field
                  label="Airline"
                  value={inboundFlight.airline || (inboundFlight.airline_iata ? `Code: ${inboundFlight.airline_iata}` : undefined)}
                />
                <Field
                  label="Arrival / Date"
                  value={
                    inboundFlight.date || meta.incoming_flight_date ? (
                      <span>
                        <span className="text-slate-900 font-medium">{formatOperationalDate(inboundFlight.date || meta.incoming_flight_date)}</span>
                        {inboundFlight.arrival_time && (
                          <span className="text-slate-500 ml-1.5 font-mono">
                            {formatOperationalTime(inboundFlight.arrival_time)}
                          </span>
                        )}
                      </span>
                    ) : booking.arrivalTime ? (
                      <span>
                        <span className="text-slate-900 font-medium">{formatOperationalDate(booking.arrivalTime)}</span>
                        <span className="text-slate-500 ml-1.5 font-mono">{formatOperationalTime(booking.arrivalTime)}</span>
                      </span>
                    ) : null
                  }
                />
                <Field
                  label="Terminal"
                  value={inboundFlight.terminal || meta.terminal}
                />
              </div>
            </div>

            {/* 2. Connecting Flight */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Connecting Flight (Leg 2)
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-500">
                  {transitHub} → {booking.destCode || connectingFlight.destination || "Destination"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <Field
                  label="Flight Number"
                  value={meta.connecting_flight_number || connectingFlight.flight_number || booking.flightNum?.split("/")[1]?.trim()}
                  mono
                />
                <Field
                  label="Airline"
                  value={connectingFlight.airline || (connectingFlight.airline_iata ? `Code: ${connectingFlight.airline_iata}` : undefined)}
                />
                <Field
                  label="Departure / Date"
                  value={
                    connectingFlight.date || meta.connecting_flight_date ? (
                      <span>
                        <span className="text-slate-900 font-medium">{formatOperationalDate(connectingFlight.date || meta.connecting_flight_date)}</span>
                        {connectingFlight.departure_time && (
                          <span className="text-slate-500 ml-1.5 font-mono">
                            {formatOperationalTime(connectingFlight.departure_time)}
                          </span>
                        )}
                      </span>
                    ) : booking.departureTime ? (
                      <span>
                        <span className="text-slate-900 font-medium">{formatOperationalDate(booking.departureTime)}</span>
                        <span className="text-slate-500 ml-1.5 font-mono">{formatOperationalTime(booking.departureTime)}</span>
                      </span>
                    ) : null
                  }
                />
                <Field
                  label="Terminal"
                  value={connectingFlight.terminal}
                />
              </div>
            </div>
          </div>
        </div>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Flight Information" icon={<Plane className="h-4 w-4 text-violet-600" />}>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
        <Field label="Flight Number" value={booking.flightNum} mono />
        <Field label="Origin" value={booking.originCode} mono />
        <Field label="Destination" value={booking.destCode} mono />
        <Field
          label="Flight Type"
          value={booking.metadataJson?.flight_type}
        />
        <Field
          label="Departure"
          value={
            booking.departureTime ? (
              <span>
                <span className="text-slate-900 font-medium">{formatOperationalDate(booking.departureTime)}</span>
                <span className="text-slate-500 ml-1.5">
                  {formatOperationalTime(booking.departureTime)}
                </span>
              </span>
            ) : null
          }
        />
        <Field
          label="Arrival"
          value={
            booking.arrivalTime ? (
              <span>
                <span className="text-slate-900 font-medium">{formatOperationalDate(booking.arrivalTime)}</span>
                <span className="text-slate-500 ml-1.5">
                  {formatOperationalTime(booking.arrivalTime)}
                </span>
              </span>
            ) : null
          }
        />
        <Field
          label="Terminal"
          value={booking.metadataJson?.terminal}
        />
        <Field
          label="Journey Type"
          value={booking.metadataJson?.journey_type}
        />
      </div>
    </SectionCard>
  );
};

/* ═══════════════════════════════════════════
   Service Section
   ═══════════════════════════════════════════ */

export const ServiceSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const services = booking.selectedServices || {};
  const options = booking.serviceOptions || {};
  const several = bookedServices(booking);
  const hasServices = several.length < 2 && (Object.keys(services).length > 0 || Object.keys(options).length > 0);

  return (
    <SectionCard title="Service Details" icon={<Package className="h-4 w-4 text-orange-600" />}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
          <Field label="Package / Tier" value={several.length > 1 ? formatServiceLabel(booking) : booking.metadataJson?.package || booking.serviceType} />
          <Field label="Service Airport" value={booking.metadataJson?.service_airport} mono />
          <Field label="Journey Type" value={booking.metadataJson?.journey_type} />
        </div>

        {several.length > 1 && (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {several.map((s) => (
              <li key={`${s.service}-${s.airport}`} className="py-3 text-[13px] text-slate-600">
                <span className="block font-semibold text-slate-900">
                  {s.service} at {s.airport}, {s.package}
                </span>
                {[s.flight, s.when, s.terminal && `Terminal ${s.terminal.replace(/^terminal\s*/i, "")}`].filter(Boolean).join(", ")}
              </li>
            ))}
          </ul>
        )}

        {hasServices && (
          <div className="border-t border-slate-100 pt-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-2.5">
              Selected Services & Options
            </span>
            <div className="flex flex-wrap gap-2">
              {Object.entries({ ...services, ...options }).map(([key, val]) => {
                if (val === false || val === null || val === undefined) return null;
                const label = key
                  .replace(/_/g, " ")
                  .replace(/([A-Z])/g, " $1")
                  .trim();
                return (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                  >
                    <Tag className="h-3 w-3 text-lime-600" />
                    <span className="capitalize">{label}</span>
                    {typeof val === "string" || typeof val === "number" ? (
                      <span className="text-lime-700 font-mono ml-1 font-semibold">({String(val)})</span>
                    ) : null}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  );
};

/* ═══════════════════════════════════════════
   Financial Section
   ══════════════════════════════════════════ */

export const FinancialSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => (
  <SectionCard title="Financial" icon={<CreditCard className="h-4 w-4 text-emerald-600" />}>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Total Amount
        </span>
        <span className="text-xl font-mono font-bold text-lime-700">
          {formatCurrencyINR(booking.totalAmount)}
        </span>
      </div>
      <Field label="Currency" value={booking.currency} mono />
      <Field
        label="Payment Status"
        value={
          booking.metadataJson?.payment_status ? (
            <span
              className={`inline-block px-2 py-0.5 rounded text-xs font-semibold uppercase border ${
                (booking.metadataJson.payment_status || "").toUpperCase() === "PAID" ||
                (booking.metadataJson.payment_status || "").toUpperCase() === "SUCCESSFUL"
                  ? "bg-lime-50 text-lime-700 border-lime-200"
                  : "bg-orange-50 text-orange-700 border-orange-200"
              }`}
            >
              {booking.metadataJson.payment_status}
            </span>
          ) : null
        }
      />
      <Field
        label="Booking Status"
        value={<BookingStatusBadge status={booking.status} size="md" />}
      />
    </div>
  </SectionCard>
);

/* ═══════════════════════════════════════════
   Notes Section
   ═══════════════════════════════════════════ */

export const NotesSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  if (!booking.notes) return null;

  return (
    <SectionCard title="Internal Notes" icon={<FileText className="h-4 w-4 text-slate-500" />}>
      <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
        {booking.notes}
      </p>
    </SectionCard>
  );
};

/* ═══════════════════════════════════════════
   Metadata Section
   ═══════════════════════════════════════════ */

export const MetadataSection: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const meta = booking.metadataJson || {};
  const entries = Object.entries(meta).filter(
    ([, v]) => v !== null && v !== undefined && v !== ""
  );

  if (entries.length === 0) return null;

  return (
    <details className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-[13px] font-medium text-slate-600 hover:text-slate-900">
        <Info className="h-4 w-4 text-slate-500" />
        Technical data
      </summary>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-slate-200 p-5">
        {entries.map(([key, val]) => (
          <div key={key} className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {key.replace(/_/g, " ")}
            </span>
            <span className="text-xs text-slate-800 font-mono break-all font-medium">
              {typeof val === "object" ? JSON.stringify(val) : String(val)}
            </span>
          </div>
        ))}
      </div>
    </details>
  );
};
