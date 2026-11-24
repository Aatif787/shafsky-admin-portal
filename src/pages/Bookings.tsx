import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  fetchAdminBookings,
  recycleBooking,
  isBookingTestRecord,
  setBookingsTestFlag,
} from "../api/bookings";
import { BookingsFilters } from "../components/bookings/BookingsFilters";
import { BookingsTable } from "../components/bookings/BookingsTable";
import { RecycleBookingModal } from "../components/bookings/BookingActionModals";
import type { BookingRecord } from "../types/dashboard";
import type { BookingListFilters } from "../types/booking";
import { AlertTriangle, ArrowUpDown, CheckCircle2, FlaskConical, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "../auth/useAuth";

const PAGE_SIZE = 25;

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
  const { role } = useAuth();
  const canRecycle = role === "ADMIN" || role === "SUPER_ADMIN";

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [datasetTab, setDatasetTab] = useState<"live" | "test" | "all">("live");
  const [sortOrder, setSortOrder] = useState<"newest" | "confirmed_first" | "pending_first">("newest");
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());
  const [isTagging, setIsTagging] = useState(false);

  const [filters, setFilters] = useState<BookingListFilters>({
    ...EMPTY_FILTERS,
    search: initialQ,
  });
  const [debouncedSearch, setDebouncedSearch] = useState(initialQ);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [recycleTarget, setRecycleTarget] = useState<BookingRecord | null>(null);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [recycleError, setRecycleError] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get("q") || "";
    setFilters((prev) => (prev.search === q ? prev : { ...prev, search: q }));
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

  const { visibleBookings, liveCount, testCount } = useMemo(() => {
    const live = bookings.filter((b) => !isBookingTestRecord(b));
    const test = bookings.filter((b) => isBookingTestRecord(b));
    const base = datasetTab === "live" ? [...live] : datasetTab === "test" ? [...test] : [...bookings];
    const isConf = (b: BookingRecord) =>
      ["CONFIRMED", "ASSIGNED", "IN_PROGRESS"].includes((b.status || "").toUpperCase());
    const isPend = (b: BookingRecord) => (b.status || "").toUpperCase() === "PENDING";

    if (sortOrder === "confirmed_first") {
      base.sort((a, b) => Number(isConf(b)) - Number(isConf(a)));
    } else if (sortOrder === "pending_first") {
      base.sort((a, b) => Number(isPend(b)) - Number(isPend(a)));
    }
    return {
      visibleBookings: base,
      liveCount: live.length,
      testCount: test.length,
    };
  }, [bookings, datasetTab, sortOrder]);

  const handleToggleTestFlag = async (refs: string[], isTest: boolean) => {
    if (!refs.length || isTagging) return;
    setIsTagging(true);
    setRecycleError(null);
    const res = await setBookingsTestFlag(refs, isTest);
    setIsTagging(false);
    if (res.error) {
      setRecycleError(res.error);
      return;
    }
    setSelectedRefs(new Set());
    await loadBookings(currentPage, filters, debouncedSearch);
  };

  const handleBulkRecycle = async (refs: string[]) => {
    if (!refs.length || isTagging) return;
    setIsTagging(true);
    setRecycleError(null);
    const failures: string[] = [];
    for (const ref of refs) {
      const res = await recycleBooking(ref);
      if (res.error) failures.push(`${ref}: ${res.error}`);
    }
    setIsTagging(false);
    if (failures.length > 0) {
      setRecycleError(failures[0]);
    }
    setSelectedRefs(new Set());
    await loadBookings(currentPage, filters, debouncedSearch);
  };

  const handleRecycle = async () => {
    if (!recycleTarget || recycleLoading) return;
    setRecycleLoading(true);
    setRecycleError(null);
    const res = await recycleBooking(recycleTarget.bookingRef);
    setRecycleLoading(false);
    if (res.error) {
      setRecycleError(res.error);
      return;
    }
    setRecycleTarget(null);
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
      {/* Live vs Test Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Bookings</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--portal-muted)" }}>
            Real customer reservations are separated cleanly from internal test bookings.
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
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-500/10">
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
              { value: "CONFIRMED", label: "Confirmed" },
              { value: "PENDING", label: "Pending" },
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

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm">
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Sort bookings"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as any)}
            className="bg-transparent font-semibold text-slate-700 outline-none cursor-pointer"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="confirmed_first">Sort: Confirmed First</option>
            <option value="pending_first">Sort: Pending First</option>
          </select>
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
          <div className="flex items-center gap-2">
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

      {recycleError && (
        <div className="border border-rose-200 bg-rose-50 rounded-xl p-3 text-xs font-medium text-rose-800 shadow-xs">
          {recycleError}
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
          onRecycle={(booking) => {
            setRecycleError(null);
            setRecycleTarget(booking);
          }}
          selectedRefs={selectedRefs}
          onToggleSelect={toggleSelectRef}
          onToggleSelectAll={toggleSelectAll}
          onToggleTestFlag={(booking) =>
            handleToggleTestFlag([booking.bookingRef], !isBookingTestRecord(booking))
          }
          isTagging={isTagging}
        />
      )}

      {recycleTarget && (
        <RecycleBookingModal
          isOpen={Boolean(recycleTarget)}
          onClose={() => setRecycleTarget(null)}
          onConfirm={handleRecycle}
          booking={recycleTarget}
          isLoading={recycleLoading}
        />
      )}
    </div>
  );
};
