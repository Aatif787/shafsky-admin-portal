import React, { useState } from "react";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { changePassword, checkOldPassword } from "../api/auth";

const MIN_LENGTH = 12;

const PasswordField: React.FC<{
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  hint?: string;
  problem?: string;
  autoFocus?: boolean;
  disabled?: boolean;
}> = ({ id, label, value, onChange, autoComplete, hint, problem, autoFocus, disabled }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          disabled={disabled}
          maxLength={72}
          aria-invalid={Boolean(problem)}
          aria-describedby={hint || problem ? `${id}-note` : undefined}
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-3 pr-11 text-sm text-slate-900 focus:border-[#0c4a5b] focus:outline-none focus:ring-2 focus:ring-[#0c4a5b]/15 disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center text-slate-400 hover:text-slate-700"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {(problem || hint) && (
        <p id={`${id}-note`} className={`mt-1.5 text-xs ${problem ? "text-rose-700" : "text-slate-500"}`}>
          {problem || hint}
        </p>
      )}
    </div>
  );
};

export const Account: React.FC = () => {
  const { user } = useAuth();
  const [verified, setVerified] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tooShort = password.length > 0 && password.length < MIN_LENGTH;
  const same = password.length > 0 && password === oldPassword;
  const differs = again.length > 0 && again !== password;
  const ready = password.length >= MIN_LENGTH && !same && again === password;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || (verified ? !ready : !oldPassword)) return;
    setBusy(true);
    setError(null);
    const result = verified
      ? await changePassword(oldPassword, password)
      : await checkOldPassword(oldPassword);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    if (!verified) {
      setBusy(false);
      setVerified(true);
      return;
    }
    // The server has ended this session, so start again from the sign-in page.
    window.location.assign("/login?password=changed");
  };

  const button =
    "h-10 rounded-lg bg-[#0b1b2b] px-4 text-[13px] font-semibold text-white hover:bg-[#132c45] disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="max-w-md space-y-6 pb-10">
      <div>
        <p className="text-[15px] font-semibold text-slate-900">{user?.email}</p>
        <p className="text-[13px] text-slate-500">Super admin</p>
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-[15px] font-semibold text-slate-900">Change password</h2>
        {/* Lets a password manager save the new password for the right account. */}
        <input type="email" name="username" autoComplete="username" value={user?.email || ""} readOnly hidden />

        {verified ? (
          <>
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              Old password is correct
            </p>
            <PasswordField
              id="new-password"
              label="New password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              autoFocus
              disabled={busy}
              hint={`At least ${MIN_LENGTH} characters`}
              problem={
                same
                  ? "This is the old password. Choose a different one."
                  : tooShort
                    ? `${MIN_LENGTH - password.length} more character${MIN_LENGTH - password.length === 1 ? "" : "s"} needed`
                    : undefined
              }
            />
            <PasswordField
              id="new-password-again"
              label="New password again"
              value={again}
              onChange={setAgain}
              autoComplete="new-password"
              disabled={busy}
              problem={differs ? "The two passwords do not match." : undefined}
            />
          </>
        ) : (
          <PasswordField
            id="old-password"
            label="Old password"
            value={oldPassword}
            onChange={setOldPassword}
            autoComplete="current-password"
            disabled={busy}
          />
        )}

        {error && (
          <p role="alert" className="text-[13px] font-medium text-rose-700">
            {error}
          </p>
        )}

        <button type="submit" className={button} disabled={busy || (verified ? !ready : !oldPassword)}>
          {verified ? (busy ? "Updating…" : "Update password") : busy ? "Checking…" : "Verify old password"}
        </button>
        {verified && (
          <p className="text-xs text-slate-500">
            This account will be signed out on every device. Sign in again with the new password.
          </p>
        )}
      </form>
    </div>
  );
};
