import React, { useState, useEffect, useCallback, useMemo } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { fetchDashboardData } from "../api/dashboard";
import {
  fetchRecycleBin,
  recycleBooking,
  restoreBooking,
  purgeBooking,
  isBookingTestRecord,
  setBookingsTestFlag,
} from "../api/bookings";
import type { DashboardData, BookingRecord } from "../types/dashboard";
import { DashboardHeader } from "../components/dashboard/DashboardHeader";
import { SummaryCards } from "../components/dashboard/SummaryCards";
import { AttentionPanel } from "../components/dashboard/AttentionPanel";
import { UpcomingBookings } from "../components/dashboard/UpcomingBookings";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { DashboardRecyclePanel } from "../components/dashboard/DashboardRecyclePanel";
import { RecycleBookingModal, PurgeBookingModal } from "../components/bookings/BookingActionModals";
import { useAuth } from "../auth/useAuth";

export const Dashboard: React.FC = () => {
  const { role } = useAuth();
  const canManageBin = role === "ADMIN" || role === "SUPER_ADMIN";
  const isSuperAdmin = role === "SUPER_ADMIN";

  const [data, setData] = useState<DashboardData | null>(null);
  const [scope, setScope] = useState<"live" | "all">("live");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [binItems, setBinItems] = useState<BookingRecord[]>([]);
  const [binTotal, setBinTotal] = useState(0);
  const [binLoading, setBinLoading] = useState(false);
  const [binBusyRef, setBinBusyRef] = useState<string | null>(null);
  const [binNotice, setBinNotice] = useState<string | null>(null);
  const [binError, setBinError] = useState<string | null>(null);
  const [recycleTarget, setRecycleTarget] = useState<BookingRecord | null>(null);
  const [purgeTargets, setPurgeTargets] = useState<BookingRecord[]>([]);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const loadBin = useCallback(async () => {
    if (!canManageBin) return;
    setBinLoading(true);
    const res = await fetchRecycleBin({ page: 1, pageSize: 8 });
    if (res.error) {
      setBinError(res.error);
    } else if (res.data) {
      setBinItems(res.data.items);
      setBinTotal(res.data.total);
      setBinError(null);
    }
    setBinLoading(false);
  }, [canManageBin]);

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    setError(null);
    const result = await fetchDashboardData();
    if (result.error && !result.data) {
      setError("Unable to connect to operations service.");
    } else if (result.data) {
      setData(result.data);
      setError(null);
    }
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    loadData();
    loadBin();
  }, [loadData, loadBin]);

  useEffect(() => {
    const interval = setInterval(() => {
      loadData();
      loadBin();
    }, 60000);
    return () => clearInterval(interval);
  }, [loadData, loadBin]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        loadData();
        loadBin();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadData, loadBin]);

  const { visibleAttention, visibleRecent, testHiddenCount } = useMemo(() => {
    const att = data?.attentionItems || [];
    const rec = data?.recentBookings || [];
    const uniqueTestRefs = new Set(
      [...att, ...rec].filter((b) => isBookingTestRecord(b)).map((b) => b.bookingRef)
    );
    return {
      visibleAttention: scope === "live" ? att.filter((b) => !isBookingTestRecord(b)) : att,
      visibleRecent: scope === "live" ? rec.filter((b) => !isBookingTestRecord(b)) : rec,
      testHiddenCount: uniqueTestRefs.size,
    };
  }, [data, scope]);

  const handleRecycle = async () => {
    if (!recycleTarget || recycleLoading) return;
    setRecycleLoading(true);
    setBinError(null);
    const res = await recycleBooking(recycleTarget.bookingRef);
    setRecycleLoading(false);
    if (res.error) {
      setBinError(res.error);
      return;
    }
    setBinNotice(`${recycleTarget.bookingRef} moved to Recycle Bin.`);
    setRecycleTarget(null);
    await Promise.all([loadData(true), loadBin()]);
  };

  const handleBulkRecycle = async (targets: BookingRecord[]) => {
    if (!targets.length || bulkBusy) return;
    setBulkBusy(true);
    setBinNotice(null);
    setBinError(null);
    const failures: string[] = [];
    for (const b of targets) {
      const res = await recycleBooking(b.bookingRef);
      if (res.error) failures.push(`${b.bookingRef}: ${res.error}`);
    }
    setBulkBusy(false);
    if (failures.length > 0) {
      setBinError(
        `Deleted ${targets.length - failures.length} of ${targets.length}. ${failures[0]}`
      );
    } else {
      setBinNotice(
        targets.length === 1
          ? `${targets[0].bookingRef} moved to Recycle Bin.`
          : `${targets.length} bookings moved to Recycle Bin.`
      );
    }
    await Promise.all([loadData(true), loadBin()]);
  };

  const handleToggleTestFlag = async (refs: string[], isTest: boolean) => {
    if (!refs.length || bulkBusy) return;
    setBulkBusy(true);
    setBinNotice(null);
    setBinError(null);
    const res = await setBookingsTestFlag(refs, isTest);
    setBulkBusy(false);
    if (res.error) {
      setBinError(res.error);
      return;
    }
    setBinNotice(
      isTest
        ? `Moved ${refs.length} booking${refs.length > 1 ? "s" : ""} to Test Bookings.`
        : `Moved ${refs.length} booking${refs.length > 1 ? "s" : ""} back to Live Bookings.`
    );
    await loadData(true);
  };

  const handleRestore = async (booking: BookingRecord) => {
    setBinBusyRef(booking.bookingRef);
    setBinNotice(null);
    setBinError(null);
    const res = await restoreBooking(booking.bookingRef);
    setBinBusyRef(null);
    if (res.error) {
      setBinError(res.error);
      return;
    }
    setBinNotice(`${booking.bookingRef} restored to live bookings.`);
    await Promise.all([loadData(true), loadBin()]);
  };

  const handlePurge = async () => {
    if (purgeTargets.length === 0) return;
    setBulkBusy(true);
    setBinNotice(null);
    setBinError(null);
    const refs = purgeTargets.map((b) => b.bookingRef);
    const failures: string[] = [];
    for (const booking of purgeTargets) {
      setBinBusyRef(booking.bookingRef);
      const res = await purgeBooking(booking.bookingRef);
      if (res.error) failures.push(`${booking.bookingRef}: ${res.error}`);
    }
    setBinBusyRef(null);
    setBulkBusy(false);
    setPurgeTargets([]);
    if (failures.length > 0) {
      setBinError(
        failures.length === refs.length
          ? failures[0]
          : `Deleted ${refs.length - failures.length} of ${refs.length}. ${failures[0]}`
      );
    } else {
      setBinNotice(
        refs.length === 1
          ? `${refs[0]} was permanently deleted.`
          : `${refs.length} bookings were permanently deleted.`
      );
    }
    await Promise.all([loadData(true), loadBin()]);
  };

  if (error && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="max-w-md w-full border border-slate-200 bg-white rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Unable to connect to operations service.</h2>
          <p className="text-xs text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              loadData(true);
              loadBin();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-all"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <DashboardHeader
        lastUpdated={data?.lastUpdated}
        isRefreshing={isRefreshing}
        scope={scope}
        onScopeChange={setScope}
        testHiddenCount={testHiddenCount}
        onRefresh={() => {
          loadData(true);
          loadBin();
        }}
      />

      <SummaryCards
        metrics={data?.metrics}
        isLoading={isLoading}
        binCount={canManageBin ? binTotal : null}
      />

      {canManageBin && binNotice && (
        <div className="border border-emerald-200 bg-emerald-50 rounded-xl px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center justify-between">
          <span>{binNotice}</span>
          <button onClick={() => setBinNotice(null)} className="text-emerald-600 hover:text-emerald-900">
            ✕
          </button>
        </div>
      )}

      {canManageBin && binError && (
        <div className="border border-rose-200 bg-rose-50 rounded-xl px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between">
          <span>{binError}</span>
          <button onClick={() => setBinError(null)} className="text-rose-600 hover:text-rose-900">
            ✕
          </button>
        </div>
      )}

      <AttentionPanel
        items={visibleAttention}
        isLoading={isLoading}
        canRecycle={canManageBin}
        busy={bulkBusy}
        onRecycle={(booking) => {
          setBinError(null);
          setRecycleTarget(booking);
        }}
        onBulkRecycle={handleBulkRecycle}
        onToggleTestFlag={handleToggleTestFlag}
      />

      <UpcomingBookings
        bookings={visibleRecent}
        isLoading={isLoading}
        canRecycle={canManageBin}
        busy={bulkBusy}
        onRecycle={(booking) => {
          setBinError(null);
          setRecycleTarget(booking);
        }}
        onBulkRecycle={handleBulkRecycle}
        onToggleTestFlag={handleToggleTestFlag}
      />

      {canManageBin && (
        <DashboardRecyclePanel
          items={binItems}
          total={binTotal}
          isLoading={binLoading}
          isSuperAdmin={isSuperAdmin}
          busyRef={binBusyRef}
          bulkBusy={bulkBusy}
          onRestore={handleRestore}
          onPurge={(booking) => setPurgeTargets([booking])}
          onPurgeSelected={(bookings) => setPurgeTargets(bookings)}
        />
      )}

      <RecentActivity logs={data?.auditLogs || []} isLoading={isLoading} />

      {recycleTarget && (
        <RecycleBookingModal
          isOpen={Boolean(recycleTarget)}
          onClose={() => setRecycleTarget(null)}
          onConfirm={handleRecycle}
          booking={recycleTarget}
          isLoading={recycleLoading}
        />
      )}
      {purgeTargets.length > 0 && (
        <PurgeBookingModal
          isOpen={purgeTargets.length > 0}
          onClose={() => !bulkBusy && setPurgeTargets([])}
          onConfirm={handlePurge}
          booking={purgeTargets[0]}
          bulkCount={purgeTargets.length}
          isLoading={bulkBusy}
        />
      )}
    </div>
  );
};
