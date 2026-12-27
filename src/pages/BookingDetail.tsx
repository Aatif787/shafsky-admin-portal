import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import {
  NO_PAYMENT_MESSAGE,
  fetchBookingDetail,
  updateBookingStatus,
  cancelBooking,
  syncBookingPayment,
  retryBookingNotifications,
  recycleBooking,
} from "../api/bookings";
import type { BookingRecord } from "../types/dashboard";
import type { BookingStatusType } from "../types/booking";
import { BookingActionBar } from "../components/bookings/BookingActionBar";
import {
  ConfirmBookingModal,
  CancelBookingModal,
  AdvanceStatusModal,
  SyncPaymentModal,
  RecycleBookingModal,
} from "../components/bookings/BookingActionModals";
import { PaymentLinkCard } from "../components/bookings/PaymentLinkCard";
import { PaymentOperationsSection } from "../components/bookings/PaymentOperationsSection";
import { NotificationsSection } from "../components/bookings/NotificationsSection";
import { WhoHasSeen } from "../components/bookings/WhoHasSeen";
import {
  CustomerSection,
  FlightSection,
  ServiceSection,
  NotesSection,
  MetadataSection,
  OverviewSection,
  EnquirySection,
  FinancialSection,
} from "../components/bookings/BookingDetailSections";
import { BookingStatusBadge } from "../components/bookings/BookingStatusBadge";
import { PaymentPill } from "../components/bookings/PaymentPill";
import { FlightCheck } from "../components/bookings/FlightCheck";
import { useBookingBoard } from "../context/BookingBoardContext";
import {
  checkReason,
  formatServiceDay,
  formatServiceTime,
  getPassengers,
} from "../lib/bookingBoard";
import { isQuoteEnquiry, enquiryRouteLabel, enquiryServiceDate } from "../lib/bookingEnquiry";
import { useAuth } from "../auth/useAuth";
import { RecordHistory } from "../components/staff/ActivityList";

