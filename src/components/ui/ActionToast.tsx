import React, { useEffect } from "react";
import { CheckCircle2, AlertCircle, RotateCcw, X } from "lucide-react";

export interface ToastPayload {
  id: number;
  message: string;
  tone?: "success" | "error";
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

interface ActionToastProps {
  toast: ToastPayload | null;
  onDismiss: () => void;
}

export const ActionToast: React.FC<ActionToastProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.tone === "error";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-md animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      <div
        className={`flex items-center gap-3 rounded-2xl px-4 py-3 shadow-xl border text-xs font-medium ${
          isError
            ? "bg-rose-950 text-rose-50 border-rose-500/40"
            : "bg-[#0b1b2b] text-white border-[#c5a059]/35"
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
        )}
        <span className="leading-snug flex-1">{toast.message}</span>

        {toast.onUndo && (
          <button
            type="button"
            onClick={async () => {
              const fn = toast.onUndo;
              onDismiss();
              if (fn) await fn();
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#c5a059]/20 hover:bg-[#c5a059]/30 border border-[#c5a059]/40 px-2.5 py-1 text-[11px] font-semibold text-[#e6c983] transition shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
            {toast.undoLabel || "Undo"}
          </button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-white/50 hover:text-white transition p-0.5"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
