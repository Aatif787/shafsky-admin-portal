/** Add a person, or change what a person may open. */

import React, { useState } from "react";
import { createStaff, updateStaff, type StaffMember } from "../../api/staff";
import { PERMISSIONS, SERVICES } from "../../auth/access";
import type { StaffAccess } from "../../types/auth";
import { PASSWORD_MIN_LENGTH, PasswordField } from "../ui/PasswordField";
import { GenerateButton, NewPasswordField, makeLoginId, makePassword } from "./NewPasswordField";
import { Actions, Problem, inputClass } from "./parts";

/** What the person is here for. Each one only fills in the ticks, which can still be changed. */
const JOBS: { label: string; help: string; access: StaffAccess | null }[] = [
  { label: "Operations", help: "Makes and handles bookings and airport work", access: { pages: ["bookings", "bookings_edit", "bookings_create", "operations"], services: null } },
  { label: "Airport team", help: "Sees airport bookings and updates airport work. No amounts", access: { pages: ["bookings", "operations"], services: ["airport"] } },
  { label: "Travel desk", help: "Hotel, tickets, transport and other requests", access: { pages: ["bookings", "bookings_edit", "money", "payment_links", "charter"], services: SERVICES.map((s) => s.id).filter((s) => s !== "airport") } },
  { label: "Finance", help: "Sees amounts and payments, makes payment links. Cannot change bookings", access: { pages: ["bookings", "money", "payment_links"], services: null } },
  { label: "Website and prices", help: "Service prices and website phone numbers", access: { pages: ["pricing", "contacts"], services: null } },
  { label: "Manager", help: "Everything except staff, activity and WhatsApp routing", access: null },
];

const BOOKING_PAGES = ["bookings_edit", "bookings_create", "money", "bin"];
const ALL_SERVICES = SERVICES.map((s) => s.id);

