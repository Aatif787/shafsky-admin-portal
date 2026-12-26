/** One flight of a new booking: looked up by number and date, or typed in by hand. */

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { findFlight, type FoundFlight } from "../../api/newBooking";
import { Problem, inputClass, primaryButton } from "../staff/parts";

export interface LegState {
  number: string;
  day: string;
  found: FoundFlight | null;
  typed: boolean;
  /** The airport at the other end, and the clock at ours, when typed in. */
  other: string;
  time: string;
}

export const emptyLeg: LegState = { number: "", day: "", found: null, typed: false, other: "", time: "" };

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

const longDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`)
  );

export const FlightLeg: React.FC<{
  id: string;
  title?: string;
  /** Does this flight land at our airport, or leave from it? */
  journey: "ARRIVAL" | "DEPARTURE";
  airport: string;
  value: LegState;
  onChange: (leg: LegState) => void;
  minDay: string;
}> = ({ id, title, journey, airport, value, onChange, minDay }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const arriving = journey === "ARRIVAL";
  const { found } = value;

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
    const res = await findFlight({ number: value.number.trim(), day: value.day, journey, airport });
    setBusy(false);
    if (!res.data) return setError(res.error || "The flight was not found.");
    const flight = res.data;
    const here = arriving ? flight.destination : flight.origin;
    if (here !== airport) {
      return setError(`${flight.number} goes from ${flight.origin} to ${flight.destination}, not ${arriving ? "to" : "from"} ${airport}.`);
    }
    if (!(arriving ? flight.arrives : flight.departs)) {
      return setError("The time of this flight is not known. Type it in below.");
    }
    onChange({ ...value, number: flight.number, day: flight.day, found: flight });
  };

  return (
    <div className="space-y-4">
      {title && <h3 className="text-[13px] font-semibold text-slate-900">{title}</h3>}
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Label text="Flight number">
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
        <Label text={arriving ? `Lands at ${airport} on` : `Leaves ${airport} on`}>
          <input id={`${id}-day`} type="date" value={value.day} min={minDay} onChange={(e) => change({ day: e.target.value })} className={inputClass} />
        </Label>
        {!value.typed && (
          <button type="button" onClick={find} disabled={busy} className={primaryButton}>
            {busy ? "Finding…" : "Find flight"}
          </button>
        )}
      </div>

      {found && (
        <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong className="font-semibold">
              {[found.airline, found.number].filter(Boolean).join(" ")}, {found.origin} to {found.destination}
            </strong>
            <br />
            {arriving ? `Lands ${longDay(found.day)}, ${found.arrives}` : `Leaves ${longDay(found.day)}, ${found.departs}`}
            {found.terminal ? `, terminal ${found.terminal.replace(/^terminal\s*/i, "")}` : ""}
          </span>
        </p>
      )}
      <Problem text={error} />

      {value.typed ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Label text={arriving ? "Coming from" : "Going to"} hint="Airport code, 3 letters">
              <input
                id={`${id}-other`}
                value={value.other}
                onChange={(e) => change({ other: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })}
                maxLength={3}
                placeholder={arriving ? "BOM" : "DXB"}
                autoComplete="off"
                className={inputClass}
              />
            </Label>
            <Label text={arriving ? "Landing time" : "Departure time"} hint={`Local time at ${airport}`}>
              <input id={`${id}-time`} type="time" value={value.time} onChange={(e) => change({ time: e.target.value })} className={inputClass} />
            </Label>
          </div>
          <p className="text-[13px] text-slate-600">
            A typed flight has to be approved in the booking before a payment link can be made.{" "}
            <button type="button" onClick={() => change({ typed: false })} className="font-semibold text-[#0c4a5b] hover:underline">
              Find it instead
            </button>
          </p>
        </>
      ) : (
        !found && (
          <button type="button" onClick={() => change({ typed: true })} className="text-[13px] font-semibold text-[#0c4a5b] hover:underline">
            Flight not found? Type the details
          </button>
        )
      )}
    </div>
  );
};
