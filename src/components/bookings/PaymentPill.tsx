import React from "react";
import type { BookingRecord } from "../../types/dashboard";
import { paymentLabel, type Tone } from "../../lib/bookingBoard";

const TONES: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-rose-50 text-rose-800 border-rose-200",
  grey: "bg-slate-100 text-slate-700 border-slate-200",
};

export const PaymentPill: React.FC<{ booking: BookingRecord }> = ({ booking }) => {
  const { label, tone } = paymentLabel(booking);
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONES[tone]}`}
    >
      {label}
    </span>
  );
};
