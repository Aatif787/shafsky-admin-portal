import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { getStaffAccounts, setStaffPassword, type StaffAccount } from "../../api/staffAccounts";
import { PASSWORD_MIN_LENGTH, PasswordField, lengthProblem } from "../ui/PasswordField";

const roleLabel = (role: string) => {
  const text = role.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const StaffPasswordForm: React.FC<{
  account: StaffAccount;
  onDone: () => void;
  onCancel: () => void;
}> = ({ account, onDone, onCancel }) => {
  const [mine, setMine] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = Boolean(mine) && password.length >= PASSWORD_MIN_LENGTH && password === again;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setError(null);
    const result = await setStaffPassword(account.id, mine, password);
    setBusy(false);
    if (result.ok) onDone();
    else setError(result.error);
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <PasswordField
        id="staff-new-password"
        label="New password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        autoFocus
        disabled={busy}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
        problem={lengthProblem(password)}
      />
      <PasswordField
        id="staff-new-password-again"
        label="New password again"
        value={again}
        onChange={setAgain}
        autoComplete="new-password"
        disabled={busy}
        problem={again && again !== password ? "The two passwords do not match." : undefined}
      />
      <PasswordField
        id="staff-your-password"
        label="Your own password"
        value={mine}
        onChange={setMine}
        autoComplete="current-password"
        disabled={busy}
        hint="The super admin password you signed in with"
      />
      {error && (
        <p role="alert" className="text-[13px] font-medium text-rose-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || !ready}
          className="h-10 rounded-lg bg-[#0b1b2b] px-4 text-[13px] font-semibold text-white hover:bg-[#132c45] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Updating…" : "Update password"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-10 rounded-lg px-3 text-[13px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </button>
      </div>
      <p className="text-xs text-slate-500">This account will be signed out on every device.</p>
    </form>
  );
};

export const StaffPasswords: React.FC = () => {
  const [accounts, setAccounts] = useState<StaffAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await getStaffAccounts();
    if (res.data) setAccounts(res.data);
    else setError(res.error || "Staff accounts could not be loaded.");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-[15px] font-semibold text-slate-900">Staff passwords</h2>

      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-rose-700">
          {error}{" "}
          <button type="button" onClick={() => void load()} className="font-semibold underline">
            Try again
          </button>
        </p>
      ) : !accounts ? (
        <p className="mt-3 text-[13px] text-slate-500">Loading…</p>
      ) : accounts.length === 0 ? (
        <p className="mt-3 text-[13px] text-slate-500">There are no staff accounts yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {accounts.map((account) => (
            <li key={account.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="break-all text-[13px] font-medium text-slate-900">{account.email}</p>
                  <p className="text-xs text-slate-500">
                    {account.name ? `${account.name}, ` : ""}
                    {roleLabel(account.role)}
                    {account.isActive ? "" : " (switched off)"}
                  </p>
                </div>
                {openId !== account.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(account.id);
                      setDoneId(null);
                    }}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Change password
                  </button>
                )}
              </div>
              {doneId === account.id && (
                <p role="status" className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Password changed. Give the new one to this person.
                </p>
              )}
              {openId === account.id && (
                <StaffPasswordForm
                  account={account}
                  onCancel={() => setOpenId(null)}
                  onDone={() => {
                    setOpenId(null);
                    setDoneId(account.id);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
