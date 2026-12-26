/** One flight of a new booking: looked up by number and date, or typed in by hand. */

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { findFlight, type FoundFlight, type TripLeg } from "../../api/newBooking";
import { Problem, inputClass, primaryButton } from "../staff/parts";

export interface LegState {
  number: string;
  /** The day it leaves, or the day it lands when we only meet the guest there. */
  day: string;
  found: FoundFlight | null;
  typed: boolean;
  departs: string;
  arrives: string;
  /** Only for a flight that lands on another day than it leaves. */
  landsOn: string;
}

export const emptyLeg: LegState = { number: "", day: "", found: null, typed: false, departs: "", arrives: "", landsOn: "" };

/** Which clocks we need: at the airport it leaves from, at the one it lands at, or both. */
export interface Needs {
  departs: boolean;
  arrives: boolean;
}

/** The flight as the server wants it, or null while something is missing. */
export function toTripLeg(leg: LegState, origin: string, destination: string, needs: Needs): TripLeg | null {
  const { found } = leg;
  if (found) {
    if ((needs.departs && !found.departs) || (needs.arrives && !found.arrives)) return null;
    return {
      number: found.number,
      origin,
      destination,
      departs: needs.departs ? found.departs : null,
      arrives: needs.arrives ? found.arrives : null,
      departs_terminal: found.departsTerminal,
      arrives_terminal: found.arrivesTerminal,
    };
  }
  if (!leg.typed || leg.number.trim().length < 3 || !leg.day) return null;
  if ((needs.departs && !leg.departs) || (needs.arrives && !leg.arrives)) return null;
  const landingDay = needs.departs ? leg.landsOn || leg.day : leg.day;
  return {
    number: leg.number.trim(),
    origin,
    destination,
    departs: needs.departs ? `${leg.day}T${leg.departs}` : null,
    arrives: needs.arrives ? `${landingDay}T${leg.arrives}` : null,
    departs_terminal: null,
    arrives_terminal: null,
  };
}

export const Label: React.FC<{ text: string; children: React.ReactNode; hint?: string; className?: string }> = ({
  text,
  children,
  hint,
  className = "",
}) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-[13px] font-medium text-slate-700">{text}</span>
    {children}
    {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
  </label>
);

/** "2026-12-28T09:15" as "Mon 28 Dec, 09:15". It is the clock at that airport, so no time zone is applied. */
export const airportClock = (value: string) =>
  `${new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${value.slice(0, 10)}T00:00:00Z`)
  )}, ${value.slice(11, 16)}`;

const end = (word: string, at: string | null, terminal: string | null) =>
  at ? `${word} ${airportClock(at)}${terminal ? `, terminal ${terminal.replace(/^terminal\s*/i, "")}` : ""}` : null;

export const FlightLeg: React.FC<{
  id: string;
  title?: string;
  origin: string;
  destination: string;
  needs: Needs;
  value: LegState;
  onChange: (leg: LegState) => void;
  minDay: string;
}> = ({ id, title, origin, destination, needs, value, onChange, minDay }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { found } = value;
  const timeMissing = found && ((needs.departs && !found.departs) || (needs.arrives && !found.arrives));

  const change = (part: Partial<LegState>) => {
    setError(null);
    onChange({ ...value, found: null, ...part });
  };

  const find = async () => {
    if (busy) return;
    if (value.number.trim().length < 3) return setError("Enter the flight number, for example AI101.");
    if (!value.day) return setError("Choose the date.");
    setBusy(true);
    setError(null);
    const res = await findFlight({
      number: value.number.trim(),
      origin,
      destination,
      day: value.day,
      day_of: needs.departs ? "DEPARTURE" : "ARRIVAL",
    });
    setBusy(false);
    if (!res.data) return setError(res.error || "The flight was not found.");
    onChange({ ...value, number: res.data.number, found: res.data });
  };

  return (
    <div className="space-y-4">
      {title && <h3 className="text-[13px] font-semibold text-slate-900">{title}</h3>}
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Label text={`Flight from ${origin} to ${destination}`}>
          <input
            id={`${id}-number`}
            value={value.number}
            onChange={(e) => change({ number: e.target.value.toUpperCase() })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !value.typed) {
                e.preventDefault();
                void find();
              }
            }}
            maxLength={10}
            placeholder="AI101"
            autoComplete="off"
            className={inputClass}
          />
        </Label>
        <Label text={needs.departs ? `Leaves ${origin} on` : `Lands at ${destination} on`}>
          <input id={`${id}-day`} type="date" value={value.day} min={minDay} onChange={(e) => change({ day: e.target.value })} className={inputClass} />
        </Label>
        {!value.typed && (
          <button type="button" onClick={find} disabled={busy} className={primaryButton}>
            {busy ? "Finding…" : "Find flight"}
          </button>
        )}
      </div>

      {found && !timeMissing && (
        <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong className="font-semibold">
              {[found.airline, found.number].filter(Boolean).join(" ")}, {origin} to {destination}
            </strong>
            {[end("Leaves", found.departs, found.departsTerminal), end("Lands", found.arrives, found.arrivesTerminal)]
              .filter(Boolean)
              .map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
          </span>
        </p>
      )}
      <Problem text={error || (timeMissing ? "The time of this flight is not known. Type it in below." : null)} />

      {value.typed ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {needs.departs && (
              <Label text="Departure time" hint={`Local time at ${origin}`} className={needs.arrives ? "sm:col-span-2 sm:pr-[calc(50%+0.5rem)]" : ""}>
                <input id={`${id}-departs`} type="time" value={value.departs} onChange={(e) => change({ departs: e.target.value })} className={inputClass} />
              </Label>
            )}
            {needs.departs && needs.arrives && (
              <Label text={`Lands at ${destination} on`}>
                <input
                  id={`${id}-landson`}
                  type="date"
                  value={value.landsOn || value.day}
                  min={value.day || minDay}
                  onChange={(e) => change({ landsOn: e.target.value })}
                  className={inputClass}
                />
              </Label>
            )}
            {needs.arrives && (
              <Label text="Landing time" hint={`Local time at ${destination}`}>
                <input id={`${id}-arrives`} type="time" value={value.arrives} onChange={(e) => change({ arrives: e.target.value })} className={inputClass} />
              </Label>
            )}
          </div>
          <p className="text-[13px] text-slate-600">
            A typed flight has to be approved in the booking before a payment link can be made.{" "}
            <button type="button" onClick={() => change({ typed: false })} className="font-semibold text-[#0c4a5b] hover:underline">
              Find it instead
            </button>
          </p>
        </>
      ) : (
        (!found || timeMissing) && (
          <button type="button" onClick={() => change({ typed: true })} className="text-[13px] font-semibold text-[#0c4a5b] hover:underline">
            Flight not found? Type the details
          </button>
        )
      )}
    </div>
  );
};
