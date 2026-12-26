import React from "react";

export const inputClass =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#0c4a5b] focus:outline-none focus:ring-2 focus:ring-[#0c4a5b]/15 disabled:opacity-60";

export const primaryButton =
  "h-10 rounded-lg bg-[#0b1b2b] px-4 text-[13px] font-semibold text-white hover:bg-[#132c45] disabled:cursor-not-allowed disabled:opacity-50";

export const quietButton =
  "h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";

export const Problem: React.FC<{ text: string | null }> = ({ text }) =>
  text ? (
    <p role="alert" className="text-[13px] font-medium text-rose-700">
      {text}
    </p>
  ) : null;

export const Actions: React.FC<{ busy: boolean; label: string; onCancel: () => void }> = ({ busy, label, onCancel }) => (
  <div className="flex gap-2">
    <button type="submit" disabled={busy} className={primaryButton}>
      {busy ? "Saving…" : label}
    </button>
    <button type="button" onClick={onCancel} disabled={busy} className="h-10 rounded-lg px-3 text-[13px] font-medium text-slate-600 hover:bg-slate-100">
      Cancel
    </button>
  </div>
);
