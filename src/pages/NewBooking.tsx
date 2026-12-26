import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Plus, X } from "lucide-react";
import {
  createBooking,
  getPackages,
  getServiceAirports,
  type Airport,
  type GuestKind,
  type Journey,
  type NewBookingResult,
  type Offer,
  type ServiceAirport,
  type Trip,
} from "../api/newBooking";
import { useAuth } from "../auth/useAuth";
import { useBookingBoard } from "../context/BookingBoardContext";
import { AirportField, airportText } from "../components/bookings/AirportField";
import { FlightLeg, Label, emptyLeg, toTripLeg, type LegState, type Needs } from "../components/bookings/FlightLeg";
import { ShareLink } from "../components/bookings/ShareLink";
import { Problem, inputClass, primaryButton, quietButton } from "../components/staff/parts";
import { formatCurrencyINR } from "../lib/dateUtils";
import { formatShortRef } from "../lib/formatBooking";
import { todayKey } from "../lib/staffText";

const SERVICE_NAME: Record<Journey, string> = { DEPARTURE: "Departure", TRANSIT: "Transit", ARRIVAL: "Arrival" };
const inWords = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0] || "");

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
  const [from, setFrom] = useState<Airport | null>(null);
  const [to, setTo] = useState<Airport | null>(null);
  const [hub, setHub] = useState("");
  const [ticks, setTicks] = useState<Journey[]>([]);
  const [legs, setLegs] = useState<[LegState, LegState]>([emptyLeg, emptyLeg]);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [slugs, setSlugs] = useState<Partial<Record<Journey, string>>>({});
  const [guests, setGuests] = useState<Guest[]>(() => [newGuest()]);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [gst, setGst] = useState({ company: "", number: "", address: "" });
  const [ownAmount, setOwnAmount] = useState("");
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

  const adults = guests.filter((g) => g.kind === "adult").length;
  const sells = (code: string | undefined, service: Journey) => Boolean(airports?.find((a) => a.code === code)?.journeys.includes(service));
  const hubs = (airports || []).filter((a) => a.journeys.includes("TRANSIT") && a.code !== from?.code && a.code !== to?.code);
  const offered = { DEPARTURE: sells(from?.code, "DEPARTURE"), TRANSIT: Boolean(from && to && hubs.length), ARRIVAL: sells(to?.code, "ARRIVAL") };
  const key = (["DEPARTURE", "TRANSIT", "ARRIVAL"] as Journey[]).filter((s) => ticks.includes(s) && offered[s]).join(" ");
  const services = useMemo(() => (key ? (key.split(" ") as Journey[]) : []), [key]);
  const transit = services.includes("TRANSIT");
  const middle = transit && hubs.some((a) => a.code === hub) ? hub : "";
  const sameAirport = Boolean(from && to && from.code === to.code);
  const readyForFlights = Boolean(from && to && !sameAirport && services.length && (!transit || middle));

  const needs = useMemo<[Needs, Needs]>(() => {
    const leaves = services.includes("DEPARTURE");
    const lands = services.includes("ARRIVAL");
    return transit
      ? [{ departs: leaves, arrives: true }, { departs: true, arrives: lands }]
      : [{ departs: leaves, arrives: lands }, { departs: false, arrives: false }];
  }, [services, transit]);

  const trip = useMemo<Trip | null>(() => {
    if (!readyForFlights || !from || !to) return null;
    const first = toTripLeg(legs[0], from.code, middle || to.code, needs[0]);
    const second = transit ? toTripLeg(legs[1], middle, to.code, needs[1]) : null;
    if (!first || (transit && !second)) return null;
    return { services, legs: second ? [first, second] : [first], adults: Math.max(1, adults) };
  }, [readyForFlights, from, to, middle, transit, services, needs, legs, adults]);

  // Prices always come from the server, for exactly this flight and number of adults.
  useEffect(() => {
    setOffers(null);
    setQuoteError(null);
    if (!trip) return;
    let stale = false;
    const timer = window.setTimeout(async () => {
      const res = await getPackages(trip);
      if (stale) return;
      if (res.data) setOffers(res.data.services);
      else setQuoteError(res.error);
    }, 300);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [trip]);

  const chosen = (offers || []).map((o) => ({ ...o, picked: o.packages.find((p) => p.slug === slugs[o.service]) }));
  const priced = chosen.length > 0 && chosen.every((c) => c.picked);
  const usual = priced ? Math.round(chosen.reduce((sum, c) => sum + (c.picked?.total || 0), 0) * 100) / 100 : 0;
  const shortNotice = chosen.reduce((sum, c) => sum + (c.picked?.expressFee || 0), 0);
  const own = superAdmin && ownAmount ? Number(ownAmount) : null;
  const differs = own !== null && own !== usual;
  const total = own ?? usual;

  /** A flight belongs to its two airports, so it is cleared when they change. */
  const setPlaces = (part: { from?: Airport | null; to?: Airport | null; hub?: string }) => {
    if (part.from !== undefined) setFrom(part.from);
    if (part.to !== undefined) setTo(part.to);
    if (part.hub !== undefined) setHub(part.hub);
    setLegs([emptyLeg, emptyLeg]);
  };

  const tick = (service: Journey) => {
    setTicks((old) => (old.includes(service) ? old.filter((s) => s !== service) : [...old, service]));
    if (service === "TRANSIT") setLegs([emptyLeg, emptyLeg]);
  };

  const setGuest = (key: number, part: Partial<Guest>) =>
    setGuests((old) => old.map((g) => (g.key === key ? { ...g, ...part } : g)));

  const unpicked = chosen.find((c) => !c.picked);
  const missing = !from || !to
    ? "Choose both airports."
    : sameAirport
      ? "The two airports must be different."
      : !services.length
        ? "Tick at least one service."
        : transit && !middle
          ? "Choose the transit airport."
          : !trip
            ? "Find the flight, or type its details."
            : !offers
              ? quoteError || "Wait until the prices are loaded."
              : unpicked
                ? `Choose a package for the ${unpicked.service.toLowerCase()} at ${unpicked.airport}.`
        : guests.some((g) => !/^[A-Za-z][A-Za-z\s]+$/.test(g.name.trim()))
          ? "Write every passenger's full name, letters only."
          : guests[0].kind !== "adult"
            ? "The first passenger must be an adult."
            : phone.replace(/\D/g, "").length < 10
              ? "Enter the customer's phone number."
              : gst.number && !/^[0-9A-Z]{15}$/.test(gst.number)
                ? "The GST number has 15 letters and numbers."
                : own !== null && (own < 1 || own > 1000000)
                  ? "The amount must be between ₹1 and ₹10,00,000."
                  : differs && reason.trim().length < 3
                    ? "Write why the amount is different."
                    : "";

  // A message about the form is gone as soon as the form changes.
  useEffect(() => {
    setError(null);
    setTwin(null);
  }, [missing, trip, slugs, phone, total]);

  const submit = async (allowDuplicate: boolean) => {
    if (busy) return;
    if (missing || !trip) return setError(missing);
    setBusy(true);
    setError(null);
    setTwin(null);
    const res = await createBooking({
      trip,
      packages: Object.fromEntries(services.map((s) => [s, slugs[s]])),
      typed_flight: !legs[0].found || (transit && !legs[1].found),
      guests: guests.map((g) => ({ name: g.name.trim(), kind: g.kind, age: g.age ? Number(g.age) : null })),
      phone: phone.trim(),
      email: email.trim() || null,
      notes: notes.trim() || null,
      gst_company: gst.company.trim() || null,
      gst_number: gst.number || null,
      gst_address: gst.address.trim() || null,
      expected_total: usual,
      amount: differs ? own : null,
      amount_reason: differs ? reason.trim() : null,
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
    setPlaces({ from: null, to: null, hub: "" });
    setTicks([]);
    setSlugs({});
    setGuests([newGuest()]);
    setPhone("");
    setEmail("");
    setNotes("");
    setGst({ company: "", number: "", address: "" });
    setOwnAmount("");
    setReason("");
  };

  if (done) {
    return (
      <Done
        result={done}
        name={guests[0].name.trim()}
        phone={/^\+/.test(phone.trim()) || phone.replace(/\D/g, "").length > 10 ? phone : `91${phone}`}
        summary={[
          inWords(chosen.map((c) => `${SERVICE_NAME[c.service]} at ${c.airport} (${c.picked?.name})`)),
          trip?.legs.map((l) => l.number).join(" and "),
        ]
          .filter(Boolean)
          .join(", ")}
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
        <Section title="Trip">
          <Problem text={loadError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <AirportField id="from" label="From" value={from} onChange={(a) => setPlaces({ from: a })} ours={airports || []} />
            <AirportField id="to" label="To" value={to} onChange={(a) => setPlaces({ to: a })} ours={airports || []} />
          </div>
          {sameAirport && <Problem text="The two airports must be different." />}
          <fieldset disabled={!from || !to || sameAirport}>
            <legend className="mb-1.5 text-[13px] font-medium text-slate-700">Services (tick one or more)</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {(["DEPARTURE", "TRANSIT", "ARRIVAL"] as Journey[]).map((s) => {
                const where = s === "DEPARTURE" ? from : s === "ARRIVAL" ? to : null;
                const note =
                  !from || !to
                    ? "Choose both airports first"
                    : s === "TRANSIT"
                      ? "Between two flights"
                      : offered[s]
                        ? `At ${where?.city || where?.code}`
                        : `We do not work at ${where?.code}`;
                return (
                  <label
                    key={s}
                    className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 ${
                      services.includes(s) ? "border-[#0c4a5b] ring-1 ring-[#0c4a5b]" : "border-slate-200"
                    } ${from && to && offered[s] ? "cursor-pointer hover:border-slate-400" : "opacity-60"}`}
                  >
                    <input
                      type="checkbox"
                      name={s}
                      checked={services.includes(s)}
                      disabled={!offered[s]}
                      onChange={() => tick(s)}
                      className="mt-0.5 h-4 w-4 accent-[#0c4a5b]"
                    />
                    <span>
                      <span className="block text-[13px] font-semibold text-slate-900">{SERVICE_NAME[s]}</span>
                      <span className="block text-xs text-slate-600">{note}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {transit && (
            <Label text="Transit airport" className="sm:max-w-[calc(50%-0.5rem)]">
              <select id="hub" value={middle} onChange={(e) => setPlaces({ hub: e.target.value })} className={inputClass}>
                <option value="">Choose airport</option>
                {hubs.map((a) => (
                  <option key={a.code} value={a.code}>
                    {airportText(a)}
                  </option>
                ))}
              </select>
            </Label>
          )}
          {readyForFlights && from && to && (
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <FlightLeg
                key={`${from.code}-${middle || to.code}-1`}
                id="leg1"
                title={transit ? "First flight" : undefined}
                origin={from.code}
                destination={middle || to.code}
                needs={needs[0]}
                value={legs[0]}
                onChange={(leg) => setLegs((old) => [leg, old[1]])}
                minDay={todayKey()}
              />
              {transit && (
                <div className="border-t border-slate-100 pt-4">
                  <FlightLeg
                    key={`${middle}-${to.code}-2`}
                    id="leg2"
                    title="Second flight"
                    origin={middle}
                    destination={to.code}
                    needs={needs[1]}
                    value={legs[1]}
                    onChange={(leg) => setLegs((old) => [old[0], leg])}
                    minDay={legs[0].day || todayKey()}
                  />
                </div>
              )}
            </div>
          )}
        </Section>

        <Section title={services.length > 1 ? "Packages" : "Package"}>
          {!trip ? (
            <p className="text-[13px] text-slate-600">Packages and prices show here once the flight is filled in.</p>
          ) : quoteError ? (
            <Problem text={quoteError} />
          ) : !offers ? (
            <p className="text-[13px] text-slate-600">Loading prices…</p>
          ) : (
            offers.map((o) => (
              <div key={o.service} role="group" aria-label={`${SERVICE_NAME[o.service]} at ${o.airport}`} className="space-y-2">
                {offers.length > 1 && (
                  <h3 className="text-[13px] font-semibold text-slate-900">
                    {SERVICE_NAME[o.service]} at {o.airport}
                  </h3>
                )}
                {o.packages.length === 0 ? (
                  <p className="text-[13px] text-slate-600">
                    No package is on sale for the {o.service.toLowerCase()} at {o.airport} on this trip.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {o.packages.map((p) => (
                      <button
                        key={p.slug}
                        type="button"
                        aria-pressed={slugs[o.service] === p.slug}
                        onClick={() => setSlugs((old) => ({ ...old, [o.service]: p.slug }))}
                        className={`rounded-lg border px-3 py-3 text-left ${
                          slugs[o.service] === p.slug ? "border-[#0c4a5b] ring-1 ring-[#0c4a5b]" : "border-slate-200 hover:border-slate-400"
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
              </div>
            ))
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
        {chosen.some((c) => c.picked) ? (
          <dl className="space-y-2 text-[13px] text-slate-700">
            {chosen.map((c) => (
              <div key={c.service} className="flex justify-between gap-3">
                <dt>
                  {SERVICE_NAME[c.service]} at {c.airport}
                  <span className="block text-xs text-slate-500">
                    {c.picked ? `${c.picked.name}, ${adults} adult${adults === 1 ? "" : "s"}` : "No package chosen yet"}
                  </span>
                </dt>
                <dd className="tabular-nums">{c.picked ? formatCurrencyINR(c.picked.price) : ""}</dd>
              </div>
            ))}
            {shortNotice > 0 && (
              <div className="flex justify-between gap-3">
                <dt>Short notice fee</dt>
                <dd className="tabular-nums">{formatCurrencyINR(shortNotice)}</dd>
              </div>
            )}
            {priced && differs && (
              <div className="flex justify-between gap-3 border-t border-slate-100 pt-3">
                <dt>Usual price</dt>
                <dd className="tabular-nums line-through">{formatCurrencyINR(usual)}</dd>
              </div>
            )}
            {priced && (
              <div className={`flex items-baseline justify-between gap-3 ${differs ? "" : "border-t border-slate-100 pt-3"}`}>
                <dt className="font-semibold text-slate-900">Customer pays</dt>
                <dd className="text-xl font-semibold tabular-nums text-slate-900">{formatCurrencyINR(total)}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-[13px] text-slate-600">Choose the flight and a package.</p>
        )}

        {superAdmin && priced && (
          <details open={ownAmount !== "" || undefined}>
            <summary className="cursor-pointer text-[13px] font-medium text-slate-700">Set your own amount</summary>
            <div className="mt-3 space-y-3">
              <Label text="Amount in rupees" hint="The payment link is made for this amount">
                <input
                  id="own-amount"
                  inputMode="numeric"
                  value={ownAmount}
                  onChange={(e) => setOwnAmount(e.target.value.replace(/\D/g, "").replace(/^0+/, ""))}
                  maxLength={7}
                  className={inputClass}
                />
              </Label>
              <Label text="Why">
                <input id="amount-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={inputClass} />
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
        {can("payment_links") && (
          <p className="border-t border-slate-100 pt-4 text-[13px] text-slate-600">
            Only need a payment, without a booking?{" "}
            <Link to="/payment-links?new=1" className="font-semibold text-[#0c4a5b] hover:underline">
              Make a link for any amount
            </Link>
          </p>
        )}
      </aside>
    </form>
  );
};