const Tick: React.FC<{ label: string; help?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }> = ({
  label,
  help,
  on,
  disabled,
  onChange,
}) => (
  <label className={`flex items-start gap-2.5 py-1.5 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
    <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0c4a5b]" />
    <span className="text-[13px]">
      <span className="font-medium text-slate-900">{label}</span>
      {help && <span className="block text-xs text-slate-500">{help}</span>}
    </span>
  </label>
);

export interface Created {
  person: StaffMember;
  password: string;
}

export const StaffForm: React.FC<{
  person?: StaffMember;
  onCreated?: (made: Created) => void;
  onSaved?: () => void;
  onCancel: () => void;
}> = ({ person, onCreated, onSaved, onCancel }) => {
  const [name, setName] = useState(person?.name || "");
  const [loginId, setLoginId] = useState("");
  const [job, setJob] = useState(person?.job || "");
  const [full, setFull] = useState(person ? person.access === null : false);
  const [pages, setPages] = useState<string[]>(person?.access?.pages || []);
  const [services, setServices] = useState<string[]>(person?.access?.services || ALL_SERVICES);
  const [password, setPassword] = useState(makePassword);
  const [mine, setMine] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = (preset: (typeof JOBS)[number]) => {
    setJob(preset.label);
    setFull(preset.access === null);
    setPages(preset.access?.pages || []);
    setServices(preset.access?.services || ALL_SERVICES);
  };

  const togglePage = (id: string, on: boolean) =>
    setPages((old) => {
      const next = new Set(old);
      if (on) {
        next.add(id);
        if (BOOKING_PAGES.includes(id)) next.add("bookings");
      } else {
        next.delete(id);
        if (id === "bookings") BOOKING_PAGES.forEach((p) => next.delete(p));
      }
      return PERMISSIONS.map((p) => p.id).filter((p) => next.has(p));
    });

  const usesServices = pages.some((p) => ["bookings", "operations", "charter"].includes(p));
  const clash = full
    ? ""
    : pages.includes("operations") && !services.includes("airport")
      ? "Live operations needs the Airport service."
      : pages.includes("bookings_create") && !services.includes("airport")
        ? "Making bookings needs the Airport service."
      : pages.includes("charter") && !services.includes("charter")
        ? "Charter desk needs the Charter service."
        : "";

  const missing = !name.trim()
    ? "Write the person's name."
    : !person && !/^[a-z0-9][a-z0-9._@+-]{2,}$/.test(loginId)
      ? "The login ID needs 3 or more letters or numbers, without spaces."
      : !full && pages.length === 0
        ? "Tick at least one thing this person may open."
        : !full && usesServices && services.length === 0
          ? "Tick at least one service."
          : !person && password.length < PASSWORD_MIN_LENGTH
            ? `The password needs ${PASSWORD_MIN_LENGTH} characters.`
            : !person && !mine
              ? "Enter your own password."
              : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (missing) return setError(missing);
    setBusy(true);
    setError(null);
    const access = full
      ? null
      : { pages, services: !usesServices || services.length === ALL_SERVICES.length ? null : services };
    const details = { name: name.trim(), job: job.trim(), access };
    const res = person
      ? await updateStaff(person.id, details)
      : await createStaff({ ...details, email: loginId, newPassword: password, yourPassword: mine });
    setBusy(false);
    if (!res.data) return setError(res.error || "It could not be saved.");
    if (person) onSaved?.();
    else onCreated?.({ person: res.data, password });
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus autoComplete="off" className={inputClass} />
        </label>
        {!person && (
          <div>
            <label htmlFor="staff-login-id" className="mb-1.5 block text-[13px] font-medium text-slate-700">
              Login ID
            </label>
            <div className="flex gap-2">
              <input
                id="staff-login-id"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value.trim().toLowerCase())}
                maxLength={160}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={busy}
                className={inputClass}
              />
              <GenerateButton onClick={() => setLoginId(makeLoginId(name))} disabled={busy} />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">Choose any ID, or generate one. Example: rahul or rahul.ops</p>
          </div>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-slate-700">What is this person here for?</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {JOBS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              aria-pressed={job === preset.label}
              onClick={() => choose(preset)}
              className={`rounded-lg border px-3 py-2.5 text-left ${
                job === preset.label ? "border-[#0c4a5b] ring-1 ring-[#0c4a5b]" : "border-slate-200 hover:border-slate-400"
              }`}
            >
              <span className="block text-[13px] font-semibold text-slate-900">{preset.label}</span>
              <span className="block text-xs text-slate-500">{preset.help}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-[13px] font-medium text-slate-700">Can open</legend>
        <Tick
          label="Everything"
          help="All pages below, all services. Never staff, activity or WhatsApp routing"
          on={full}
          onChange={setFull}
        />
        {!full && (
          <div className="grid gap-x-6 border-t border-slate-100 pt-1 sm:grid-cols-2">
            {PERMISSIONS.map((p) => (
              <Tick key={p.id} label={p.label} help={p.help} on={pages.includes(p.id)} onChange={(on) => togglePage(p.id, on)} />
            ))}
          </div>
        )}
      </fieldset>

      {!full && usesServices && (
        <fieldset>
          <legend className="mb-1 text-[13px] font-medium text-slate-700">Bookings of which services</legend>
          <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-4">
            {SERVICES.map((s) => (
              <Tick
                key={s.id}
                label={s.label}
                on={services.includes(s.id)}
                onChange={(on) => setServices((old) => ALL_SERVICES.filter((id) => (id === s.id ? on : old.includes(id))))}
              />
            ))}
          </div>
          {clash && <p className="mt-1 text-xs text-amber-800">{clash}</p>}
        </fieldset>
      )}

      {!person && (
        <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <NewPasswordField id="new-staff-password" value={password} onChange={setPassword} disabled={busy} />
          <PasswordField
            id="my-password"
            label="Your own password"
            value={mine}
            onChange={setMine}
            autoComplete="current-password"
            disabled={busy}
            hint="To confirm it is you"
          />
        </div>
      )}

      <Problem text={error} />
      <Actions busy={busy} label={person ? "Save access" : "Create login"} onCancel={onCancel} />
    </form>
  );
};

