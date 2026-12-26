import React from "react";
import { RefreshCw } from "lucide-react";
import { PASSWORD_MIN_LENGTH, lengthProblem } from "../ui/PasswordField";
import { inputClass } from "./parts";

// Without letters that look alike, so it can be read out on a call.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makePassword(): string {
  const out: string[] = [];
  while (out.length < 16) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    // Drop the uneven end of the range so every letter is equally likely.
    if (n < 256 - (256 % LETTERS.length)) out.push(LETTERS[n % LETTERS.length]);
  }
  return [0, 4, 8, 12].map((i) => out.slice(i, i + 4).join("")).join("-");
}

/** First name and four digits, such as rahul4821. The server refuses an ID that is already used. */
export function makeLoginId(name: string): string {
  const first = name.trim().toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, "") || "staff";
  return `${first.slice(0, 20)}${1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000)}`;
}

export const GenerateButton: React.FC<{ onClick: () => void; disabled?: boolean }> = ({ onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
  >
    <RefreshCw className="h-3.5 w-3.5" />
    Generate
  </button>
);

/** Shown as plain text: the super admin has to pass it on. */
export const NewPasswordField: React.FC<{
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}> = ({ id, value, onChange, disabled }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-slate-700">
      New password
    </label>
    <div className="flex gap-2">
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={72}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        className={`${inputClass} font-mono`}
      />
      <GenerateButton onClick={() => onChange(makePassword())} disabled={disabled} />
    </div>
    <p className="mt-1.5 text-xs text-slate-500">
      {lengthProblem(value) || `Made for you. You can also type your own, at least ${PASSWORD_MIN_LENGTH} characters`}
    </p>
  </div>
);
