import React from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Trash2,
  FlaskConical,
  CheckSquare,
  Square,
  MessageCircle,
  Check,
} from "lucide-react";
import type { BookingRecord } from "../../types/dashboard";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { formatOperationalDateTime, formatCurrencyINR } from "../../lib/dateUtils";
import { isQuoteEnquiry, enquiryRouteLabel, enquiryServiceDate } from "../../lib/bookingEnquiry";
import { isBookingTestRecord } from "../../api/bookings";
import {
  buildWhatsAppUrl,
  formatPaymentBadge,
  formatRouteDisplay,
  formatServiceLabel,
  formatShortRef,
} from "../../lib/formatBooking";

interface BookingsTableProps {
  bookings: BookingRecord[];
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  canRecycle?: boolean;
  onSelectBooking?: (booking: BookingRecord) => void;
  onQuickConfirm?: (booking: BookingRecord) => void;
  onRecycle?: (booking: BookingRecord) => void;
  selectedRefs?: Set<string>;
  onToggleSelect?: (bookingRef: string) => void;
  onToggleSelectAll?: () => void;
  onToggleTestFlag?: (booking: BookingRecord) => void;
  isTagging?: boolean;
}

const PAY_PILL_CLASSES: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
};

export const BookingsTable: React.FC<BookingsTableProps> = ({
  bookings,
  currentPage,
  totalPages,
  pageSize,
  totalItems,
  onPageChange,
  isLoading,
  canRecycle = false,
  onSelectBooking,
  onQuickConfirm,
  onRecycle,
  selectedRefs,
  onToggleSelect,
  onToggleSelectAll,
  onToggleTestFlag,
  isTagging = false,
}) => {
  const navigate = useNavigate();
  const startRecord = totalItems > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endRecord = Math.min(currentPage * pageSize, totalItems);
  const allSelected =
    Boolean(selectedRefs) &&
    bookings.length > 0 &&
    bookings.every((b) => selectedRefs?.has(b.bookingRef));

  return (
    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {selectedRefs && (
                <th className="pl-4 pr-2 py-3.5 w-10">
                  <button
                    type="button"
                    onClick={onToggleSelectAll}
                    aria-label="Select all bookings on page"
                    className="opacity-70 hover:opacity-100"
                  >
                    {allSelected ? (
                      <CheckSquare className="h-4 w-4 text-[#0c4a5b]" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
              )}
              <th className="px-4 py-3.5 font-semibold">Booking &amp; Service</th>
              <th className="px-4 py-3.5 font-semibold">Passenger</th>
              <th className="px-4 py-3.5 font-semibold">Route &amp; Travel Date</th>
              <th className="px-4 py-3.5 font-semibold">Amount &amp; Payment</th>
              <th className="px-4 py-3.5 font-semibold">Status</th>
              <th className="px-4 py-3.5 font-semibold text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && bookings.length === 0 ? (
              [1, 2, 3, 4, 5, 6].map((i) => (
                <tr key={i}>
                  <td colSpan={selectedRefs ? 7 : 6} className="px-4 py-3.5">
                    <div className="h-7 bg-slate-100 animate-pulse rounded-lg" />
                  </td>
                </tr>
              ))
            ) : !isLoading && bookings.length === 0 ? (
              <tr>
                <td colSpan={selectedRefs ? 7 : 6} className="px-4 py-12 text-center space-y-1">
                  <div className="text-sm font-semibold text-slate-800">No bookings found</div>
                  <div className="text-xs text-slate-500">
                    Try clearing your filters or switching between Live and Test bookings.
                  </div>
                </td>
              </tr>
            ) : (
              bookings.map((booking) => {
                const quote = isQuoteEnquiry(booking);
                const isTest = isBookingTestRecord(booking);
                const checked = selectedRefs?.has(booking.bookingRef) ?? false;
                const travelDate = quote
                  ? enquiryServiceDate(booking) ||
                    formatOperationalDateTime(booking.departureTime || booking.createdAt)
                  : formatOperationalDateTime(booking.departureTime || booking.createdAt);
                const route = quote
                  ? { text: enquiryRouteLabel(booking), isEmpty: false }
                  : formatRouteDisplay(booking.originCode, booking.destCode);
                const serviceLabel = formatServiceLabel(booking);
                const pay = formatPaymentBadge(booking);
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
                    {selectedRefs && (
                      <td
                        className="pl-4 pr-2 py-3.5"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSelect?.(booking.bookingRef);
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
                    )}

                    {/* Booking Ref & Service */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          title={booking.bookingRef}
                          className="font-mono text-xs font-semibold text-[#0c4a5b] group-hover:underline"
                        >
                          {formatShortRef(booking.bookingRef)}
                        </span>
                        {isTest && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-amber-500/15 text-amber-700 border border-amber-500/30">
                            TEST
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 font-medium mt-0.5 truncate max-w-[200px]">
                        {serviceLabel}
                      </div>
                    </td>

                    {/* Passenger */}
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{booking.passengerName}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px] tabular-nums">
                        {booking.passengerPhone || booking.passengerEmail || "No contact"}
                      </div>
                    </td>

                    {/* Flight & Route & Travel Date */}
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
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{travelDate}</div>
                    </td>

                    {/* Amount & Payment */}
                    <td className="px-4 py-3.5">
                      <div className="tabular-nums font-semibold text-slate-900">
                        {quote ? (
                          <span className="text-slate-500 font-normal italic">Quote only</span>
                        ) : (
                          formatCurrencyINR(booking.totalAmount)
                        )}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                          PAY_PILL_CLASSES[pay.tone]
                        }`}
                      >
                        {pay.label}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5">
                      <BookingStatusBadge status={booking.status} />
                    </td>

                    {/* Actions */}
                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        {canConfirm && onQuickConfirm && (
                          <button
                            type="button"
                            disabled={isTagging}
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
                            disabled={isTagging}
                            title={isTest ? "Move back to Live Bookings" : "Mark as Test Booking"}
                            aria-label={
                              isTest
                                ? `Move ${booking.bookingRef} back to Live`
                                : `Mark ${booking.bookingRef} as Test`
                            }
                            onClick={() => onToggleTestFlag(booking)}
                            className={`inline-flex rounded-lg p-1.5 transition-colors ${
                              isTest
                                ? "bg-amber-500/15 text-amber-700 hover:bg-amber-500/25"
                                : "text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                            }`}
                          >
                            <FlaskConical className="h-4 w-4" />
                          </button>
                        )}
                        {canRecycle && (
                          <button
                            type="button"
                            title="Move to Recycle Bin"
                            aria-label={`Move ${booking.bookingRef} to bin`}
                            onClick={() => onRecycle?.(booking)}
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

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/60 text-xs text-slate-600 font-medium">
        <div className="tabular-nums">
          {totalItems > 0
            ? `Showing ${startRecord}–${endRecord} of ${totalItems.toLocaleString()}`
            : "No records"}
        </div>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1 || isLoading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 border border-transparent hover:border-slate-200 disabled:opacity-30 transition-all"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 7) pageNum = i + 1;
              else if (currentPage <= 4) pageNum = i + 1;
              else if (currentPage >= totalPages - 3) pageNum = totalPages - 6 + i;
              else pageNum = currentPage - 3 + i;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  disabled={isLoading}
                  className={`min-w-[30px] h-7 rounded-lg text-xs font-semibold tabular-nums transition-all ${
                    pageNum === currentPage
                      ? "bg-[#0b1b2b] text-white shadow-xs"
                      : "text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200"
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages || isLoading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 border border-transparent hover:border-slate-200 disabled:opacity-30 transition-all"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
