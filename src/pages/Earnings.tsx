import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search, X } from "lucide-react";
import { getEarnings, type Earnings as EarningsData, type EarningsPayment } from "../api/earnings";
import { Problem, quietButton } from "../components/staff/parts";
import { formatOperationalDate, formatOperationalDateTime } from "../lib/dateUtils";
import { formatAirportCode } from "../lib/formatBooking";
import { rupees } from "../lib/money";

const PAGE = 25;

const monthName = (key: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

interface Line {
  name: string;
  label: string;
  payments: number;
  refunded?: number;
  earned: number;
}

/** One list of the details: name, how many payments, money. Press a line to see its payments. */
const Breakdown: React.FC<{ title: string; hint: string; lines: Line[]; chosen?: string; onChoose?: (name: string) => void }> = ({
  title,
  hint,
  lines,
  chosen,
  onChoose,
}) => {
  const top = Math.max(...lines.map((l) => l.earned), 1);
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
      <ul className="mt-3 space-y-1">
        {lines.map((line) => {
          const body = (
            <>
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[13px] font-medium text-slate-800">{line.label}</span>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-slate-900">{rupees(line.earned)}</span>
              </span>
              <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-[#c5a059]" style={{ width: `${Math.max((line.earned / top) * 100, 0)}%` }} />
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                {count(line.payments, "payment")}
                {line.refunded ? ` · ${rupees(line.refunded)} refunded` : ""}
              </span>
            </>
          );
          return (
            <li key={line.name}>
              {onChoose ? (
                <button
                  type="button"
                  aria-pressed={chosen === line.name}
                  onClick={() => onChoose(chosen === line.name ? "" : line.name)}
                  className={`-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-2 text-left hover:bg-slate-50 ${
                    chosen === line.name ? "bg-slate-50 ring-1 ring-[#0c4a5b]/40" : ""
                  }`}
                >
                  {body}
                </button>
              ) : (
                <div className="py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const Payment: React.FC<{ item: EarningsPayment }> = ({ item }) => (
  <li className="flex items-start justify-between gap-4 px-4 py-3">
    <div className="min-w-0">
      <div className="truncate text-[13px] font-medium text-slate-900">{item.customer}</div>
      <div className="mt-0.5 break-words text-xs text-slate-500">
        {item.service}
        {item.about ? ` · ${item.about}` : ""}
      </div>
      <div className="mt-0.5 text-xs text-slate-500">
        {formatOperationalDateTime(item.paidAt)} ·{" "}
        {item.kind === "booking" ? (
          <Link to={`/bookings/${encodeURIComponent(item.reference)}`} className="font-medium text-[#0c4a5b] hover:underline">
            {item.reference}
          </Link>
        ) : (
          item.reference
        )}
      </div>
    </div>
    <div className="shrink-0 text-right">
      <div className="text-[13px] font-semibold tabular-nums text-slate-900">{rupees(item.earned)}</div>
      {item.refunded > 0 && (
        <div className="mt-0.5 text-xs tabular-nums text-slate-500">
          {rupees(item.received)} paid
          <br />
          {rupees(item.refunded)} refunded
        </div>
      )}
    </div>
  </li>
);

export const Earnings: React.FC = () => {
  const [data, setData] = useState<EarningsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [month, setMonth] = useState("");
  const [service, setService] = useState("");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const listRef = useRef<HTMLElement | null>(null);

  /** The payments are below the lists, so bring them into view when a line is pressed. */
  const choose = (set: (name: string) => void) => (name: string) => {
    set(name);
    if (name) listRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const load = useCallback(async () => {
    setBusy(true);
    const res = await getEarnings();
    setBusy(false);
    if (res.data) setData(res.data);
    setError(res.data ? null : res.error || "Earnings could not be loaded.");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => setShown(PAGE), [month, service, query]);

  if (!data) {
    return (
      <div className="max-w-5xl space-y-4 pb-10">
        <Problem text={error} />
        {error ? (
          <button type="button" onClick={load} disabled={busy} className={quietButton}>
            Try again
          </button>
        ) : (
          <div aria-busy="true" className="space-y-4">
            <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
          </div>
        )}
      </div>
    );
  }

  const { total } = data;
  const words = query.trim().toLowerCase();
  const list = data.payments.filter(
    (p) =>
      (!month || p.month === month) &&
      (!service || p.service === service) &&
      (!words || [p.customer, p.reference, p.about, p.paymentId || ""].some((t) => t.toLowerCase().includes(words)))
  );
  const listTotal = Math.round(list.reduce((sum, p) => sum + p.earned * 100, 0)) / 100;
  const filtered = Boolean(month || service || words);

  const facts = [
    { label: "Customers paid", value: rupees(total.received), note: count(total.payments, "payment") },
    { label: "Refunded", value: rupees(total.refunded), note: "Already taken off the total" },
    {
      label: "This month",
      value: rupees(data.months.find((m) => m.name === data.thisMonth)?.earned ?? 0),
      note: monthName(data.thisMonth),
    },
  ];

  return (
    <div className="max-w-5xl space-y-5 pb-10">
      <Problem text={error} />

      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[13px] font-medium text-slate-600">Total earnings</h2>
            <p id="total-earnings" className="mt-1 break-words text-4xl font-semibold tabular-nums tracking-tight text-slate-900 sm:text-5xl">
              {rupees(total.earned)}
            </p>
            <p className="mt-2 text-[13px] text-slate-500">
              {data.firstBookingAt
                ? `From the first booking on ${formatOperationalDate(data.firstBookingAt)} until now`
                : "No bookings yet"}
            </p>
          </div>
          <button type="button" onClick={load} disabled={busy} className={`${quietButton} shrink-0`} aria-label="Refresh earnings">
            <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          </button>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-slate-500">{f.label}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{f.value}</dd>
              <dd className="text-xs text-slate-500">{f.note}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-slate-500">
          This is money received, less refunds. Salaries, gateway charges and other costs are not taken off.
        </p>
      </section>

      {data.payments.length > 0 && (
        <>
          <div className="grid items-start gap-5 lg:grid-cols-3">
            <Breakdown
              title="By month"
              hint="Press a month to see its payments"
              lines={data.months.map((m) => ({ ...m, label: monthName(m.name) }))}
              chosen={month}
              onChoose={choose(setMonth)}
            />
            <Breakdown
              title="By service"
              hint="Press a service to see its payments"
              lines={data.services.map((s) => ({ ...s, label: s.name }))}
              chosen={service}
              onChoose={choose(setService)}
            />
            {data.airports.length > 0 && (
              <Breakdown
                title="By airport"
                hint="Airport services only, after refunds"
                lines={data.airports.map((a) => ({ ...a, label: formatAirportCode(a.name) }))}
              />
            )}
          </div>

          <section ref={listRef} className="scroll-mt-20">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Every payment</h2>
                <p id="list-total" className="mt-0.5 text-[13px] text-slate-500">
                  {count(list.length, "payment")} · {rupees(listTotal)}
                </p>
              </div>
              <label className="relative w-full sm:w-64">
                <span className="sr-only">Search payments</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name or booking number"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-[13px] text-slate-800 focus:border-[#0c4a5b] focus:outline-none focus:ring-2 focus:ring-[#0c4a5b]/15"
                />
              </label>
            </div>
            {filtered && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {month && <Chip label={monthName(month)} onRemove={() => setMonth("")} />}
                {service && <Chip label={service} onRemove={() => setService("")} />}
              </div>
            )}
            {list.length ? (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {list.slice(0, shown).map((p) => (
                  <Payment key={p.id} item={p} />
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-[13px] text-slate-500">
                No payment matches this.
              </p>
            )}
            {list.length > shown && (
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`${quietButton} mt-3`}>
                Show more ({list.length - shown} left)
              </button>
            )}
          </section>
        </>
      )}

      {data.leftOut.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-[15px] font-semibold text-slate-900">Not in the total</h2>
          <p className="mt-0.5 text-xs text-slate-500">Kept apart so that the total shows real earnings only</p>
          <ul className="mt-3 space-y-2">
            {data.leftOut.map((row) => (
              <li key={row.id} className="flex items-baseline justify-between gap-4 text-[13px]">
                <span className="text-slate-700">
                  {row.name} <span className="tabular-nums text-slate-500">({row.count})</span>
                </span>
                <span className="shrink-0 tabular-nums text-slate-700">
                  {row.id === "currency" ? "See Razorpay" : rupees(row.amount)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const Chip: React.FC<{ label: string; onRemove: () => void }> = ({ label, onRemove }) => (
  <button
    type="button"
    onClick={onRemove}
    aria-label={`Remove filter ${label}`}
    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700 hover:bg-slate-50"
  >
    {label} <X className="h-3.5 w-3.5" />
  </button>
);
