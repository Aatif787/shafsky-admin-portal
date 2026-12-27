import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, FlaskConical, RefreshCw, Search, Trash2, X } from "lucide-react";
import { useBookingBoard } from "../context/BookingBoardContext";
import { useBookingActions } from "../hooks/useBookingActions";
import { BoardList } from "../components/bookings/BoardList";
import type { BookingRecord } from "../types/dashboard";
import {
  BOARD_VIEWS,
  SERVICE_GROUPS,
  byNewest,
  byServiceTime,
  dayGroup,
  matchesSearch,
  parseBoardView,
  serviceAirports,
  serviceGroup,
  serviceMoment,
  type BoardView,
  type DayGroup,
} from "../lib/bookingBoard";

const STEP = 50;

interface Section {
  title: string;
  hint?: string;
  bookings: BookingRecord[];
}

const DAY_SECTIONS: { id: DayGroup; title: string; hint?: string }[] = [
  { id: "today", title: "Today" },
  { id: "tomorrow", title: "Tomorrow" },
  { id: "upcoming", title: "Later" },
  { id: "nodate", title: "No service date", hint: "Ask the guest for the date" },
  { id: "past", title: "Date has passed", hint: "Mark as completed if the service was delivered" },
];

function buildSections(view: BoardView, list: BookingRecord[]): Section[] {
  if (view === "confirmed") {
    return DAY_SECTIONS.map(({ id, title, hint }) => {
      const bookings = list.filter((b) => dayGroup(b) === id).sort(byServiceTime);
      return { title, hint, bookings: id === "past" ? bookings.reverse() : bookings };
    });
  }
  if (view === "unpaid") {
    const past = (b: BookingRecord) => dayGroup(b) === "past";
    return [
      { title: "Can still be saved", hint: "Service date is ahead. Nearest first", bookings: list.filter((b) => !past(b)).sort(byServiceTime) },
      { title: "Date has passed", bookings: list.filter(past).sort(byNewest) },
    ];
  }
  if (view === "other") {
    return SERVICE_GROUPS.map((group) => ({
      title: group,
      bookings: list.filter((b) => serviceGroup(b) === group).sort(byNewest),
    }));
  }
  if (view === "check") return [{ title: "", bookings: [...list].sort(byServiceTime) }];
  return [{ title: "", bookings: [...list].sort(byNewest) }];
}

const EMPTY_TEXT: Record<BoardView, string> = {
  confirmed: "No confirmed airport bookings.",
  unpaid: "No unpaid airport bookings.",
  check: "Nothing needs action right now.",
  other: "No open bookings for other services.",
  completed: "No completed bookings yet.",
  cancelled: "No cancelled bookings.",
  duplicate: "No duplicate bookings.",
};

const fieldClass =
  "h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 focus:border-[#0c4a5b] focus:outline-none focus:ring-2 focus:ring-[#0c4a5b]/15";

