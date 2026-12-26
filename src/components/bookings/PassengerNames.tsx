import React from "react";
import type { BookingRecord } from "../../types/dashboard";
import { getPassengers, passengerCount, serviceGroup } from "../../lib/bookingBoard";

/** All traveller names, one per line, and a plain note when some are missing. */
export const PassengerNames: React.FC<{ booking: BookingRecord; max?: number }> = ({
  booking,
  max = 10,
}) => {
  const people = getPassengers(booking);
  const total = passengerCount(booking);
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  const hidden = people.length - shown.length;
  const missing = total - people.length;

  // A hotel or cargo request needs a contact and a head count, not every name.
  if (serviceGroup(booking) !== "Airport" && people.length === 1) {
    return (
      <div className="text-[13px] font-semibold text-slate-900 break-words">
        {people[0].name}
        {total > 1 && <div className="text-xs font-normal text-slate-500">{total} people</div>}
      </div>
    );
  }
  if (total === 1) {
    return <div className="text-[13px] font-semibold text-slate-900 break-words">{people[0].name}</div>;
  }
  return (
    <div className="text-[13px] text-slate-900">
      <ol className="space-y-0.5">
        {shown.map((p, i) => (
          <li key={i} className="flex gap-1.5">
            <span className="w-3 shrink-0 text-right tabular-nums text-slate-400">{i + 1}</span>
            <span className="font-semibold break-words min-w-0">{p.name}</span>
          </li>
        ))}
      </ol>
      {hidden > 0 && <div className="pl-[18px] text-xs text-slate-500">and {hidden} more</div>}
      {missing > 0 && (
        <div className="pl-[18px] text-xs text-amber-700">
          {missing} name{missing === 1 ? "" : "s"} not given
        </div>
      )}
    </div>
  );
};
