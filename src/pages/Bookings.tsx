import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  fetchAdminBookings,
  recycleBooking,
  restoreBooking,
  isBookingTestRecord,
  setBookingsTestFlag,
  updateBookingStatus,
} from "../api/bookings";
import { BookingsFilters } from "../components/bookings/BookingsFilters";
import { BookingsTable } from "../components/bookings/BookingsTable";
import { RecycleBookingModal } from "../components/bookings/BookingActionModals";
import { BookingQuickDrawer } from "../components/bookings/BookingQuickDrawer";
import { ActionToast, type ToastPayload } from "../components/ui/ActionToast";
import type { BookingRecord } from "../types/dashboard";
import type { BookingListFilters, BookingStatusType } from "../types/booking";
import { AlertTriangle, ArrowUpDown, CheckCircle2, FlaskConical, RefreshCw, Trash2 } from "lucide-react";
import { isAirportMeetGreetBooking } from "../lib/formatBooking";
import { useAuth } from "../auth/useAuth";

const PAGE_SIZE = 25;

const VALID_STATUSES = new Set<string>([
  "ALL",
  "DRAFT",
  "PENDING",
  "CONFIRMED",
  "ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
]);

function parseStatusParam(raw: string | null): BookingStatusType | "ALL" {
  const upper = (raw || "ALL").toUpperCase();
  return VALID_STATUSES.has(upper) ? (upper as BookingStatusType | "ALL") : "ALL";
}

const EMPTY_FILTERS: BookingListFilters = {
  status: "ALL",
  search: "",
  serviceCategory: "ALL",
  dateFrom: "",
  dateTo: "",
};

