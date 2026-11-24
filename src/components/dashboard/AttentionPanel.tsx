import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckSquare,
  Square,
  Trash2,
  FlaskConical,
  CheckCircle2,
} from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { BookingStatusBadge } from "../bookings/BookingStatusBadge";
import { formatOperationalDateTime } from "../../lib/dateUtils";
import { isBookingTestRecord } from "../../api/bookings";

interface AttentionPanelProps {
  items: BookingRecord[];
  isLoading: boolean;
  canRecycle?: boolean;
  busy?: boolean;
  onRecycle?: (booking: BookingRecord) => void;
  onBulkRecycle?: (bookings: BookingRecord[]) => void;
  onToggleTestFlag?: (refs: string[], isTest: boolean) => void;
}

export const AttentionPanel: React.FC<AttentionPanelProps> = ({
  items,
  isLoading,
  canRecycle = false,
  busy = false,
  onRecycle,
  onBulkRecycle,
  onToggleTestFlag,
}) => {
  const navigate = useNavigate();
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());

  useEffect(() => {
    setSelectedRefs((prev) => {
      const valid = new Set(items.map((i) => i.bookingRef));
      const next = new Set(Array.from(prev).filter((r) => valid.has(r)));
      return next.size === prev.size ? prev : next;
    });
  }, [items]);

  const allSelected = items.length > 0 && items.every((i) => selectedRefs.has(i.bookingRef));

  const toggleAll = () => {
    if (allSelected) setSelectedRefs(new Set());
    else setSelectedRefs(new Set(items.map((i) => i.bookingRef)));
  };

  const toggleOne = (ref: string) => {
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  };

  const selectedItems = items.filter((i) => selectedRefs.has(i.bookingRef));

  return (
    <section className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <span className="h-7 w-7 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center">
            <AlertCircle className="h-4 w-4 text-amber-700" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Action Required</h3>
            <p className="text-[11px] text-slate-500">
              Pending reservations awaiting confirmation or review
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 font-mono">
          {items.length} {items.length === 1 ? "booking" : "bookings"}
        </span>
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
      ) : items.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-500 font-medium">
          All live bookings are up to date. Nothing requires immediate action.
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
                <th className="px-4 py-3 font-semibold">Booking & Service</th>
                <th className="px-4 py-3 font-semibold">Passenger</th>
                <th className="px-4 py-3 font-semibold">Flight & Travel</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="pl-4 pr-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((booking) => {
                const isTest = isBookingTestRecord(booking);
                const checked = selectedRefs.has(booking.bookingRef);
                const pay = (booking.metadataJson?.payment_status || "").toUpperCase();
                const serviceLabel =
                  booking.metadataJson?.package ||
                  booking.serviceCategory ||
                  booking.serviceType ||
                  "—";

                return (
                  <tr
                    key={booking.id}
                    onClick={() => navigate(`/bookings/${booking.bookingRef}`)}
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
                        <span className="font-mono text-xs font-semibold text-[#0c4a5b] group-hover:underline">
                          {booking.bookingRef}
                        </span>
                        {isTest && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 border border-amber-500/30">
                            TEST
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[220px]">
                        {serviceLabel}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 truncate max-w-[200px]">
                        {booking.passengerName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                        {booking.passengerPhone || booking.passengerEmail}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 font-mono text-xs text-slate-800">
                        <span className="truncate max-w-[180px]">
                          {booking.originCode || "—"} → {booking.destCode || "—"}
                        </span>
                        {booking.flightNum && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                            {booking.flightNum}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatOperationalDateTime(booking.departureTime || booking.createdAt)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <BookingStatusBadge status={booking.status} />
                        {pay && (
                          <span className="text-[10px] font-semibold uppercase text-slate-500">
                            {pay}
                          </span>
                        )}
                      </div>
                    </td>

                    <td
                      className="pl-4 pr-5 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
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