export const BookingDetail: React.FC = () => {
  const { bookingRef } = useParams<{ bookingRef: string }>();
  const navigate = useNavigate();
  const { can } = useAuth();
  const { refresh: refreshBoard, viewOf, paidTwins } = useBookingBoard();
  const canRecycle = can("bin");
  const canEdit = can("bookings_edit");

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  const [noPaymentRecord, setNoPaymentRecord] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [advanceTarget, setAdvanceTarget] = useState<BookingStatusType | null>(null);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showRecycleModal, setShowRecycleModal] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRetryingNotices, setIsRetryingNotices] = useState(false);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadDetail = useCallback(async (silent = false) => {
    if (!bookingRef) return;
    if (!silent) {
      setIsLoading(true);
      setError(null);
    }

    const res = await fetchBookingDetail(bookingRef);
    if (!isMountedRef.current) return;

    if (res.error) {
      setError(res.error);
      if (!silent) setBooking(null);
    } else {
      setBooking(res.data);
      setIsConflict(false);
    }

    if (!silent) setIsLoading(false);
  }, [bookingRef]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const clearBanners = () => {
    setActionSuccess(null);
    setActionError(null);
  };

  const handleConfirmBooking = async (unpaidReason?: string) => {
    if (!booking || actionLoading) return;
    clearBanners();
    setActionLoading(true);
    const res = await updateBookingStatus(
      booking.bookingRef,
      "CONFIRMED",
      booking.version,
      unpaidReason
    );
    if (!isMountedRef.current) return;
    setActionLoading(false);
    if (res.error === NO_PAYMENT_MESSAGE) {
      setNoPaymentRecord(true);
      return;
    }
    setShowConfirmModal(false);
    if (res.isConcurrencyConflict) {
      setIsConflict(true);
      setActionError(res.error);
      await loadDetail(true);
      return;
    }
    if (res.error) setActionError(res.error);
    else {
      setActionSuccess(`Booking ${booking.bookingRef} was confirmed.`);
      await loadDetail(true);
      refreshBoard();
    }
  };

  const handleCancelBooking = async () => {
    if (!booking || actionLoading) return;
    clearBanners();
    setActionLoading(true);
    const res = await cancelBooking(booking.bookingRef, booking.version);
    if (!isMountedRef.current) return;
    setActionLoading(false);
    setShowCancelModal(false);
    if (res.isConcurrencyConflict) {
      setIsConflict(true);
      setActionError(res.error);
      await loadDetail(true);
      return;
    }
    if (res.error) setActionError(res.error);
    else {
      setActionSuccess(`Booking ${booking.bookingRef} has been cancelled.`);
      await loadDetail(true);
      refreshBoard();
    }
  };

  const handleAdvanceStatus = async () => {
    if (!booking || !advanceTarget || actionLoading) return;
    clearBanners();
    setActionLoading(true);
    const res = await updateBookingStatus(booking.bookingRef, advanceTarget, booking.version);
    if (!isMountedRef.current) return;
    setActionLoading(false);
    setAdvanceTarget(null);
    if (res.isConcurrencyConflict) {
      setIsConflict(true);
      setActionError(res.error);
      await loadDetail(true);
      return;
    }
    if (res.error) setActionError(res.error);
    else {
      setActionSuccess(`Booking ${booking.bookingRef} updated to ${advanceTarget}.`);
      await loadDetail(true);
      refreshBoard();
    }
  };

  const handleSyncPayment = async () => {
    if (!booking || isSyncing) return;
    clearBanners();
    setIsSyncing(true);
    const res = await syncBookingPayment(booking.bookingRef);
    if (!isMountedRef.current) return;
    setIsSyncing(false);
    setShowSyncModal(false);
    if (res.error) setActionError(res.error);
    else if (res.data) {
      setActionSuccess(
        res.data.message ||
          (res.data.status === "CONFIRMED"
            ? "Payment verified on Razorpay. Booking confirmed."
            : `Gateway reconciliation complete. Status: ${res.data.status}`)
      );
      await loadDetail(true);
      refreshBoard();
    }
  };

  const handleRetryNotifications = async () => {
    if (!booking || isRetryingNotices) return;
    clearBanners();
    setIsRetryingNotices(true);
    const res = await retryBookingNotifications(booking.bookingRef);
    if (!isMountedRef.current) return;
    setIsRetryingNotices(false);
    if (res.error) setActionError(res.error);
    else {
      setActionSuccess(res.data?.message || `Notifications queued for ${booking.bookingRef}.`);
      await loadDetail(true);
      refreshBoard();
    }
  };

  const handleRecycle = async () => {
    if (!booking || actionLoading) return;
    clearBanners();
    setActionLoading(true);
    const res = await recycleBooking(booking.bookingRef);
    if (!isMountedRef.current) return;
    setActionLoading(false);
    setShowRecycleModal(false);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    refreshBoard();
    navigate("/bookings/bin");
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(booking ? `/bookings?view=${viewOf(booking)}` : "/bookings")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-lime-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Bookings</span>
        </button>
        <div className="grid grid-cols-1 lg:grid-cols-10 gap-4">
          <div className="lg:col-span-7 h-64 bg-white border border-slate-200 rounded-xl shadow-xs animate-pulse" />
          <div className="lg:col-span-3 h-64 bg-white border border-slate-200 rounded-xl shadow-xs animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(booking ? `/bookings?view=${viewOf(booking)}` : "/bookings")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-lime-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Bookings</span>
        </button>
        <div className="border border-rose-200 bg-white rounded-2xl p-8 text-center space-y-4 shadow-sm max-w-md mx-auto">
          <AlertTriangle className="h-8 w-8 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Unable to load this booking.</h2>
          <p className="text-xs text-slate-500">{error || "Record not found"}</p>
          <button
            type="button"
            onClick={() => loadDetail()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 rounded-lg shadow-xs transition-all"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const quoteOnly = isQuoteEnquiry(booking);
  const subtitleDate = quoteOnly
    ? enquiryServiceDate(booking)
    : [formatServiceDay(booking), formatServiceTime(booking)].filter(Boolean).join(", ");

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(booking ? `/bookings?view=${viewOf(booking)}` : "/bookings")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-lime-700 transition-colors mb-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Bookings
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold font-mono text-slate-900">{booking.bookingRef}</h1>
            <BookingStatusBadge status={booking.status} size="md" />
            {quoteOnly ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                Quote enquiry
              </span>
            ) : (
              <PaymentPill booking={booking} />
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-medium">
            {getPassengers(booking).map((p) => p.name).join(", ")}
            {quoteOnly
              ? ` · ${enquiryRouteLabel(booking)}`
              : booking.flightNum
                ? ` · ${booking.flightNum}`
                : ""}
            {subtitleDate ? ` · ${subtitleDate}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadDetail(true)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:text-slate-900 transition-all"
        >
          <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
          Refresh
        </button>
      </div>

      {actionSuccess && (
        <div className="border border-lime-200 bg-lime-50 rounded-xl px-4 py-3 flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-lime-600" />
            <p className="text-xs font-semibold text-lime-900">{actionSuccess}</p>
          </div>
          <button type="button" onClick={() => setActionSuccess(null)} className="text-lime-600 hover:text-lime-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="border border-rose-200 bg-rose-50 rounded-xl px-4 py-3 flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-rose-900">{actionError}</p>
              {isConflict && (
                <button type="button" onClick={() => loadDetail()} className="mt-1 text-xs text-rose-700 underline font-semibold">
                  Reload latest record
                </button>
              )}
            </div>
          </div>
          <button type="button" onClick={() => setActionError(null)} className="text-rose-600 hover:text-rose-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {paidTwins.has(booking.bookingRef) && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-medium text-emerald-900">
          Duplicate. The same guest paid in booking{" "}
          <Link to={`/bookings/${paidTwins.get(booking.bookingRef)}`} className="underline">
            {paidTwins.get(booking.bookingRef)}
          </Link>
          .
        </div>
      )}

      {checkReason(booking) && (
        <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-[13px] font-medium text-orange-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {checkReason(booking)}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-10 gap-5">
        <div className="lg:col-span-7 space-y-5">
          <CustomerSection booking={booking} />
          <OverviewSection booking={booking} />
          {quoteOnly ? (
            <EnquirySection booking={booking} />
          ) : (
            <FlightSection booking={booking} />
          )}
          <ServiceSection booking={booking} />
          <NotificationsSection
            booking={booking}
            onRetryNotifications={canEdit ? handleRetryNotifications : undefined}
            isRetrying={isRetryingNotices}
          />
          <NotesSection booking={booking} />
          <MetadataSection booking={booking} />
          {can("super") && <RecordHistory target={booking.bookingRef} version={booking.version} />}
        </div>

        <div className="lg:col-span-3 space-y-5">
          {canEdit && (
            <FlightCheck
              booking={booking}
              onDone={async () => {
                await loadDetail(true);
                refreshBoard();
              }}
            />
          )}
          {can("bookings_create") && !quoteOnly && ["PENDING", "PENDING_VERIFICATION"].includes(booking.status) && (
            <PaymentLinkCard
              booking={booking}
              onPaid={async () => {
                await loadDetail(true);
                refreshBoard();
              }}
            />
          )}
          <WhoHasSeen bookingRef={booking.bookingRef} />
          {!can("money") ? null : quoteOnly ? (
            <FinancialSection booking={booking} />
          ) : (
            <PaymentOperationsSection
              booking={booking}
              onOpenSync={() => {
                clearBanners();
                setShowSyncModal(true);
              }}
              isSyncing={isSyncing}
            />
          )}
          <BookingActionBar
            booking={booking}
            quoteOnly={quoteOnly}
            onOpenConfirm={() => {
              clearBanners();
              setShowConfirmModal(true);
            }}
            onOpenCancel={() => {
              clearBanners();
              setShowCancelModal(true);
            }}
            onOpenAdvance={(target) => {
              clearBanners();
              setAdvanceTarget(target);
            }}
            onOpenRecycle={() => {
              clearBanners();
              setShowRecycleModal(true);
            }}
            canRecycle={canRecycle}
            canEdit={canEdit}
            isLoading={actionLoading}
          />
        </div>
      </div>

      <ConfirmBookingModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={handleConfirmBooking}
        noPaymentRecord={noPaymentRecord}
        booking={booking}
        isLoading={actionLoading}
      />
      <CancelBookingModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleCancelBooking}
        booking={booking}
        isLoading={actionLoading}
      />
      {advanceTarget && (
        <AdvanceStatusModal
          isOpen={Boolean(advanceTarget)}
          onClose={() => setAdvanceTarget(null)}
          onConfirm={handleAdvanceStatus}
          booking={booking}
          targetStatus={advanceTarget}
          isLoading={actionLoading}
        />
      )}
      <SyncPaymentModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        onConfirm={handleSyncPayment}
        bookingRef={booking.bookingRef}
        gateway={
          booking.metadataJson?.payment_gateway === "ICICI" ||
          String(booking.metadataJson?.channel || "").toLowerCase().includes("icici") ||
          (booking.metadataJson?.order_id && !String(booking.metadataJson?.order_id).startsWith("order_") && !String(booking.metadataJson?.order_id).startsWith("plink_"))
            ? "ICICI Bank"
            : "Razorpay"
        }
        isLoading={isSyncing}
      />
      <RecycleBookingModal
        isOpen={showRecycleModal}
        onClose={() => setShowRecycleModal(false)}
        onConfirm={handleRecycle}
        booking={booking}
        isLoading={actionLoading}
      />
    </div>
  );
};
