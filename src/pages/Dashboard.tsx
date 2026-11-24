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
  updateBookingStatus,
} from "../api/bookings";
import type { DashboardData, BookingRecord } from "../types/dashboard";
import { DashboardHeader } from "../components/dashboard/DashboardHeader";
import { SummaryCards } from "../components/dashboard/SummaryCards";
import { AttentionPanel } from "../components/dashboard/AttentionPanel";
import { UpcomingBookings } from "../components/dashboard/UpcomingBookings";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { DashboardRecyclePanel } from "../components/dashboard/DashboardRecyclePanel";
import { RecycleBookingModal, PurgeBookingModal } from "../components/bookings/BookingActionModals";
import { BookingQuickDrawer } from "../components/bookings/BookingQuickDrawer";
import { ActionToast, type ToastPayload } from "../components/ui/ActionToast";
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
  const [recycleTarget, setRecycleTarget] = useState<BookingRecord | null>(null);
  const [purgeTargets, setPurgeTargets] = useState<BookingRecord[]>([]);
  const [previewBooking, setPreviewBooking] = useState<BookingRecord | null>(null);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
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

  const loadBin = useCallback(async () => {
    if (!canManageBin) return;
    setBinLoading(true);
    const res = await fetchRecycleBin({ page: 1, pageSize: 8 });
    if (res.data) {
      setBinItems(res.data.items);
      setBinTotal(res.data.total);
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

  const handleQuickConfirm = async (booking: BookingRecord) => {
    if (bulkBusy) return;
    setBulkBusy(true);
    const res = await updateBookingStatus(booking.bookingRef, "CONFIRMED", booking.version);
    setBulkBusy(false);
    if (!res.success) {
      showToast(res.error || "Could not confirm booking.", { tone: "error" });
      return;
    }
    setPreviewBooking((prev) =>
      prev && prev.bookingRef === booking.bookingRef ? { ...prev, status: "CONFIRMED" } : prev
    );
    showToast(`${booking.passengerName}'s booking confirmed.`);
    await loadData(true);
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
          await Promise.all([loadData(true), loadBin()]);
        }
      },
    });
    await Promise.all([loadData(true), loadBin()]);
  };

  const handleBulkRecycle = async (targets: BookingRecord[]) => {
    if (!targets.length || bulkBusy) return;
    setBulkBusy(true);
    const succeeded: string[] = [];
    const failures: string[] = [];
    for (const b of targets) {
      const res = await recycleBooking(b.bookingRef);
      if (res.error) failures.push(`${b.bookingRef}: ${res.error}`);
      else succeeded.push(b.bookingRef);
    }
    setBulkBusy(false);
    if (failures.length > 0) {
      showToast(
        `Moved ${succeeded.length} of ${targets.length}. ${failures[0]}`,
        { tone: "error" }
      );
    } else {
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
            await Promise.all([loadData(true), loadBin()]);
          },
        }
      );
    }
    await Promise.all([loadData(true), loadBin()]);
  };

  const handleToggleTestFlag = async (refs: string[], isTest: boolean) => {
    if (!refs.length || bulkBusy) return;
    setBulkBusy(true);
    const res = await setBookingsTestFlag(refs, isTest);
    setBulkBusy(false);
    if (res.error) {
      showToast(res.error, { tone: "error" });
      return;
    }
    setPreviewBooking((prev) =>
      prev && refs.includes(prev.bookingRef) ? { ...prev, isTest, is_test: isTest } : prev
    );
    showToast(
      isTest
        ? `Moved ${refs.length} booking${refs.length > 1 ? "s" : ""} to Test Bookings.`
        : `Moved ${refs.length} booking${refs.length > 1 ? "s" : ""} back to Live Bookings.`,
      {
        undoLabel: "Undo",
        onUndo: async () => {
          await setBookingsTestFlag(refs, !isTest);
          showToast("Reverted booking tag.");
          await loadData(true);
        },
      }
    );
    await loadData(true);
  };

  const handleRestore = async (booking: BookingRecord) => {
    setBinBusyRef(booking.bookingRef);
    const res = await restoreBooking(booking.bookingRef);
    setBinBusyRef(null);
    if (res.error) {
      showToast(res.error, { tone: "error" });
      return;
    }
    showToast(`${booking.bookingRef} restored to live bookings.`);
    await Promise.all([loadData(true), loadBin()]);
  };

  const handlePurge = async () => {
    if (purgeTargets.length === 0) return;
    setBulkBusy(true);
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
      showToast(
        failures.length === refs.length
          ? failures[0]
          : `Deleted ${refs.length - failures.length} of ${refs.length}. ${failures[0]}`,
        { tone: "error" }
      );
    } else {
      showToast(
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

      <AttentionPanel
        items={visibleAttention}
        isLoading={isLoading}
        canRecycle={canManageBin}
        busy={bulkBusy}
        onSelectBooking={setPreviewBooking}
        onQuickConfirm={handleQuickConfirm}
        onRecycle={(booking) => setRecycleTarget(booking)}
        onBulkRecycle={handleBulkRecycle}
        onToggleTestFlag={handleToggleTestFlag}
      />

      <UpcomingBookings
        bookings={visibleRecent}
        isLoading={isLoading}
        canRecycle={canManageBin}
        busy={bulkBusy}
        onSelectBooking={setPreviewBooking}
        onQuickConfirm={handleQuickConfirm}
        onRecycle={(booking) => setRecycleTarget(booking)}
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

      <BookingQuickDrawer
        booking={previewBooking}
        onClose={() => setPreviewBooking(null)}
        canRecycle={canManageBin}
        busy={bulkBusy}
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

      <ActionToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
