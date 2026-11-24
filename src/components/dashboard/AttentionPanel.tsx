import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckSquare,
  Square,
  Trash2,
  FlaskConical,
  CheckCircle2,
  MessageCircle,
  Check,
} from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { BookingStatusBadge } from "../bookings/BookingStatusBadge";
import { formatOperationalDateTime } from "../../lib/dateUtils";
import { isBookingTestRecord } from "../../api/bookings";
import {
  buildWhatsAppUrl,
  formatPaymentBadge,
  formatRouteDisplay,
  formatServiceLabel,
  formatShortRef,
  isAirportMeetGreetBooking,
} from "../../lib/formatBooking";

interface AttentionPanelProps {
  items: BookingRecord[];
  isLoading: boolean;
  canRecycle?: boolean;
  busy?: boolean;
  onSelectBooking?: (booking: BookingRecord) => void;
  onQuickConfirm?: (booking: BookingRecord) => void;
  onRecycle?: (booking: BookingRecord) => void;
  onBulkRecycle?: (bookings: BookingRecord[]) => void;
  onToggleTestFlag?: (refs: string[], isTest: boolean) => void;
}

export const AttentionPanel: React.FC<AttentionPanelProps> = ({
  items,
  isLoading,
  canRecycle = false,
  busy = false,
  onSelectBooking,
  onQuickConfirm,
  onRecycle,
  onBulkRecycle,
  onToggleTestFlag,
}) => {
  const navigate = useNavigate();
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());
  const [serviceGroupTab, setServiceGroupTab] = useState<"all" | "airport" | "other">("all");

  const airportCount = items.filter((b) => isAirportMeetGreetBooking(b)).length;
  const otherCount = items.length - airportCount;
  const visibleItems =
    serviceGroupTab === "airport"
      ? items.filter((b) => isAirportMeetGreetBooking(b))
      : serviceGroupTab === "other"
        ? items.filter((b) => !isAirportMeetGreetBooking(b))
        : items;

  useEffect(() => {
    setSelectedRefs((prev) => {
      const valid = new Set(visibleItems.map((i) => i.bookingRef));
      const next = new Set(Array.from(prev).filter((r) => valid.has(r)));
      return next.size === prev.size ? prev : next;
    });
  }, [items, serviceGroupTab]);

  const allSelected =
    visibleItems.length > 0 && visibleItems.every((i) => selectedRefs.has(i.bookingRef));

  const toggleAll = () => {
    if (allSelected) setSelectedRefs(new Set());
    else setSelectedRefs(new Set(visibleItems.map((i) => i.bookingRef)));
  };

  const toggleOne = (ref: string) => {
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  };

  const selectedItems = visibleItems.filter((i) => selectedRefs.has(i.bookingRef));

  return (
    <section className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <span className="h-7 w-7 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center">
            <AlertCircle className="h-4 w-4 text-amber-700" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Needs Your Action</h3>
            <p className="text-[11px] text-slate-500">
              Pending reservations waiting for confirmation — click any row to preview &amp; confirm
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-white text-[11px]">
            {(
              [
                { id: "all", label: "All", count: items.length },
                { id: "airport", label: "Meet & Greet / Airport", count: airportCount },
                { id: "other", label: "Others", count: otherCount },
              ] as const
            ).map((grp) => {
              const active = serviceGroupTab === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setServiceGroupTab(grp.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition ${
                    active ? "bg-[#0b1b2b] text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{grp.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? "text-[#d4b26a]" : "text-slate-400"
                    }`}
                  >
                    {grp.count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 tabular-nums">
            {visibleItems.length} {visibleItems.length === 1 ? "booking" : "bookings"}
          </span>
        </div>
      </div>

      {/* Multi-Select Bulk Action Bar */}
      {selectedItems.length > 0 && (
        <div className="px-5 py-2.5 bg-[#0b1b2b] text-white flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
          <div className="text-xs font-medium flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[#c5a059]/20 text-[#d4b26a] font-mono font-semibold">
              {selectedItems.length}
            </span>
            <span>selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onToggleTestFlag && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onToggleTestFlag(
                      selectedItems.map((b) => b.bookingRef),
                      true
                    );
                    setSelectedRefs(new Set());
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold transition disabled:opacity-50"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Mark as Test
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onToggleTestFlag(
                      selectedItems.map((b) => b.bookingRef),
                      false
                    );
                    setSelectedRefs(new Set());
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold transition disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Move to Live
                </button>
              </>
            )}
            {canRecycle && onBulkRecycle && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onBulkRecycle(selectedItems);
                  setSelectedRefs(new Set());
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-xs font-semibold transition disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete ({selectedItems.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedRefs(new Set())}
              className="px-2 py-1 text-xs text-white/70 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="p-5 space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 bg-slate-100 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="px-5 py-10 text-center space-y-1">
          <div className="text-sm font-semibold text-slate-800">All caught up</div>
          <div className="text-xs text-slate-500">
            No pending live bookings require immediate action in this view.
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="pl-5 pr-2 py-3 w-10">
                  <button
                    type="button"
                    onClick={toggleAll}
                    aria-label="Select all action-required bookings"
                    className="opacity-70 hover:opacity-100"
                  >
                    {allSelected ? (
                      <CheckSquare className="h-4 w-4 text-[#0c4a5b]" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Booking &amp; Service</th>
                <th className="px-4 py-3 font-semibold">Passenger</th>
                <th className="px-4 py-3 font-semibold">Route &amp; Travel</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="pl-4 pr-5 py-3 font-semibold text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleItems.map((booking) => {
                const isTest = isBookingTestRecord(booking);
                const checked = selectedRefs.has(booking.bookingRef);
                const pay = formatPaymentBadge(booking);
                const route = formatRouteDisplay(booking.originCode, booking.destCode);
                const serviceLabel = formatServiceLabel(booking);
                const whatsappUrl = buildWhatsAppUrl(booking);
                const canConfirm = ["PENDING", "DRAFT"].includes((booking.status || "").toUpperCase());

                return (
                  <tr
                    key={booking.id}
                    onClick={() =>
                      onSelectBooking
                        ? onSelectBooking(booking)
                        : navigate(`/bookings/${booking.bookingRef}`)
                    }
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                  >
                    <td
                      className="pl-5 pr-2 py-3.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleOne(booking.bookingRef);
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`Select ${booking.bookingRef}`}
                        className="opacity-75 hover:opacity-100"
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-[#0c4a5b]" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" />
                        )}
                      </button>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          title={booking.bookingRef}
                          className="font-mono text-xs font-semibold text-[#0c4a5b] group-hover:underline"
                        >
                          {formatShortRef(booking.bookingRef)}
                        </span>
                        {isTest && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 border border-amber-500/30">
                            TEST
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 font-medium mt-0.5 truncate max-w-[220px]">
                        {serviceLabel}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 truncate max-w-[200px]">
                        {booking.passengerName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px] tabular-nums">
                        {booking.passengerPhone || booking.passengerEmail || "No contact"}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-800">
                        <span
                          className={`truncate max-w-[200px] ${
                            route.isEmpty ? "text-slate-400 italic" : "font-medium"
                          }`}
                        >
                          {route.text}
                        </span>
                        {booking.flightNum && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] shrink-0">
                            {booking.flightNum}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {formatOperationalDateTime(booking.departureTime || booking.createdAt)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BookingStatusBadge status={booking.status} />
                        <span className="text-[10px] font-semibold text-slate-500">
                          {pay.label}
                        </span>
                      </div>
                    </td>

                    <td
                      className="pl-4 pr-5 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        {canConfirm && onQuickConfirm && (
                          <button
                            type="button"
                            disabled={busy}
                            title="Confirm Booking"
                            aria-label={`Confirm ${booking.bookingRef}`}
                            onClick={() => onQuickConfirm(booking)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-800 transition-colors disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" />
                            <span>Confirm</span>
                          </button>
                        )}
                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Message passenger on WhatsApp"
                            aria-label={`WhatsApp ${booking.passengerName}`}
                            className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                        {onToggleTestFlag && (
                          <button
                            type="button"
                            disabled={busy}
                            title={isTest ? "Move to Live" : "Mark as Test"}
                            aria-label={
                              isTest
                                ? `Move ${booking.bookingRef} to Live`
                                : `Mark ${booking.bookingRef} as Test`
                            }
                            onClick={() => onToggleTestFlag([booking.bookingRef], !isTest)}
                            className={`inline-flex rounded-lg p-1.5 transition-colors ${
                              isTest
                                ? "bg-amber-500/15 text-amber-700 hover:bg-amber-500/25"
                                : "text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                            }`}
                          >
                            <FlaskConical className="h-4 w-4" />
                          </button>
                        )}
                        {canRecycle && onRecycle && (
                          <button
                            type="button"
                            disabled={busy}
                            title="Delete (Move to Recycle Bin)"
                            aria-label={`Delete ${booking.bookingRef}`}
                            onClick={() => onRecycle(booking)}
                            className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
