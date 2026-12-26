/** The payment link of one booking: make it, send it, check it, close it. */

import React, { useCallback, useEffect, useState } from "react";
import {
  cancelBookingLink,
  checkBookingLink,
  getBookingLink,
  makeBookingLink,
  type BookingLink,
} from "../../api/newBooking";
import type { BookingRecord } from "../../types/dashboard";
import { formatCurrencyINR } from "../../lib/dateUtils";
import { formatServiceDay, formatServiceTime, serviceAirport } from "../../lib/bookingBoard";
import { bookedServices, formatServiceLabel } from "../../lib/formatBooking";
import { Problem, primaryButton, quietButton } from "../staff/parts";
import { ShareLink } from "./ShareLink";

export function bookingMessage(booking: BookingRecord, amount: number): string {
  const when = [formatServiceDay(booking), formatServiceTime(booking)].filter(Boolean).join(", ");
  return [
    `Hello ${booking.passengerName},`,
    "",
    `Your Shafsky Aviation booking ${booking.bookingRef}`,
    [formatServiceLabel(booking), bookedServices(booking).length > 1 ? null : serviceAirport(booking), booking.flightNum].filter(Boolean).join(", "),
    when,
    `Amount: ${formatCurrencyINR(amount)}`,
  ].join("\n");
}

export const PaymentLinkCard: React.FC<{
  booking: BookingRecord;
  /** Called when the payment turns out to be in, so the page can show it. */
  onPaid?: () => void | Promise<void>;
}> = ({ booking, onPaid }) => {
  const [link, setLink] = useState<BookingLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const ref = booking.bookingRef;

  const load = useCallback(async () => {
    const res = await getBookingLink(ref);
    if (res.data) setLink(res.data);
    setError(res.data ? null : res.error);
  }, [ref]);

  useEffect(() => {
    void load();
  }, [load, booking.version, booking.status]);

  const run = async (work: (ref: string) => ReturnType<typeof getBookingLink>, checking = false) => {
    setBusy(true);
    setError(null);
    setNote(null);
    const res = await work(ref);
    setBusy(false);
    if (!res.data) return setError(res.error);
    setLink(res.data);
    if (res.data.paid) await onPaid?.();
    else if (checking) setNote("Not paid yet.");
  };

  if (link?.paid) return null;

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-slate-900">Payment link</h3>
        {link && link.amount > 0 && (
          <span className="text-[13px] font-semibold tabular-nums text-slate-900">{formatCurrencyINR(link.amount)}</span>
        )}
      </div>
      {!link ? (
        !error && <p className="text-[13px] text-slate-500">Loading…</p>
      ) : link.url ? (
        <>
          <ShareLink
            url={link.url}
            phone={booking.passengerPhone || ""}
            message={bookingMessage(booking, link.amount)}
            expiresAt={link.expiresAt}
          />
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            <button type="button" disabled={busy} className={quietButton} onClick={() => run(checkBookingLink, true)}>
              {busy ? "Checking…" : "Check payment"}
            </button>
            <button type="button" disabled={busy} className={quietButton} onClick={() => run(cancelBookingLink)}>
              Cancel link
            </button>
          </div>
        </>
      ) : link.problem ? (
        <p className="text-[13px] text-slate-600">{link.problem}</p>
      ) : (
        <>
          <p className="text-[13px] text-slate-600">The booking is confirmed by itself once this link is paid.</p>
          <button type="button" disabled={busy} className={primaryButton} onClick={() => run(makeBookingLink)}>
            {busy ? "Making…" : "Make payment link"}
          </button>
        </>
      )}
      {note && <p role="status" className="text-[13px] text-slate-600">{note}</p>}
      <Problem text={error} />
    </section>
  );
};
