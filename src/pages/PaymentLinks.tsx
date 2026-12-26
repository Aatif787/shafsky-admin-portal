import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import {
  cancelPaymentLink,
  checkPaymentLink,
  createPaymentLink,
  getPaymentLinks,
  type PaymentLinkList,
  type StaffPaymentLink,
} from "../api/newBooking";
import { ShareLink } from "../components/bookings/ShareLink";
import { Label } from "../components/bookings/FlightLeg";
import { Actions, Problem, inputClass, primaryButton, quietButton } from "../components/staff/parts";
import { formatCurrencyINR } from "../lib/dateUtils";
import { ago } from "../lib/staffText";

const TABS = [
  { id: "", label: "All" },
  { id: "pending", label: "Waiting" },
  { id: "paid", label: "Paid" },
  { id: "closed", label: "Expired or cancelled" },
] as const;

const STATUS: Record<StaffPaymentLink["status"], { label: string; tone: string }> = {
  PENDING: { label: "Waiting for payment", tone: "border-amber-200 bg-amber-50 text-amber-900" },
  PAID: { label: "Paid", tone: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  PART_REFUNDED: { label: "Part refunded", tone: "border-slate-200 bg-slate-100 text-slate-700" },
  REFUNDED: { label: "Refunded", tone: "border-slate-200 bg-slate-100 text-slate-700" },
  EXPIRED: { label: "Expired", tone: "border-slate-200 bg-slate-100 text-slate-700" },
  CANCELLED: { label: "Cancelled", tone: "border-slate-200 bg-slate-100 text-slate-700" },
};

const money = (n: number) =>
  Number.isInteger(n) ? formatCurrencyINR(n) : `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const message = (link: StaffPaymentLink) =>
  `Hello ${link.customerName},\n\nPayment to Shafsky Aviation for: ${link.purpose}\nAmount: ${money(link.amount)}`;

const NewLink: React.FC<{ onMade: (link: StaffPaymentLink) => void; onCancel: () => void }> = ({ onMade, onCancel }) => {
  const [form, setForm] = useState({ name: "", phone: "", email: "", amount: "", purpose: "", days: "1" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (part: Partial<typeof form>) => setForm((old) => ({ ...old, ...part }));
  const amount = Number(form.amount);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (form.name.trim().length < 2) return setError("Write the customer's name.");
    if (form.phone.replace(/\D/g, "").length < 10) return setError("Enter the customer's phone number.");
    if (!(amount >= 1)) return setError("Enter the amount in rupees.");
    if (form.purpose.trim().length < 3) return setError("Write what the payment is for.");
    setBusy(true);
    setError(null);
    const res = await createPaymentLink({
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      amount,
      purpose: form.purpose.trim(),
      days: Number(form.days),
    });
    setBusy(false);
    if (res.data) onMade(res.data);
    else setError(res.error || "The link was not made.");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-[15px] font-semibold text-slate-900">New payment link</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Customer name">
          <input id="link-name" value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} autoFocus autoComplete="off" className={inputClass} />
        </Label>
        <Label text="Phone (WhatsApp)">
          <input id="link-phone" type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={20} autoComplete="off" className={inputClass} />
        </Label>
        <Label text="Amount in rupees" hint={amount >= 1 ? `The customer pays ${money(amount)}` : undefined}>
          <input
            id="link-amount"
            inputMode="decimal"
            value={form.amount}
            onChange={(e) => set({ amount: e.target.value.replace(/[^\d.]/g, "") })}
            maxLength={10}
            autoComplete="off"
            className={`${inputClass} tabular-nums`}
          />
        </Label>
        <Label text="Link works for">
          <select value={form.days} onChange={(e) => set({ days: e.target.value })} className={inputClass}>
            <option value="1">1 day</option>
            <option value="3">3 days</option>
            <option value="7">7 days</option>
          </select>
        </Label>
        <Label text="What is it for?" hint="The customer sees this on the payment page" className="sm:col-span-2">
          <input id="link-purpose" value={form.purpose} onChange={(e) => set({ purpose: e.target.value })} maxLength={300} autoComplete="off" className={inputClass} />
        </Label>
        <Label text="Email (can be left empty)">
          <input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} maxLength={160} autoComplete="off" className={inputClass} />
        </Label>
      </div>
      <Problem text={error} />
      <Actions busy={busy} label="Make link" onCancel={onCancel} />
    </form>
  );
};

const Row: React.FC<{ link: StaffPaymentLink; startOpen: boolean; onChange: (link: StaffPaymentLink) => void }> = ({
  link,
  startOpen,
  onChange,
}) => {
  const [open, setOpen] = useState(startOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const waiting = link.status === "PENDING";
  const status = STATUS[link.status];

  const run = async (work: typeof checkPaymentLink) => {
    setBusy(true);
    setError(null);
    setNote(null);
    const res = await work(link.id);
    setBusy(false);
    if (!res.data) return setError(res.error);
    if (res.data.status === "PENDING") setNote("Not paid yet.");
    onChange(res.data);
  };

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <p className="break-words text-sm font-semibold text-slate-900">{link.customerName}</p>
          <p className="mt-0.5 break-words text-[13px] text-slate-700">{link.purpose}</p>
          <p className="mt-1 break-words text-xs text-slate-500">
            {link.customerPhone}. Made by {link.createdBy}, {ago(link.createdAt)}
            {link.paidAt && `. Paid ${ago(link.paidAt)}`}
            {link.paymentId && `, ${link.paymentId}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="text-base font-semibold tabular-nums text-slate-900">{money(link.amount)}</span>
          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${status.tone}`}>
            {status.label}
            {link.status === "PART_REFUNDED" && ` ${money(link.refundedAmount)}`}
          </span>
          {waiting && (
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-[13px] font-semibold text-[#0c4a5b] hover:underline">
              {open ? "Hide link" : "Show link"}
            </button>
          )}
        </div>
      </div>
      {waiting && open && link.url && (
        <div className="mt-3 max-w-xl space-y-3 border-t border-slate-100 pt-3">
          <ShareLink url={link.url} phone={link.customerPhone} message={message(link)} expiresAt={link.expiresAt} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} className={quietButton} onClick={() => run(checkPaymentLink)}>
              {busy ? "Checking…" : "Check payment"}
            </button>
            <button type="button" disabled={busy} className={quietButton} onClick={() => run(cancelPaymentLink)}>
              Cancel link
            </button>
            {note && <span role="status" className="text-[13px] text-slate-600">{note}</span>}
          </div>
          <Problem text={error} />
        </div>
      )}
    </li>
  );
};

export const PaymentLinks: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get("status") || "";
  const [search, setSearch] = useState("");
  const [data, setData] = useState<PaymentLinkList | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(params.get("new") === "1");
  const [madeId, setMadeId] = useState<string | null>(null);
  const run = useRef(0);

  const load = useCallback(
    async (next: number) => {
      const mine = ++run.current;
      const res = await getPaymentLinks({ status: tab, search: search.trim(), page: next });
      if (mine !== run.current) return;
      setError(res.data ? null : res.error || "Payment links could not be loaded.");
      if (!res.data) return;
      const fresh = res.data;
      setData((old) => {
        if (next === 1 || !old) return fresh;
        const shown = new Set(old.items.map((i) => i.id));
        return { ...fresh, items: [...old.items, ...fresh.items.filter((i) => !shown.has(i.id))] };
      });
      setPage(next);
    },
    [tab, search]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void load(1), search ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, search]);

  // A payment shows up here without a reload.
  useEffect(() => {
    if (page !== 1) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(1);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [page, load]);

  const counts: Record<string, number | undefined> = {
    pending: data?.counts.pending,
    paid: data?.counts.paid,
    closed: data?.counts.closed,
  };

  return (
    <div className="max-w-4xl space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-slate-600">
          For money that is not a booking here, such as an extra guest or an agreed price.
          {data && data.received > 0 && ` Received so far: ${money(data.received)}.`}
        </p>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={`${primaryButton} inline-flex items-center gap-2`}>
            <Plus className="h-4 w-4" />
            New payment link
          </button>
        )}
      </div>

      {adding && (
        <NewLink
          onCancel={() => setAdding(false)}
          onMade={(link) => {
            setAdding(false);
            setMadeId(link.id);
            setSearch("");
            setParams({}, { replace: true });
            void load(1);
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status">
          {TABS.map((t) => (
            <button
              key={t.id || "all"}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setParams(t.id ? { status: t.id } : {}, { replace: true })}
              className={`h-9 rounded-lg border px-3 text-[13px] font-medium ${
                tab === t.id ? "border-[#0b1b2b] bg-[#0b1b2b] text-white" : "border-slate-200 bg-white text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label} {counts[t.id] !== undefined && <span className="tabular-nums opacity-70">{counts[t.id]}</span>}
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={100}
            aria-label="Search payment links"
            placeholder="Name, phone, reason or staff"
            className={`${inputClass} h-9 pl-9`}
          />
        </div>
      </div>

      <Problem text={error} />
      {!data ? (
        !error && <p className="text-[13px] text-slate-500">Loading…</p>
      ) : data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-14 text-center text-sm text-slate-500">
          {tab || search ? "No payment link here." : "No payment link has been made yet."}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {data.items.map((link) => (
              <Row key={link.id} link={link} startOpen={link.id === madeId} onChange={() => void load(1)} />
            ))}
          </ul>
          {data.items.length < data.total && (
            <button type="button" onClick={() => void load(page + 1)} className={`${quietButton} w-full`}>
              Show older ({data.total - data.items.length} left)
            </button>
          )}
        </>
      )}
    </div>
  );
};