export const Bookings: React.FC = () => {
  const board = useBookingBoard();
  const actions = useBookingActions();
  const [params, setParams] = useSearchParams();

  const view = parseBoardView(params.get("view") || params.get("status")) || "confirmed";
  const query = params.get("q") || "";
  const [airport, setAirport] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(STEP);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const update = (next: Record<string, string>) =>
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        out.delete("status");
        for (const [key, value] of Object.entries(next)) {
          if (value) out.set(key, value);
          else out.delete(key);
        }
        return out;
      },
      { replace: "q" in next && !("view" in next) }
    );

  useEffect(() => {
    setLimit(STEP);
    setSelected(new Set());
    if (view !== "other") setGroup("");
  }, [view, query, airport, from, to, board.showTest]);

  // Only the newest bookings are loaded; a search must still find the older ones.
  const { notLoaded, searchServer } = board;
  useEffect(() => {
    if (!notLoaded || query.trim().length < 3) return;
    const timer = window.setTimeout(() => searchServer(query.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [notLoaded, query, searchServer]);

  const airports = useMemo(
    () => [...new Set(board.bookings.flatMap(serviceAirports).filter((a) => a.length === 3))].sort(),
    [board.bookings]
  );

  const filtered = useMemo(() => {
    const start = from ? new Date(`${from}T00:00:00+05:30`).getTime() : null;
    const end = to ? new Date(`${to}T23:59:59+05:30`).getTime() : null;
    return board.bookings.filter((b) => {
      if (airport && !serviceAirports(b).includes(airport)) return false;
      if (start !== null || end !== null) {
        const at = serviceMoment(b)?.at.getTime();
        if (at === undefined) return false;
        if (start !== null && at < start) return false;
        if (end !== null && at > end) return false;
      }
      return matchesSearch(b, query);
    });
  }, [board.bookings, query, airport, from, to]);

  const searching = query.trim() !== "";
  const narrowed = Boolean(airport || from || to);

  // A search looks everywhere: nobody should have to know which view a guest is in.
  const allSections: Section[] = searching
    ? BOARD_VIEWS.map((v) => ({
        title: v.label,
        bookings: filtered.filter((b) => board.viewOf(b) === v.id).sort(byNewest),
      }))
    : buildSections(
        view,
        filtered.filter((b) => board.viewOf(b) === view && (!group || serviceGroup(b) === group))
      );

  let room = limit;
  const sections = allSections
    .filter((s) => s.bookings.length > 0)
    .map((s) => {
      const shown = s.bookings.slice(0, Math.max(0, room));
      room -= shown.length;
      return { ...s, total: s.bookings.length, bookings: shown };
    });
  const total = sections.reduce((n, s) => n + s.total, 0);
  const visible = sections.flatMap((s) => s.bookings);
  const hidden = total - visible.length;

  const groupCounts = SERVICE_GROUPS.map((g) => ({
    g,
    n: filtered.filter((b) => board.viewOf(b) === "other" && serviceGroup(b) === g).length,
  })).filter((x) => x.n > 0);

  const toggle = (ref: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(ref)) next.add(ref);
      return next;
    });

  const allSelected = visible.length > 0 && visible.every((b) => selected.has(b.bookingRef));

  const runBulk = async (work: (refs: string[]) => Promise<void>) => {
    await work([...selected]);
    setSelected(new Set());
  };

  return (
    <>
    <div className="space-y-4 pb-10">
      {/* Views */}
      <nav aria-label="Booking views" className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-1 border-b border-slate-200">
          {BOARD_VIEWS.map((v) => {
            const active = !searching && v.id === view;
            const n = board.counts[v.id];
            return (
              <button
                key={v.id}
                type="button"
                title={v.help}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setGroup("");
                  update({ view: v.id, q: "" });
                }}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "border-[#0c4a5b] font-semibold text-slate-900"
                    : "border-transparent font-medium text-slate-500 hover:text-slate-900"
                }`}
              >
                {v.label}
                <span
                  className={`min-w-[22px] rounded-md px-1.5 text-center text-xs tabular-nums ${
                    v.id === "check" && n > 0
                      ? "bg-orange-100 font-semibold text-orange-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {board.isLoading ? "…" : n}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Find */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => update({ q: e.target.value })}
            aria-label="Search all bookings"
            placeholder="Any passenger name, phone, booking number or flight"
            className={`${fieldClass} w-full pl-9 pr-9`}
          />
          {query && (
            <button
              type="button"
              onClick={() => update({ q: "" })}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <select aria-label="Airport" value={airport} onChange={(e) => setAirport(e.target.value)} className={fieldClass}>
          <option value="">All airports</option>
          {airports.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <div className="flex w-full gap-2 sm:w-auto">
        <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-slate-500">
          From
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${fieldClass} min-w-0 flex-1`} />
        </label>
        <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-slate-500">
          To
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${fieldClass} min-w-0 flex-1`} />
        </label>
        </div>
        {narrowed && (
          <button
            type="button"
            onClick={() => {
              setAirport("");
              setFrom("");
              setTo("");
            }}
            className="h-9 rounded-lg px-2 text-[13px] font-medium text-[#0c4a5b] hover:underline"
          >
            Clear filters
          </button>
        )}
        <button
          type="button"
          onClick={() => board.refresh()}
          disabled={board.isRefreshing}
          className={`${fieldClass} inline-flex items-center gap-2 font-medium hover:bg-slate-50 disabled:opacity-60`}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${board.isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
        {(board.testCount > 0 || board.showTest) && (
          <button
            type="button"
            aria-pressed={board.showTest}
            onClick={() => board.setShowTest(!board.showTest)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium ${
              board.showTest
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {board.showTest ? "Showing test bookings. Back to live" : `Test bookings (${board.testCount})`}
          </button>
        )}
      </div>

      {view === "duplicate" && !searching && total > 0 && (
        <p className="text-[13px] text-slate-600">
          These guests left the payment and then paid in another booking. No follow-up is needed.
        </p>
      )}

      {view === "other" && !searching && groupCounts.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Service">
          {[{ g: "", n: groupCounts.reduce((s, x) => s + x.n, 0) }, ...groupCounts].map(({ g, n }) => (
            <button
              key={g || "all"}
              type="button"
              aria-pressed={group === g}
              onClick={() => setGroup(g)}
              className={`rounded-lg border px-3 py-1.5 text-[13px] font-medium ${
                group === g
                  ? "border-[#0b1b2b] bg-[#0b1b2b] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:text-slate-900"
              }`}
            >
              {g || "All"} <span className="tabular-nums opacity-70">{n}</span>
            </button>
          ))}
        </div>
      )}

      {board.error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <p className="flex-1 text-[13px] text-rose-900">
            <strong className="font-semibold">Bookings could not be refreshed.</strong>{" "}
            {board.lastUpdated ? "The list below may be out of date. " : ""}
            {board.error}
          </p>
          <button type="button" onClick={() => board.refresh()} className="text-[13px] font-semibold text-rose-800 hover:underline">
            Try again
          </button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-xl bg-[#0b1b2b] px-4 py-2.5 text-[13px] text-white">
          <span className="mr-auto font-medium tabular-nums">{selected.size} selected</span>
          <button
            type="button"
            onClick={() => setSelected(allSelected ? new Set() : new Set(visible.map((b) => b.bookingRef)))}
            className="rounded-lg px-3 py-1.5 font-medium hover:bg-white/10"
          >
            {allSelected ? "Select none" : `Select all ${visible.length} shown`}
          </button>
          {actions.canEdit && (
            <button
              type="button"
              disabled={actions.busy}
              onClick={() => runBulk((refs) => actions.setTest(refs, !board.showTest))}
              className="rounded-lg px-3 py-1.5 font-medium hover:bg-white/10 disabled:opacity-50"
            >
              {board.showTest ? "Move to live" : "Mark as test"}
            </button>
          )}
          {actions.canRecycle && (
            <button
              type="button"
              disabled={actions.busy}
              onClick={() => runBulk(actions.recycle)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-rose-200 hover:bg-white/10 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Move to bin
            </button>
          )}
          <button type="button" onClick={() => setSelected(new Set())} aria-label="Clear selection" className="rounded-lg p-1.5 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {board.isLoading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading bookings">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : total === 0 ? (
        !board.error && (
          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-14 text-center text-sm text-slate-500">
            {searching
              ? `Nothing found for “${query}”.`
              : narrowed
                ? "No bookings here for this airport and date."
                : EMPTY_TEXT[view]}
          </div>
        )
      ) : (
        <div className="space-y-7">
          {sections
            .filter((s) => s.bookings.length > 0)
            .map((s) => (
              <section key={s.title || view}>
                {s.title && (
                  <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 text-[15px] font-semibold text-slate-900">
                    {s.title}
                    <span className="text-[13px] font-medium tabular-nums text-slate-500">{s.total}</span>
                    {s.hint && <span className="text-xs font-normal text-slate-500">{s.hint}</span>}
                  </h2>
                )}
                <BoardList
                  bookings={s.bookings}
                  onOpen={actions.open}
                  paidTwins={board.paidTwins}
                  selected={actions.canEdit || actions.canRecycle ? selected : undefined}
                  onToggle={toggle}
                />
              </section>
            ))}
        </div>
      )}

      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + STEP)}
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
        >
          Show {Math.min(STEP, hidden)} more ({hidden} left)
        </button>
      )}
      {board.notLoaded > 0 && !searching && (
        <p className="text-center text-xs text-slate-500">
          {board.notLoaded.toLocaleString("en-IN")} older bookings are not in these counts. Search to find one.
        </p>
      )}
    </div>
    {actions.layer}
    </>
  );
};
