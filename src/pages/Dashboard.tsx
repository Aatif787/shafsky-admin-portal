import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, RefreshCw } from "lucide-react";
import { fetchAuditLogs, fetchIncomeToday } from "../api/dashboard";
import type { AuditLogRecord } from "../types/dashboard";
import { useAuth } from "../auth/useAuth";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { BoardList } from "../components/bookings/BoardList";
import { useBookingBoard } from "../context/BookingBoardContext";
import { useBookingActions } from "../hooks/useBookingActions";
import { getEarnings, type Earnings } from "../api/earnings";
import { formatCurrencyINR, formatOperationalDate } from "../lib/dateUtils";
import { rupees } from "../lib/money";
import { formatRelativeSync } from "../lib/formatBooking";
import {
  byNewest,
  byServiceTime,
  dayGroup,
  paymentState,
  serviceGroup,
  type BoardView,
} from "../lib/bookingBoard";

const SHORT = 5;

export const Dashboard: React.FC = () => {
  const board = useBookingBoard();
  const actions = useBookingActions();
  const { can, user } = useAuth();
  const seesMoney = can("money");
  const seesLog = !user?.access;
  const seesEarnings = can("super");
  const [income, setIncome] = useState<number | null>(null);
  const [earnings, setEarnings] = useState<Earnings | null>(null);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);

  const loadExtra = useCallback(async () => {
    if (seesEarnings) void getEarnings().then((res) => res.data && setEarnings(res.data));
    const [today, recent] = await Promise.all([
      seesMoney ? fetchIncomeToday() : null,
      seesLog ? fetchAuditLogs() : [],
    ]);
    setIncome(today);
    setLogs(recent);
  }, [seesMoney, seesLog, seesEarnings]);

  useEffect(() => {
    loadExtra();
  }, [loadExtra]);

  const inView = (view: BoardView) => board.bookings.filter((b) => board.viewOf(b) === view);
  const confirmed = inView("confirmed").sort(byServiceTime);
  const today = confirmed.filter((b) => dayGroup(b) === "today");
  const tomorrow = confirmed.filter((b) => dayGroup(b) === "tomorrow");
  const check = inView("check").sort(byServiceTime);
  const unpaid = inView("unpaid")
    .filter((b) => dayGroup(b) !== "past")
    .sort(byServiceTime);
  const other = inView("other").sort(byNewest);
  const unpaidValue = unpaid
    .filter((b) => paymentState(b) !== "processing")
    .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);

  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const cards = [
    {
      label: "Services today",
      value: today.length,
      note: tomorrow.length ? `${tomorrow.length} more tomorrow` : "None tomorrow",
      to: "/bookings?view=confirmed",
    },
    {
      label: "Needs action",
      value: check.length,
      note: check.length ? "Check these first" : "All clear",
      to: "/bookings?view=check",
      urgent: check.length > 0,
    },
    {
      label: "Unpaid, date ahead",
      value: unpaid.length,
      note: !unpaid.length ? "Nothing to follow up" : seesMoney ? `${formatCurrencyINR(unpaidValue)} not received` : "Follow up",
      to: "/bookings?view=unpaid",
    },
    {
      label: "Other services",
      value: other.length,
      note: other.length
        ? [...new Set(other.map(serviceGroup))].slice(0, 3).join(", ")
        : "No open requests",
      to: "/bookings?view=other",
    },
  ];

  const block = (
    title: string,
    list: typeof confirmed,
    view: BoardView,
    empty: string,
    max = SHORT
  ) => (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-slate-900">
          {title}{" "}
          <span className="text-[13px] font-medium tabular-nums text-slate-500">{list.length}</span>
        </h2>
        <Link
          to={`/bookings?view=${view}`}
          className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-medium text-[#0c4a5b] hover:underline"
        >
          Open list <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-[13px] text-slate-500">
          {empty}
        </p>
      ) : (
        <BoardList bookings={list.slice(0, max)} onOpen={actions.open} paidTwins={board.paidTwins} />
      )}
      {list.length > max && (
        <p className="mt-2 text-xs text-slate-500">{list.length - max} more in the full list.</p>
      )}
    </section>
  );

  return (
    <>
    <div className="space-y-7 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xl font-semibold tracking-tight text-slate-900">{date}</p>
          <p className="mt-0.5 text-[13px] text-slate-500">
            {board.lastUpdated ? formatRelativeSync(board.lastUpdated) : "Loading bookings…"}
            {income !== null && ` · ${formatCurrencyINR(income)} received today`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            board.refresh();
            loadExtra();
          }}
          disabled={board.isRefreshing}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${board.isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {board.error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <span>
            <strong className="font-semibold">Bookings could not be refreshed.</strong>{" "}
            {board.lastUpdated ? "The numbers below may be out of date. " : ""}
            {board.error}
          </span>
        </div>
      )}

      {earnings && (
        <Link
          to="/earnings"
          className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400"
        >
          <span>
            <span className="block text-[13px] font-medium text-slate-600">Total earnings</span>
            <span className="mt-1 block text-3xl font-semibold tabular-nums text-slate-900">{rupees(earnings.total.earned)}</span>
            {earnings.firstBookingAt && (
              <span className="mt-1 block text-xs text-slate-500">
                Since the first booking on {formatOperationalDate(earnings.firstBookingAt)}, after refunds
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-medium text-[#0c4a5b]">
            See details <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className={`rounded-xl border bg-white p-4 transition-colors hover:border-slate-400 ${
              card.urgent ? "border-orange-300" : "border-slate-200"
            }`}
          >
            <div className="text-[13px] font-medium text-slate-600">{card.label}</div>
            <div className={`mt-1 text-3xl font-semibold tabular-nums ${card.urgent ? "text-orange-700" : "text-slate-900"}`}>
              {board.isLoading ? "…" : card.value}
            </div>
            <div className="mt-1 truncate text-xs text-slate-500">{board.isLoading ? "" : card.note}</div>
          </Link>
        ))}
      </div>

      {board.isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <>
          {check.length > 0 && block("Needs action", check, "check", "")}
          {block("Today's services", today, "confirmed", "No confirmed airport service today.", 20)}
          {block("Tomorrow", tomorrow, "confirmed", "No confirmed airport service tomorrow.", 10)}
          {block("Unpaid, follow up", unpaid, "unpaid", "No unpaid booking with a date ahead.")}
          {block("Other services", other, "other", "No open request for other services.")}
        </>
      )}

      {logs.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-[13px] font-medium text-slate-600 hover:text-slate-900">
            Recent portal activity
          </summary>
          <div className="mt-3">
            <RecentActivity logs={logs} isLoading={false} />
          </div>
        </details>
      )}
    </div>
    {actions.layer}
    </>
  );
};
