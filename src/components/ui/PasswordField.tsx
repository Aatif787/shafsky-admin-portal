import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export const PASSWORD_MIN_LENGTH = 12;

export function lengthProblem(password: string): string | undefined {
  const missing = PASSWORD_MIN_LENGTH - password.length;
  if (!password || missing <= 0) return undefined;
  return `${missing} more character${missing === 1 ? "" : "s"} needed`;
}

export const PasswordField: React.FC<{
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
