import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Plus, X } from "lucide-react";
import {
  createBooking,
  getPackages,
  getServiceAirports,
  type GuestKind,
  type Journey,
  type NewBookingResult,
  type Package,
  type ServiceAirport,
  type Trip,
  type TripLeg,
} from "../api/newBooking";
import { useAuth } from "../auth/useAuth";
import { useBookingBoard } from "../context/BookingBoardContext";
import { FlightLeg, Label, emptyLeg, type LegState } from "../components/bookings/FlightLeg";
import { ShareLink } from "../components/bookings/ShareLink";
import { Problem, inputClass, primaryButton, quietButton } from "../components/staff/parts";
import { formatCurrencyINR } from "../lib/dateUtils";
import { formatShortRef } from "../lib/formatBooking";
import { todayKey } from "../lib/staffText";

const JOURNEYS: { id: Journey; label: string }[] = [
  { id: "ARRIVAL", label: "Arrival" },
  { id: "DEPARTURE", label: "Departure" },
  { id: "TRANSIT", label: "Transit" },
];

interface Guest {
  key: number;
  name: string;
  kind: GuestKind;
  age: string;
}

let nextKey = 1;
const newGuest = (): Guest => ({ key: nextKey++, name: "", kind: "adult", age: "" });

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
    <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
    {children}
  </section>
);

/** The leg as the server wants it, or null while something is missing. */
function toLeg(leg: LegState, arriving: boolean, airport: string): TripLeg | null {
  const base = { number: leg.number.trim(), day: leg.day };
  if (leg.found) {
    const { origin, destination, departs, arrives } = leg.found;
    return { ...base, origin, destination, departs: arriving ? null : departs, arrives: arriving ? arrives : null };
  }
  if (!leg.typed || base.number.length < 3 || !base.day || leg.other.length !== 3 || !leg.time) return null;
  return arriving
    ? { ...base, origin: leg.other, destination: airport, departs: null, arrives: leg.time }
    : { ...base, origin: airport, destination: leg.other, departs: leg.time, arrives: null };
}

