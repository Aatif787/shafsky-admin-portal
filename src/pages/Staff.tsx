import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, UserPlus } from "lucide-react";
import { getStaff, setStaffActive, setStaffPassword, type StaffMember } from "../api/staff";
import { describeAccess } from "../auth/access";
import { StaffForm, type Created } from "../components/staff/StaffForm";
import { NewPasswordField, makePassword } from "../components/staff/NewPasswordField";
import { Actions, Problem, primaryButton, quietButton } from "../components/staff/parts";
import { PASSWORD_MIN_LENGTH, PasswordField } from "../components/ui/PasswordField";
import { ago, presenceText } from "../lib/staffText";

const DOT = { online: "bg-emerald-500", away: "bg-amber-400", offline: "bg-slate-300" };

/** The only time a password is shown, so it stays until the super admin closes it. */
const LoginDetails: React.FC<{ made: Created; fresh: boolean; onClose: () => void }> = ({ made, fresh, onClose }) => {
  const [copied, setCopied] = useState(false);
  const text = `Shafsky Admin Portal\n${window.location.origin}\nLogin ID: ${made.person.email}\nPassword: ${made.password}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // No clipboard access. The details are on screen to copy by hand.
    }
  };
  return (
    <section role="status" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
      <h2 className="text-[15px] font-semibold text-emerald-900">
        {fresh ? `${made.person.name}'s login is ready` : `${made.person.name || made.person.email} has a new password`}
      </h2>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[13px] leading-6 text-emerald-900">{text}</pre>
      <p className="text-[13px] text-emerald-900">Send it to this person only. The password is not shown again.</p>
      <div className="flex gap-2">
        <button type="button" onClick={copy} className={`${primaryButton} inline-flex items-center gap-2`}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy login details"}
        </button>
        <button type="button" onClick={onClose} className="h-10 rounded-lg px-3 text-[13px] font-medium text-emerald-900 hover:underline">
          Done
        </button>
      </div>
    </section>
  );
};

const PasswordForm: React.FC<{ person: StaffMember; onDone: (made: Created) => void; onCancel: () => void }> = ({
  person,
  onDone,
  onCancel,
}) => {
  const [password, setPassword] = useState(makePassword);
  const [mine, setMine] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < PASSWORD_MIN_LENGTH) return setError(`The password needs ${PASSWORD_MIN_LENGTH} characters.`);
    if (!mine) return setError("Enter your own password.");
    setBusy(true);
    setError(null);
    const res = await setStaffPassword(person.id, mine, password);
    setBusy(false);
    if (res.data) onDone({ person, password });
    else setError(res.error || "The password was not changed.");
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <NewPasswordField id="reset-password" value={password} onChange={setPassword} disabled={busy} />
        <PasswordField
          id="reset-my-password"
          label="Your own password"
          value={mine}
          onChange={setMine}
          autoComplete="current-password"
          autoFocus
          disabled={busy}
          hint="To confirm it is you"
        />
      </div>
      <Problem text={error} />
      <Actions busy={busy} label="Set new password" onCancel={onCancel} />
      <p className="text-xs text-slate-500">This person will be signed out on every device.</p>
    </form>
  );
};

type Open = { id: string; what: "access" | "password" | "off" } | null;

