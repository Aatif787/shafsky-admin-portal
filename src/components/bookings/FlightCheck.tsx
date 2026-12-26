/**
 * A booking cannot be confirmed until its flight is verified. This gives the operator
 * the two ways the server allows: look the flight up, or approve it by hand with a reason.
 */

import React, { useState } from "react";
import { approveFlight, verifyFlight } from "../../api/bookings";
import type { BookingRecord } from "../../types/dashboard";
import { serviceGroup } from "../../lib/bookingBoard";
import { safeText } from "../../lib/formatBooking";

const DONE = ["VERIFIED", "MANUAL_APPROVED"];

export function needsFlightCheck(booking: BookingRecord): boolean {
  const status = safeText(booking.status).toUpperCase();
  return (
    serviceGroup(booking) === "Airport" &&
    ["PENDING", "DRAFT", "PENDING_VERIFICATION"].includes(status) &&
    !DONE.includes(safeText(booking.flightVerificationStatus).toUpperCase())
  );
}

export const FlightCheck: React.FC<{ booking: BookingRecord; onDone: () => void | Promise<void> }> = ({
  booking,
  onDone,
}) => {
  const [busy, setBusy] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!needsFlightCheck(booking)) return null;
  const flight = safeText(booking.flightNum) || "no flight number";

  const run = async (work: () => Promise<{ ok: boolean; text: string }>) => {
    setBusy(true);
    setMessage(null);
    const result = await work();
    setBusy(false);
    setMessage(result);
    if (result.ok) await onDone();
  };

  const button =
    "rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
      <p className="text-slate-700">
        <strong className="font-semibold text-slate-900">Flight {flight} is not verified.</strong> The
        booking can be confirmed after this.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy} onClick={() => run(() => verifyFlight(booking.bookingRef))}>
          {busy && !approving ? "Checking…" : "Check flight now"}
        </button>
        {!approving && (
          <button type="button" className={button} disabled={busy} onClick={() => setApproving(true)}>
            Approve by hand
          </button>
        )}
      </div>
      {approving && (
        <div className="space-y-2">
          <label htmlFor="approve-reason" className="block font-semibold text-slate-700">
            How did you check this flight?
          </label>
          <input
            id="approve-reason"
            value={reason}
            maxLength={300}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: checked on the airline website"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0c4a5b] focus:outline-none focus:ring-2 focus:ring-[#0c4a5b]/15"
          />
          <button
            type="button"
            className={button}
            disabled={busy || reason.trim().length < 5}
            onClick={() => run(() => approveFlight(booking.bookingRef, reason.trim()))}
          >
            {busy ? "Saving…" : "Approve flight"}
          </button>
        </div>
      )}
      {message && (
        <p role="status" className={message.ok ? "text-emerald-800" : "text-rose-700"}>
          {message.text}
        </p>
      )}
    </div>
  );
};