export const Bookings: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const initialStatus = parseStatusParam(searchParams.get("status"));
  const { role } = useAuth();
  const canRecycle = role === "ADMIN" || role === "SUPER_ADMIN";

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [datasetTab, setDatasetTab] = useState<"live" | "test" | "all">("live");
  const [serviceGroupTab, setServiceGroupTab] = useState<"all" | "airport" | "other">("all");
  const [sortOrder, setSortOrder] = useState<
    "newest" | "airport_first" | "other_first" | "confirmed_first" | "pending_first"
  >("newest");
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());
  const [isTagging, setIsTagging] = useState(false);

  const [filters, setFilters] = useState<BookingListFilters>({
    ...EMPTY_FILTERS,
    search: initialQ,
    status: initialStatus,
  });
  const [debouncedSearch, setDebouncedSearch] = useState(initialQ);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [recycleTarget, setRecycleTarget] = useState<BookingRecord | null>(null);
  const [previewBooking, setPreviewBooking] = useState<BookingRecord | null>(null);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [toast, setToast] = useState<ToastPayload | null>(null);

  const showToast = useCallback(
    (
      message: string,
      opts?: { tone?: "success" | "error"; undoLabel?: string; onUndo?: () => void | Promise<void> }
    ) => {
      setToast({
        id: Date.now(),
        message,
        tone: opts?.tone || "success",
        undoLabel: opts?.undoLabel,
        onUndo: opts?.onUndo,
      });
    },
    []
  );

  useEffect(() => {
    const q = searchParams.get("q") || "";
    const statusParam = searchParams.get("status");
    setFilters((prev) => {
      const nextStatus = statusParam ? parseStatusParam(statusParam) : prev.status;
      if (prev.search === q && prev.status === nextStatus) return prev;
      return { ...prev, search: q, status: nextStatus };
    });
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const prevKeyRef = useRef("");
  const filterKey = `${filters.status}|${debouncedSearch}|${filters.serviceCategory}|${filters.dateFrom}|${filters.dateTo}`;

  useEffect(() => {
    if (prevKeyRef.current && prevKeyRef.current !== filterKey) {
      setCurrentPage(1);
    }
    prevKeyRef.current = filterKey;
  }, [filterKey]);

  const loadBookings = useCallback(
    async (page: number, nextFilters: BookingListFilters, search: string) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setError(null);

      const res = await fetchAdminBookings(
        {
          page,
          pageSize: PAGE_SIZE,
          status: nextFilters.status,
          search,
          serviceCategory: nextFilters.serviceCategory,
          dateFrom: nextFilters.dateFrom,
          dateTo: nextFilters.dateTo,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;

      if (res.error) {
        setError(
          res.error.toLowerCase().includes("session")
            ? "Your session has expired. Please sign in again."
            : "Unable to connect to operations service."
        );
      } else if (res.data) {
        setBookings(res.data.items);
        setTotal(res.data.total);
        setTotalPages(res.data.totalPages);
        setSelectedRefs(new Set());
      }

      setIsLoading(false);
    },
    []
  );

  useEffect(() => {
    loadBookings(currentPage, filters, debouncedSearch);
    return () => abortControllerRef.current?.abort();
  }, [
    currentPage,
    filters.status,
    filters.serviceCategory,
    filters.dateFrom,
    filters.dateTo,
    debouncedSearch,
    loadBookings,
  ]);

  const { visibleBookings, liveCount, testCount, airportCount, otherCount } = useMemo(() => {
    const live = bookings.filter((b) => !isBookingTestRecord(b));
    const test = bookings.filter((b) => isBookingTestRecord(b));
    const scoped = datasetTab === "live" ? [...live] : datasetTab === "test" ? [...test] : [...bookings];
    const airportList = scoped.filter((b) => isAirportMeetGreetBooking(b));
    const otherList = scoped.filter((b) => !isAirportMeetGreetBooking(b));

    const base =
      serviceGroupTab === "airport"
        ? [...airportList]
        : serviceGroupTab === "other"
          ? [...otherList]
          : [...scoped];

    const isConf = (b: BookingRecord) =>
      ["CONFIRMED", "ASSIGNED", "IN_PROGRESS"].includes((b.status || "").toUpperCase());
    const isPend = (b: BookingRecord) => (b.status || "").toUpperCase() === "PENDING";

    if (sortOrder === "airport_first") {
      base.sort((a, b) => Number(isAirportMeetGreetBooking(b)) - Number(isAirportMeetGreetBooking(a)));
    } else if (sortOrder === "other_first") {
      base.sort((a, b) => Number(isAirportMeetGreetBooking(a)) - Number(isAirportMeetGreetBooking(b)));
    } else if (sortOrder === "confirmed_first") {
      base.sort((a, b) => Number(isConf(b)) - Number(isConf(a)));
    } else if (sortOrder === "pending_first") {
      base.sort((a, b) => Number(isPend(b)) - Number(isPend(a)));
    }
    return {
      visibleBookings: base,
      liveCount: live.length,
      testCount: test.length,
      airportCount: airportList.length,
      otherCount: otherList.length,
    };
  }, [bookings, datasetTab, serviceGroupTab, sortOrder]);

  const handleQuickConfirm = async (booking: BookingRecord) => {
    if (isTagging) return;
    setIsTagging(true);
    const res = await updateBookingStatus(booking.bookingRef, "CONFIRMED", booking.version);
    setIsTagging(false);
    if (!res.success) {
      showToast(res.error || "Could not confirm booking.", { tone: "error" });
      return;
    }
    setPreviewBooking((prev) =>
      prev && prev.bookingRef === booking.bookingRef ? { ...prev, status: "CONFIRMED" } : prev
    );
    showToast(`${booking.passengerName}'s booking confirmed.`);
    await loadBookings(currentPage, filters, debouncedSearch);
  };

  const handleToggleTestFlag = async (refs: string[], isTest: boolean) => {
    if (!refs.length || isTagging) return;
    setIsTagging(true);
    const res = await setBookingsTestFlag(refs, isTest);
    setIsTagging(false);
    if (res.error) {
      showToast(res.error, { tone: "error" });
      return;
    }
    setPreviewBooking((prev) =>
      prev && refs.includes(prev.bookingRef) ? { ...prev, isTest, is_test: isTest } : prev
    );
    setSelectedRefs(new Set());
    showToast(
      isTest
        ? `Moved ${refs.length} booking${refs.length > 1 ? "s" : ""} to Test Bookings.`
        : `Moved ${refs.length} booking${refs.length > 1 ? "s" : ""} back to Live Bookings.`,
      {
        undoLabel: "Undo",
        onUndo: async () => {
          await setBookingsTestFlag(refs, !isTest);
          showToast("Reverted booking tag.");
          await loadBookings(currentPage, filters, debouncedSearch);
        },
      }
    );
    await loadBookings(currentPage, filters, debouncedSearch);
  };

  const handleBulkRecycle = async (refs: string[]) => {
    if (!refs.length || isTagging) return;
    setIsTagging(true);
    const succeeded: string[] = [];
    const failures: string[] = [];
    for (const ref of refs) {
      const res = await recycleBooking(ref);
      if (res.error) failures.push(`${ref}: ${res.error}`);
      else succeeded.push(ref);
    }
    setIsTagging(false);
    setSelectedRefs(new Set());
    if (failures.length > 0) {
      showToast(failures[0], { tone: "error" });
    } else if (succeeded.length > 0) {
      showToast(
        succeeded.length === 1
          ? `${succeeded[0]} moved to Recycle Bin.`
          : `${succeeded.length} bookings moved to Recycle Bin.`,
        {
          undoLabel: "Undo",
          onUndo: async () => {
            for (const ref of succeeded) {
              await restoreBooking(ref);
            }
            showToast(`Restored ${succeeded.length} booking${succeeded.length > 1 ? "s" : ""}.`);
            await loadBookings(currentPage, filters, debouncedSearch);
          },
        }
      );
    }
    await loadBookings(currentPage, filters, debouncedSearch);
  };

  const handleRecycle = async () => {
    if (!recycleTarget || recycleLoading) return;
    const targetRef = recycleTarget.bookingRef;
    setRecycleLoading(true);
    const res = await recycleBooking(targetRef);
    setRecycleLoading(false);
    if (res.error) {
      showToast(res.error, { tone: "error" });
      return;
    }
    setRecycleTarget(null);
    showToast(`${targetRef} moved to Recycle Bin.`, {
      undoLabel: "Undo",
      onUndo: async () => {
        const undoRes = await restoreBooking(targetRef);
        if (undoRes.error) {
          showToast(undoRes.error, { tone: "error" });
        } else {
          showToast(`${targetRef} restored.`);
          await loadBookings(currentPage, filters, debouncedSearch);
        }
      },
    });
    await loadBookings(currentPage, filters, debouncedSearch);
  };

  const toggleSelectRef = (ref: string) => {
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const allSelected =
      visibleBookings.length > 0 && visibleBookings.every((b) => selectedRefs.has(b.bookingRef));
    if (allSelected) {
      setSelectedRefs(new Set());
    } else {
      setSelectedRefs(new Set(visibleBookings.map((b) => b.bookingRef)));
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Clean Single Header + Live vs Test Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Bookings</h2>
          <p className="text-xs mt-1" style={{ color: "var(--portal-muted)" }}>
            {isLoading
              ? "Loading reservations…"
              : `${total.toLocaleString()} total record${total === 1 ? "" : "s"} · Click any row to preview, message, or confirm`}
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 rounded-xl border self-start"
          style={{
            backgroundColor: "var(--portal-surface-2)",
            borderColor: "var(--portal-border)",
          }}
          role="tablist"
        >
          {(
            [
              { id: "live", label: "Live Bookings", count: liveCount },
              { id: "test", label: "Test Bookings", count: testCount },
              { id: "all", label: "All", count: bookings.length },
            ] as const
          ).map((tab) => {
            const active = datasetTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setDatasetTab(tab.id);
                  setSelectedRefs(new Set());
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active ? "shadow-sm" : "opacity-75 hover:opacity-100"
                }`}
                style={{
                  backgroundColor: active ? "var(--portal-surface)" : "transparent",
                  color: active
                    ? tab.id === "test"
                      ? "#b45309"
                      : "var(--portal-text)"
                    : "var(--portal-muted)",
                }}
              >
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-slate-500/10">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Status Pills + Sort Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: "ALL", label: "All Statuses" },
              { value: "PENDING", label: "Needs Action (Pending)" },
              { value: "CONFIRMED", label: "Confirmed" },
              { value: "COMPLETED", label: "Completed" },
              { value: "CANCELLED", label: "Cancelled" },
            ] as const
          ).map((pill) => {
            const active = filters.status === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, status: pill.value }))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  active
                    ? "bg-[#0b1b2b] text-white border-[#0b1b2b]"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Meet & Greet / Airport Services vs Others quick switcher */}
          <div className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 bg-white text-xs shadow-xs">
            {(
              [
                { id: "all", label: "All Services", count: airportCount + otherCount },
                { id: "airport", label: "Meet & Greet / Airport", count: airportCount },
                { id: "other", label: "Other Services", count: otherCount },
              ] as const
            ).map((grp) => {
              const active = serviceGroupTab === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => {
                    setServiceGroupTab(grp.id);
                    setSelectedRefs(new Set());
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition ${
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

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Sort bookings"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="bg-transparent font-semibold text-slate-700 outline-none cursor-pointer"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="airport_first">Sort: Meet &amp; Greet / Airport First</option>
              <option value="other_first">Sort: Other Services First</option>
              <option value="confirmed_first">Sort: Confirmed First</option>
              <option value="pending_first">Sort: Pending First</option>
            </select>
          </div>
        </div>
      </div>

      <BookingsFilters
        filters={filters}
        onFiltersChange={setFilters}
        totalCount={total}
        isLoading={isLoading}
        onRefresh={() => loadBookings(currentPage, filters, debouncedSearch)}
      />

      {/* Bulk Live/Test Action Bar */}
      {selectedRefs.size > 0 && (
        <div className="rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#0b1b2b] text-white border border-[#c5a059]/35 shadow-sm">
          <div className="text-xs font-medium flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[#c5a059]/20 text-[#d4b26a] font-mono font-semibold">
              {selectedRefs.size}
            </span>
            <span>selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isTagging}
              onClick={() => handleToggleTestFlag(Array.from(selectedRefs), true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold transition disabled:opacity-50"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Mark as Test
            </button>
            <button
              type="button"
              disabled={isTagging}
              onClick={() => handleToggleTestFlag(Array.from(selectedRefs), false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold transition disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Move to Live
            </button>
            {canRecycle && (
              <button
                type="button"
                disabled={isTagging}
                onClick={() => handleBulkRecycle(Array.from(selectedRefs))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-xs font-semibold transition disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete ({selectedRefs.size})
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedRefs(new Set())}
              className="px-2.5 py-1.5 text-xs text-white/70 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="border border-rose-200 bg-rose-50 rounded-xl p-4 flex items-start gap-3 shadow-xs">
          <AlertTriangle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-semibold text-rose-800">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => loadBookings(currentPage, filters, debouncedSearch)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {!error && (
        <BookingsTable
          bookings={visibleBookings}
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={PAGE_SIZE}
          totalItems={total}
          onPageChange={(page) => {
            if (page >= 1 && page <= totalPages && page !== currentPage) {
              setCurrentPage(page);
            }
          }}
          isLoading={isLoading}
          canRecycle={canRecycle}
          onSelectBooking={setPreviewBooking}
          onQuickConfirm={handleQuickConfirm}
          onRecycle={(booking) => setRecycleTarget(booking)}
          selectedRefs={selectedRefs}
          onToggleSelect={toggleSelectRef}
          onToggleSelectAll={toggleSelectAll}
          onToggleTestFlag={(booking) =>
            handleToggleTestFlag([booking.bookingRef], !isBookingTestRecord(booking))
          }
          isTagging={isTagging}
        />
      )}

      <BookingQuickDrawer
        booking={previewBooking}
        onClose={() => setPreviewBooking(null)}
        canRecycle={canRecycle}
        busy={isTagging}
        onQuickConfirm={handleQuickConfirm}
        onToggleTestFlag={(b) => handleToggleTestFlag([b.bookingRef], !isBookingTestRecord(b))}
        onRecycle={(b) => setRecycleTarget(b)}
      />

      {recycleTarget && (
        <RecycleBookingModal
          isOpen={Boolean(recycleTarget)}
          onClose={() => setRecycleTarget(null)}
          onConfirm={handleRecycle}
          booking={recycleTarget}
          isLoading={recycleLoading}
        />
      )}

      <ActionToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