export const Staff: React.FC = () => {
  const [people, setPeople] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);
  const [made, setMade] = useState<{ made: Created; fresh: boolean } | null>(null);

  const load = useCallback(async () => {
    const res = await getStaff();
    if (res.data) setPeople(res.data);
    setError(res.data ? null : res.error || "Staff could not be loaded.");
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const start = (next: Open) => {
    setOpen(next);
    setRowError(null);
    setAdding(false);
  };

  const finish = (result?: { made: Created; fresh: boolean }) => {
    setOpen(null);
    setAdding(false);
    if (result) {
      setMade(result);
      window.scrollTo({ top: 0 });
    }
    void load();
  };

  const switchTo = async (person: StaffMember, active: boolean) => {
    setBusy(true);
    const res = await setStaffActive(person.id, active);
    setBusy(false);
    if (res.data) finish();
    else {
      setOpen({ id: person.id, what: "off" });
      setRowError(res.error);
    }
  };

  const online = people?.filter((p) => p.isActive && p.status !== "offline").length || 0;

  return (
    <div className="max-w-4xl space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-slate-600">
          {people ? `${people.length} ${people.length === 1 ? "person" : "people"}, ${online} online now` : "Loading…"}
        </p>
        {!adding && (
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setOpen(null);
              setMade(null);
            }}
            className={`${primaryButton} inline-flex items-center gap-2`}
          >
            <UserPlus className="h-4 w-4" />
            Add staff
          </button>
        )}
      </div>

      {made && <LoginDetails made={made.made} fresh={made.fresh} onClose={() => setMade(null)} />}

      {adding && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-[15px] font-semibold text-slate-900">Add staff</h2>
          <StaffForm onCreated={(m) => finish({ made: m, fresh: true })} onCancel={() => setAdding(false)} />
        </section>
      )}

      {error && (
        <p role="alert" className="text-[13px] text-rose-700">
          {error}{" "}
          <button type="button" onClick={() => void load()} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}

      {people && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {people.map((person) => {
            const what = open?.id === person.id ? open.what : null;
            return (
              <li key={person.id} className="px-5 py-4">
                <div className={`flex flex-wrap items-start justify-between gap-x-6 gap-y-3 ${person.isActive ? "" : "opacity-60"}`}>
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-slate-900">
                      <span className="break-all">{person.name || person.email}</span>
                      <span className="text-[13px] font-normal text-slate-500">
                        {person.canManage ? person.job || "Admin" : "Super admin"}
                      </span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 text-[13px] text-slate-700">
                      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOT[person.isActive ? person.status : "offline"]}`} />
                      {presenceText(person)}
                    </p>
                    <p className="mt-1.5 break-words text-xs text-slate-500">
                      {person.name && <span className="break-all">{person.email}. </span>}
                      {person.lastLoginAt && `Signed in ${ago(person.lastLoginAt)}. `}
                      {person.canManage ? `${describeAccess(person.access)}.` : "Everything."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/activity?user=${person.id}`} className={`${quietButton} inline-flex items-center`}>
                      Activity
                    </Link>
                    {person.canManage && (
                      <>
                        <button type="button" className={quietButton} onClick={() => start({ id: person.id, what: "access" })}>
                          Access
                        </button>
                        <button type="button" className={quietButton} onClick={() => start({ id: person.id, what: "password" })}>
                          Password
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className={quietButton}
                          onClick={() => (person.isActive ? start({ id: person.id, what: "off" }) : void switchTo(person, true))}
                        >
                          {person.isActive ? "Switch off" : "Switch on"}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {what && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    {what === "access" && <StaffForm person={person} onSaved={() => finish()} onCancel={() => setOpen(null)} />}
                    {what === "password" && (
                      <PasswordForm person={person} onDone={(m) => finish({ made: m, fresh: false })} onCancel={() => setOpen(null)} />
                    )}
                    {what === "off" && (
                      <div className="space-y-3">
                        <p className="text-[13px] text-slate-700">
                          {person.name || person.email} will be signed out now and cannot sign in until you switch the login on
                          again. Past activity stays.
                        </p>
                        <Problem text={rowError} />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void switchTo(person, false)}
                            className="h-10 rounded-lg bg-rose-700 px-4 text-[13px] font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                          >
                            Switch off login
                          </button>
                          <button type="button" onClick={() => setOpen(null)} className="h-10 rounded-lg px-3 text-[13px] font-medium text-slate-600 hover:bg-slate-100">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-slate-500">
        Online means the portal is open. Activity is kept for one year and nobody can edit it here. Tell your staff that their work in the portal is recorded.
      </p>
    </div>
  );
};
