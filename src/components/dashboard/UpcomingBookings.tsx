import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Trash2,
  ArrowRight,
  FlaskConical,
  CheckSquare,
  Square,
  CheckCircle2,
  ArrowUpDown,
  MessageCircle,
  Check,
} from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { BookingStatusBadge } from "../bookings/BookingStatusBadge";
import { formatCurrencyINR, formatOperationalDateTime } from "../../lib/dateUtils";
import { isBookingTestRecord } from "../../api/bookings";
import {
  buildWhatsAppUrl,
  formatRouteDisplay,
  formatServiceLabel,
  formatShortRef,
  isAirportMeetGreetBooking,
} from "../../lib/formatBooking";

interface UpcomingBookingsProps {
  bookings: BookingRecord[];
  isLoading: boolean;
  canRecycle?: boolean;
  busy?: boolean;
  onSelectBooking?: (booking: BookingRecord) => void;
  onQuickConfirm?: (booking: BookingRecord) => void;
  onRecycle?: (booking: BookingRecord) => void;
  onBulkRecycle?: (bookings: BookingRecord[]) => void;
  onToggleTestFlag?: (refs: string[], isTest: boolean) => void;
}

export const UpcomingBookings: React.FC<UpcomingBookingsProps> = ({
  bookings,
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
  const [statusTab, setStatusTab] = useState<"ALL" | "CONFIRMED" | "PENDING">("ALL");
  const [serviceGroupTab, setServiceGroupTab] = useState<"all" | "airport" | "other">("all");
  const [sortOrder, setSortOrder] = useState<
    "newest" | "airport_first" | "other_first" | "confirmed_first" | "pending_first"
  >("newest");

  const { displayedBookings, confirmedCount, pendingCount, airportCount, otherCount } = useMemo(() => {
    const isConf = (b: BookingRecord) =>
      ["CONFIRMED", "ASSIGNED", "IN_PROGRESS"].includes((b.status || "").toUpperCase());
    const isPend = (b: BookingRecord) => (b.status || "").toUpperCase() === "PENDING";

    const cCount = bookings.filter(isConf).length;
    const pCount = bookings.filter(isPend).length;

    const statusFiltered =
      statusTab === "CONFIRMED"
        ? bookings.filter(isConf)
        : statusTab === "PENDING"
          ? bookings.filter(isPend)
          : [...bookings];

    const aCount = statusFiltered.filter((b) => isAirportMeetGreetBooking(b)).length;
    const oCount = statusFiltered.length - aCount;

    const list =
      serviceGroupTab === "airport"
        ? statusFiltered.filter((b) => isAirportMeetGreetBooking(b))
        : serviceGroupTab === "other"
          ? statusFiltered.filter((b) => !isAirportMeetGreetBooking(b))
          : [...statusFiltered];

    if (sortOrder === "airport_first") {
      list.sort((a, b) => Number(isAirportMeetGreetBooking(b)) - Number(isAirportMeetGreetBooking(a)));
    } else if (sortOrder === "other_first") {
      list.sort((a, b) => Number(isAirportMeetGreetBooking(a)) - Number(isAirportMeetGreetBooking(b)));
    } else if (sortOrder === "confirmed_first") {
      list.sort((a, b) => Number(isConf(b)) - Number(isConf(a)));
    } else if (sortOrder === "pending_first") {
      list.sort((a, b) => Number(isPend(b)) - Number(isPend(a)));
    }
    return {
      displayedBookings: list,
      confirmedCount: cCount,
      pendingCount: pCount,
      airportCount: aCount,
      otherCount: oCount,
    };
  }, [bookings, statusTab, serviceGroupTab, sortOrder]);

  useEffect(() => {
    setSelectedRefs((prev) => {
      const valid = new Set(displayedBookings.map((b) => b.bookingRef));
      const next = new Set(Array.from(prev).filter((r) => valid.has(r)));
      return next.size === prev.size ? prev : next;
    });
  }, [displayedBookings]);

  const allSelected =
    displayedBookings.length > 0 && displayedBookings.every((b) => selectedRefs.has(b.bookingRef));

  const toggleAll = () => {
    if (allSelected) setSelectedRefs(new Set());
    else setSelectedRefs(new Set(displayedBookings.map((b) => b.bookingRef)));
  };

  const toggleOne = (ref: string) => {
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  };

  const selectedItems = displayedBookings.filter((b) => selectedRefs.has(b.bookingRef));

  return (
    <section className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Recent Bookings</h3>
          <p className="text-[11px] text-slate-500">
            Filter or sort Confirmed vs. Pending bookings — click any row for quick preview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-white text-[11px]">
            {(
              [
                { id: "ALL", label: "All", count: bookings.length },
                { id: "CONFIRMED", label: "Confirmed", count: confirmedCount },
                { id: "PENDING", label: "Pending", count: pendingCount },
              ] as const
            ).map((pill) => {
              const active = statusTab === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusTab(pill.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition ${
                    active ? "bg-[#0b1b2b] text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? "text-[#d4b26a]" : "text-slate-400"
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-white text-[11px]">
            {(
              [
                { id: "all", label: "All Services", count: airportCount + otherCount },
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

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600">
            <ArrowUpDown className="h-3 w-3 text-slate-400" />
            <select
              aria-label="Sort recent bookings"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="bg-transparent font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="airport_first">Meet &amp; Greet / Airport First</option>
              <option value="other_first">Other Services First</option>
              <option value="confirmed_first">Confirmed First</option>
              <option value="pending_first">Pending First</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => navigate("/bookings")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0c4a5b] hover:underline pl-1"
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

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

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="pl-5 pr-2 py-3 w-10">
                <button
                  type="button"
                  onClick={toggleAll}
                  aria-label="Select all recent bookings"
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
              <th className="px-4 py-3 font-semibold">Route &amp; Date</th>
              <th className="px-4 py-3 font-semibold">Amount</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="pl-4 pr-5 py-3 font-semibold text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              [1, 2, 3, 4, 5].map((i) => (
                <tr key={i}>
                  <td colSpan={7} className="px-5 py-3">
                    <div className="h-7 bg-slate-100 animate-pulse rounded-lg" />
                  </td>
                </tr>
              ))
            ) : displayedBookings.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center space-y-1">
                  <div className="text-sm font-semibold text-slate-800">No bookings in this filter</div>
                  <div className="text-xs text-slate-500">
                    Try switching to All or adjusting your Live/Test view above.
                  </div>
                </td>
              </tr>
            ) : (
              displayedBookings.map((booking) => {
                const isTest = isBookingTestRecord(booking);
                const checked = selectedRefs.has(booking.bookingRef);
                const serviceLabel = formatServiceLabel(booking);
                const route = formatRouteDisplay(booking.originCode, booking.destCode);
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
                      <div className="text-[11px] text-slate-600 font-medium mt-0.5 truncate max-w-[200px]">
                        {serviceLabel}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 truncate max-w-[180px]">
                        {booking.passengerName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px] tabular-nums">
                        {booking.passengerPhone || booking.passengerEmail || "No contact"}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-800">
                        <span
                          className={`truncate max-w-[190px] ${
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

                    <td className="px-4 py-3.5 tabular-nums font-semibold text-slate-900">
                      {formatCurrencyINR(booking.totalAmount)}
                    </td>

                    <td className="px-4 py-3.5">
                      <BookingStatusBadge status={booking.status} />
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
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
