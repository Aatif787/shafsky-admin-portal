/**
 * Opening, confirming, tagging and binning a booking work the same on the
 * overview and on the bookings page, so both use this.
 */

import React, { useCallback, useState } from "react";
import {
  NO_PAYMENT_MESSAGE,
  isBookingTestRecord,
  recycleBooking,
  restoreBooking,
  setBookingsTestFlag,
  updateBookingStatus,
} from "../api/bookings";
import type { BookingRecord } from "../types/dashboard";
import { useAuth } from "../auth/useAuth";
import { useBookingBoard } from "../context/BookingBoardContext";
import { BookingQuickDrawer } from "../components/bookings/BookingQuickDrawer";
import { ConfirmBookingModal, RecycleBookingModal } from "../components/bookings/BookingActionModals";
import { ActionToast, type ToastPayload } from "../components/ui/ActionToast";

const count = (n: number) => `${n} booking${n === 1 ? "" : "s"}`;

export function useBookingActions() {
  const { can } = useAuth();
  const { bookings, refresh } = useBookingBoard();
  const canRecycle = can("bin");
  const canEdit = can("bookings_edit");

  const [opened, setOpened] = useState<BookingRecord | null>(null);
  const [confirming, setConfirming] = useState<BookingRecord | null>(null);
  const [noRecordFor, setNoRecordFor] = useState<string | null>(null);
  const [recycling, setRecycling] = useState<BookingRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastPayload | null>(null);

  const say = useCallback(
    (message: string, tone: "success" | "error" = "success", onUndo?: () => Promise<void>) =>
      setToast({ id: Date.now(), message, tone, onUndo, undoLabel: onUndo ? "Undo" : undefined }),
    []
  );

  // Show the refreshed record in the drawer, not the copy from when it was opened.
  const current = opened
    ? bookings.find((b) => b.id === opened.id) || opened
    : null;

  const confirm = async (unpaidReason?: string) => {
    if (!confirming || busy) return;
    setBusy(true);
    const res = await updateBookingStatus(
      confirming.bookingRef,
      "CONFIRMED",
      confirming.version,
      unpaidReason
    );
    setBusy(false);
    if (res.error === NO_PAYMENT_MESSAGE) {
      setNoRecordFor(confirming.bookingRef);
      return say(res.error, "error");
    }
    setConfirming(null);
    say(
      res.success
        ? `${confirming.passengerName}'s booking is confirmed.`
        : res.error || "The booking could not be confirmed.",
      res.success ? "success" : "error"
    );
    await refresh();
  };

  const setTest = async (refs: string[], isTest: boolean) => {
    if (!refs.length || busy) return;
    setBusy(true);
    const res = await setBookingsTestFlag(refs, isTest);
    setBusy(false);
    if (res.error) return say(res.error, "error");
    setOpened(null);
    say(isTest ? `${count(refs.length)} marked as test.` : `${count(refs.length)} moved back to live.`, "success", async () => {
      const undo = await setBookingsTestFlag(refs, !isTest);
      say(undo.error || "Undone.", undo.error ? "error" : "success");
      await refresh();
    });
    await refresh();
  };

  const recycle = async (refs: string[]) => {
    if (!refs.length || busy) return;
    setBusy(true);
    const done: string[] = [];
    let failure = "";
    for (const ref of refs) {
      const res = await recycleBooking(ref);
      if (res.error) failure = failure || `${ref}: ${res.error}`;
      else done.push(ref);
    }
    setBusy(false);
    setRecycling(null);
    if (failure) {
      say(`${count(done.length)} of ${refs.length} moved to the bin. ${failure}`, "error");
    } else {
      setOpened(null);
      say(`${count(done.length)} moved to the bin.`, "success", async () => {
        let undoError = "";
        for (const ref of done) {
          const res = await restoreBooking(ref);
          if (res.error) undoError = `${ref}: ${res.error}`;
        }
        say(undoError || `${count(done.length)} restored.`, undoError ? "error" : "success");
        await refresh();
      });
    }
    await refresh();
  };

  const layer: React.ReactNode = (
    <>
      <BookingQuickDrawer
        booking={current}
        onClose={() => setOpened(null)}
        canRecycle={canRecycle}
        busy={busy}
        onChanged={canEdit ? refresh : undefined}
        onQuickConfirm={canEdit ? setConfirming : undefined}
        onToggleTestFlag={canEdit ? (b) => setTest([b.bookingRef], !isBookingTestRecord(b)) : undefined}
        onRecycle={setRecycling}
      />
      {confirming && (
        <ConfirmBookingModal
          isOpen
          onClose={() => setConfirming(null)}
          onConfirm={confirm}
          noPaymentRecord={noRecordFor === confirming.bookingRef}
          booking={confirming}
          isLoading={busy}
        />
      )}
      {recycling && (
        <RecycleBookingModal
          isOpen
          onClose={() => setRecycling(null)}
          onConfirm={() => recycle([recycling.bookingRef])}
          booking={recycling}
          isLoading={busy}
        />
      )}
      <ActionToast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );

  return { open: setOpened, setTest, recycle, busy, canRecycle, canEdit, layer };
}