const Done: React.FC<{ result: NewBookingResult; name: string; phone: string; summary: string; onAgain: () => void }> = ({
  result,
  name,
  phone,
  summary,
  onAgain,
}) => {
  const url = result.link?.url;
  return (
    <div className="max-w-xl space-y-5">
      <div>
        <p className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          Booking {formatShortRef(result.bookingRef)} is made
        </p>
        <p className="mt-1 text-[13px] text-slate-600">
          {name}, {summary}, {formatCurrencyINR(result.total)}
        </p>
      </div>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        {url ? (
          <>
            <h2 className="text-[15px] font-semibold text-slate-900">Send the payment link to the customer</h2>
            <ShareLink
              url={url}
              phone={phone}
              message={`Hello ${name},\n\nYour Shafsky Aviation booking ${result.bookingRef}\n${summary}\nAmount: ${formatCurrencyINR(result.total)}`}
              expiresAt={result.link?.expiresAt || null}
            />
            <p className="text-[13px] text-slate-600">
              The booking is in Unpaid. It moves to Confirmed by itself once the customer pays.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-[15px] font-semibold text-slate-900">The payment link is not made yet</h2>
            <p className="text-[13px] text-slate-600">{result.linkProblem}</p>
          </>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        <Link to={`/bookings/${result.bookingRef}`} className={`${url ? quietButton : primaryButton} inline-flex items-center`}>
          Open booking
        </Link>
        <button type="button" onClick={onAgain} className={quietButton}>
          Make another booking
        </button>
      </div>
    </div>
  );
};

export const NewBooking: React.FC = () => {
  const { can } = useAuth();
  const { refresh } = useBookingBoard();
  const superAdmin = can("super");

  const [airports, setAirports] = useState<ServiceAirport[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [airport, setAirport] = useState("");
  const [journey, setJourney] = useState<Journey>("ARRIVAL");
  const [legs, setLegs] = useState<[LegState, LegState]>([emptyLeg, emptyLeg]);
  const [packages, setPackages] = useState<Package[] | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [guests, setGuests] = useState<Guest[]>(() => [newGuest()]);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [gst, setGst] = useState({ company: "", number: "", address: "" });
  const [discount, setDiscount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [twin, setTwin] = useState<NewBookingResult["duplicate"] | null>(null);
  const [done, setDone] = useState<NewBookingResult | null>(null);

  useEffect(() => {
    getServiceAirports().then((res) => {
      if (res.data) setAirports(res.data);
      else setLoadError(res.error);
    });
  }, []);

  const place = airports?.find((a) => a.code === airport);
  const transit = journey === "TRANSIT";
  const adults = guests.filter((g) => g.kind === "adult").length;

  const trip = useMemo<Trip | null>(() => {
    if (!airport) return null;
    const first = toLeg(legs[0], journey !== "DEPARTURE", airport);
    const second = transit ? toLeg(legs[1], false, airport) : null;
    if (!first || (transit && !second)) return null;
    return { airport, journey, legs: second ? [first, second] : [first], adults: Math.max(1, adults) };
  }, [airport, journey, transit, legs, adults]);

  // Prices always come from the server, for exactly this flight and number of adults.
  useEffect(() => {
    setPackages(null);
    setQuoteError(null);
    if (!trip) return;
    let stale = false;
    const timer = window.setTimeout(async () => {
      const res = await getPackages(trip);
      if (stale) return;
      if (res.data) setPackages(res.data.packages);
      else setQuoteError(res.error);
    }, 300);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [trip]);

  const chosen = packages?.find((p) => p.slug === slug);
  const off = superAdmin ? Math.max(0, Number(discount) || 0) : 0;
  const total = chosen ? Math.round((chosen.total - off) * 100) / 100 : 0;

  const pickAirport = (code: string) => {
    setAirport(code);
    setLegs([emptyLeg, emptyLeg]);
    const offered = airports?.find((a) => a.code === code)?.journeys || [];
    if (!offered.includes(journey)) setJourney(offered[0] || "ARRIVAL");
  };

  const setGuest = (key: number, part: Partial<Guest>) =>
    setGuests((old) => old.map((g) => (g.key === key ? { ...g, ...part } : g)));

  const missing = !airport
    ? "Choose the airport."
    : !trip
      ? "Find the flight, or type its details."
      : !chosen
        ? "Choose a package."
        : guests.some((g) => !/^[A-Za-z][A-Za-z\s]+$/.test(g.name.trim()))
          ? "Write every passenger's full name, letters only."
          : guests[0].kind !== "adult"
            ? "The first passenger must be an adult."
            : phone.replace(/\D/g, "").length < 10
              ? "Enter the customer's phone number."
              : gst.number && !/^[0-9A-Z]{15}$/.test(gst.number)
                ? "The GST number has 15 letters and numbers."
                : off > 0 && off >= chosen.total
                  ? "The discount must be less than the price."
                  : off > 0 && reason.trim().length < 3
                    ? "Write why you are giving the discount."
                    : "";

  // A message about the form is gone as soon as the form changes.
  useEffect(() => {
    setError(null);
    setTwin(null);
  }, [missing, trip, slug, phone, total]);

  const submit = async (allowDuplicate: boolean) => {
    if (busy) return;
    if (missing || !trip) return setError(missing);
    setBusy(true);
    setError(null);
    setTwin(null);
    const res = await createBooking({
      trip,
      package: slug,
      typed_flight: legs[0].typed || (transit && legs[1].typed),
      terminal: legs[0].found?.terminal || null,
      guests: guests.map((g) => ({ name: g.name.trim(), kind: g.kind, age: g.age ? Number(g.age) : null })),
      phone: phone.trim(),
      email: email.trim() || null,
      notes: notes.trim() || null,
      gst_company: gst.company.trim() || null,
      gst_number: gst.number || null,
      gst_address: gst.address.trim() || null,
      expected_total: total,
      discount: off,
      discount_reason: off ? reason.trim() : null,
      allow_duplicate: allowDuplicate,
    });
    setBusy(false);
    if (!res.data) return setError(res.error || "The booking was not made.");
    if (res.data.duplicate) return setTwin(res.data.duplicate);
    setDone(res.data);
    window.scrollTo({ top: 0 });
    void refresh();
  };

  const again = () => {
    setDone(null);
    setAirport("");
    setLegs([emptyLeg, emptyLeg]);
    setSlug("");
    setGuests([newGuest()]);
    setPhone("");
    setEmail("");
    setNotes("");
    setGst({ company: "", number: "", address: "" });
    setDiscount("");
    setReason("");
  };

  if (done) {
    return (
      <Done
        result={done}
        name={guests[0].name.trim()}
        phone={/^\+/.test(phone.trim()) || phone.replace(/\D/g, "").length > 10 ? phone : `91${phone}`}
        summary={[chosen?.name, place?.city || airport, trip?.legs.map((l) => l.number).join(" and ")].filter(Boolean).join(", ")}
        onAgain={again}
      />
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit(false);
      }}
      className="grid items-start gap-5 pb-10 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="min-w-0 space-y-5">
        <Section title="Flight">
          <Problem text={loadError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Label text="Airport where we meet the guest">
              <select id="airport" value={airport} onChange={(e) => pickAirport(e.target.value)} className={inputClass}>
                <option value="">{airports ? "Choose airport" : "Loading…"}</option>
                {airports?.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.city || a.name} ({a.code})
                  </option>
                ))}
              </select>
            </Label>
            <fieldset disabled={!place}>
              <legend className="mb-1.5 text-[13px] font-medium text-slate-700">Service</legend>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 p-1">
                {JOURNEYS.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    aria-pressed={journey === j.id}
                    disabled={place && !place.journeys.includes(j.id)}
                    onClick={() => {
                      setJourney(j.id);
                      setLegs([emptyLeg, emptyLeg]);
                    }}
                    className={`h-8 rounded-md text-[13px] font-medium disabled:opacity-40 ${
                      journey === j.id ? "bg-[#0b1b2b] text-white" : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {j.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          {place && (
            <>
              <FlightLeg
                key={`${airport}-${journey}-1`}
                id="leg1"
                title={transit ? "Flight coming in" : undefined}
                journey={journey === "DEPARTURE" ? "DEPARTURE" : "ARRIVAL"}
                airport={airport}
                value={legs[0]}
                onChange={(leg) => setLegs((old) => [leg, old[1]])}
                minDay={todayKey()}
              />
              {transit && (
                <div className="border-t border-slate-100 pt-4">
                  <FlightLeg
                    key={`${airport}-${journey}-2`}
                    id="leg2"
                    title="Flight going out"
                    journey="DEPARTURE"
                    airport={airport}
                    value={legs[1]}
                    onChange={(leg) => setLegs((old) => [old[0], leg])}
                    minDay={legs[0].day || todayKey()}
                  />
                </div>
              )}
            </>
          )}
        </Section>

        <Section title="Package">
          {!trip ? (
            <p className="text-[13px] text-slate-500">Packages and prices show here once the flight is filled in.</p>
          ) : quoteError ? (
            <Problem text={quoteError} />
          ) : !packages ? (
            <p className="text-[13px] text-slate-500">Loading prices…</p>
          ) : packages.length === 0 ? (
            <p className="text-[13px] text-slate-600">No package is on sale for this flight at {airport}.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {packages.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  aria-pressed={slug === p.slug}
                  onClick={() => setSlug(p.slug)}
                  className={`rounded-lg border px-3 py-3 text-left ${
                    slug === p.slug ? "border-[#0c4a5b] ring-1 ring-[#0c4a5b]" : "border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900">{p.name}</span>
                    <span className="text-sm font-semibold tabular-nums text-slate-900">{formatCurrencyINR(p.perAdult)}</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">per adult</span>
                  {p.includes.length > 0 && (
                    <span className="mt-2 block text-xs leading-5 text-slate-600">{p.includes.slice(0, 5).join(", ")}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </Section>

        <Section title="Passengers">
          <ul className="space-y-3">
            {guests.map((g, i) => (
              <li key={g.key} className="grid grid-cols-[minmax(0,1fr)_72px_36px] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_96px_64px_36px]">
                <Label text={i === 0 ? "Full name of the main passenger" : `Passenger ${i + 1}`} className="col-span-3 sm:col-span-1">
                  <input value={g.name} onChange={(e) => setGuest(g.key, { name: e.target.value })} maxLength={100} autoComplete="off" className={inputClass} />
                </Label>
                <select
                  aria-label={`Type of passenger ${i + 1}`}
                  value={g.kind}
                  disabled={i === 0}
                  onChange={(e) => setGuest(g.key, { kind: e.target.value as GuestKind })}
                  className={inputClass}
                >
                  <option value="adult">Adult</option>
                  <option value="child">Child</option>
                  <option value="infant">Infant</option>
                </select>
                <input
                  aria-label={`Age of passenger ${i + 1}`}
                  placeholder="Age"
                  inputMode="numeric"
                  value={g.age}
                  onChange={(e) => setGuest(g.key, { age: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  className={inputClass}
                />
                {i > 0 ? (
                  <button
                    type="button"
                    aria-label={`Remove passenger ${i + 1}`}
                    onClick={() => setGuests((old) => old.filter((x) => x.key !== g.key))}
                    className="flex h-10 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            {guests.length < 10 && (
              <button type="button" onClick={() => setGuests((old) => [...old, newGuest()])} className={`${quietButton} inline-flex items-center gap-2`}>
                <Plus className="h-4 w-4" />
                Add passenger
              </button>
            )}
            <span className="text-xs text-slate-500">Children and infants are free, as on the website</span>
          </div>
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <Label text="Phone (WhatsApp)" hint="Outside India, start with + and the country code">
              <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} autoComplete="off" className={inputClass} />
            </Label>
            <Label text="Email (can be left empty)" hint="Without it the invoice goes only on WhatsApp">
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={160} autoComplete="off" className={inputClass} />
            </Label>
          </div>
          <Label text="Special requests (can be left empty)">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={2} className={`${inputClass} h-auto py-2`} />
          </Label>
          <details>
            <summary className="cursor-pointer text-[13px] font-medium text-slate-700">GST details for a company</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Label text="Company name">
                <input value={gst.company} onChange={(e) => setGst({ ...gst, company: e.target.value })} maxLength={160} className={inputClass} />
              </Label>
              <Label text="GST number">
                <input value={gst.number} onChange={(e) => setGst({ ...gst, number: e.target.value.toUpperCase().trim() })} maxLength={15} className={inputClass} />
              </Label>
              <Label text="Billing address" className="sm:col-span-2">
                <input value={gst.address} onChange={(e) => setGst({ ...gst, address: e.target.value })} maxLength={300} className={inputClass} />
              </Label>
            </div>
          </details>
        </Section>
      </div>

      <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-24">
        <h2 className="text-[15px] font-semibold text-slate-900">To pay</h2>
        {chosen ? (
          <dl className="space-y-2 text-[13px] text-slate-700">
            <div className="flex justify-between gap-3">
              <dt>
                {chosen.name}, {adults} adult{adults === 1 ? "" : "s"}
              </dt>
              <dd className="tabular-nums">{formatCurrencyINR(chosen.price)}</dd>
            </div>
            {chosen.expressFee > 0 && (
              <div className="flex justify-between gap-3">
                <dt>Short notice fee</dt>
                <dd className="tabular-nums">{formatCurrencyINR(chosen.expressFee)}</dd>
              </div>
            )}
            {off > 0 && (
              <div className="flex justify-between gap-3">
                <dt>Discount</dt>
                <dd className="tabular-nums">- {formatCurrencyINR(off)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-slate-100 pt-3">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="text-xl font-semibold tabular-nums text-slate-900">{formatCurrencyINR(total)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-[13px] text-slate-500">Choose a flight and a package.</p>
        )}

        {superAdmin && chosen && (
          <details open={off > 0 || undefined}>
            <summary className="cursor-pointer text-[13px] font-medium text-slate-700">Give a discount</summary>
            <div className="mt-3 space-y-3">
              <Label text="Discount in rupees">
                <input
                  id="discount"
                  inputMode="decimal"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ""))}
                  maxLength={9}
                  className={inputClass}
                />
              </Label>
              <Label text="Why">
                <input id="discount-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={inputClass} />
              </Label>
            </div>
          </details>
        )}

        {twin && (
          <div role="alert" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
            <p>
              <strong className="font-semibold">{twin.passengerName} already has this flight booked</strong> with the same phone number (
              {formatShortRef(twin.bookingRef)}, {twin.paid ? "paid" : "not paid"}).
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to={`/bookings/${twin.bookingRef}`} className={`${quietButton} inline-flex items-center`}>
                Open that booking
              </Link>
              <button type="button" disabled={busy} onClick={() => void submit(true)} className={quietButton}>
                Make a second one
              </button>
            </div>
          </div>
        )}
        <Problem text={error} />
        <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
          {busy ? "Making the booking…" : "Make booking and payment link"}
        </button>
        <p className="text-xs text-slate-500">The customer pays with the link. Nothing is confirmed before that.</p>
      </aside>
    </form>
  );
};
