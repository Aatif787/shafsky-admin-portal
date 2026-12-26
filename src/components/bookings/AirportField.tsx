/** Finds an airport by city, name or code. Airports where we work come first. */

import React, { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { searchAirports, type Airport, type ServiceAirport } from "../../api/newBooking";
import { inputClass } from "../staff/parts";

export const airportText = (a: Airport) => `${a.city || a.name} (${a.code})`;

export const AirportField: React.FC<{
  id: string;
  label: string;
  value: Airport | null;
  onChange: (airport: Airport | null) => void;
  /** Airports where we work. */
  ours: ServiceAirport[];
}> = ({ id, label, value, onChange, ours }) => {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<Airport[]>([]);
  const query = text.trim().toLowerCase();

  useEffect(() => {
    setFound([]);
    if (query.length < 2) return;
    let stale = false;
    const timer = window.setTimeout(async () => {
      const res = await searchAirports(query);
      if (!stale && res.data) setFound(res.data);
    }, 200);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const options = useMemo(() => {
    const mine: Airport[] = ours.filter((a) => !query || [a.code, a.city, a.name].some((t) => (t || "").toLowerCase().includes(query)));
    const rest = found.filter((a) => !mine.some((m) => m.code === a.code));
    const all = [...mine, ...rest];
    const exact = all.findIndex((a) => a.code.toLowerCase() === query);
    if (exact > 0) all.unshift(...all.splice(exact, 1));
    return query ? all.slice(0, 8) : all;
  }, [ours, found, query]);

  const isOurs = (a: Airport) => ours.some((o) => o.code === a.code);
  const pick = (airport: Airport) => {
    onChange({ code: airport.code, city: airport.city, name: airport.name });
    setText("");
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive((n) => Math.max(0, Math.min(options.length - 1, n + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && options[active]) pick(options[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && options[active] ? `${id}-${options[active].code}` : undefined}
          autoComplete="off"
          placeholder="City or airport code"
          value={open || !value ? text : airportText(value)}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // A full code that was typed and left counts as chosen.
            const exact = options.find((a) => a.code.toLowerCase() === query);
            if (exact) pick(exact);
            setText("");
            setOpen(false);
          }}
          className={`${inputClass} pr-9`}
        />
        {value && !open && (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange(null)}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-slate-500 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && (query || options.length > 0) && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {options.map((a, i) => (
            <li
              key={a.code}
              id={`${id}-${a.code}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(a);
                (document.activeElement as HTMLElement | null)?.blur();
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-[13px] ${i === active ? "bg-slate-100" : ""}`}
            >
              <span className="min-w-0 truncate text-slate-900">
                <span className="font-medium">{a.city || a.name}</span>
                {a.city && <span className="text-slate-500"> {a.name}</span>}
              </span>
              <span className="shrink-0 text-slate-700">
                {isOurs(a) && <span className="mr-2 text-xs text-emerald-700">We work here</span>}
                <span className="font-mono text-xs font-semibold">{a.code}</span>
              </span>
            </li>
          ))}
          {options.length === 0 && (
            <li className="px-3 py-2 text-[13px] text-slate-600">{query.length < 2 ? "Type two letters or more" : "No airport with this name yet"}</li>
          )}
        </ul>
      )}
    </div>
  );
};
