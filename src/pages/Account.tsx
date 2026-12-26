import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { changePassword, checkOldPassword } from "../api/auth";
import { Link } from "react-router-dom";
import {
  PASSWORD_MIN_LENGTH as MIN_LENGTH,
  PasswordField,
  lengthProblem,
} from "../components/ui/PasswordField";

export const Account: React.FC = () => {
  const { user } = useAuth();
  const [verified, setVerified] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="max-w-xl space-y-6 pb-10">
      <div>
        <p className="text-[15px] font-semibold text-slate-900">{user?.email}</p>
        <p className="text-[13px] text-slate-500">Super admin</p>
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-[15px] font-semibold text-slate-900">Change my password</h2>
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
                  : lengthProblem(password)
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

      <p className="text-[13px] text-slate-600">
        Passwords of other people are on the{" "}
        <Link to="/team" className="font-semibold text-[#0c4a5b] hover:underline">
          Staff
        </Link>{" "}
        page.
      </p>
    </div>
  );
};
