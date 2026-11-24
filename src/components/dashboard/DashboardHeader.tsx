import React from "react";
import { RefreshCw } from "lucide-react";
import { formatRelativeSync } from "../../lib/formatBooking";

interface DashboardHeaderProps {
  lastUpdated?: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  scope?: "live" | "all";
  onScopeChange?: (scope: "live" | "all") => void;
  testHiddenCount?: number;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  lastUpdated,
  isRefreshing,
  onRefresh,
  scope = "live",
  onScopeChange,
  testHiddenCount = 0,
}) => {
  const today = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  const syncLabel = formatRelativeSync(lastUpdated);

  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          Operations Overview
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>{today} (IST)</span>
          {syncLabel && (
            <>
              <span className="opacity-40">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {syncLabel}
              </span>
            </>
          )}
          {scope === "live" && testHiddenCount > 0 && (
            <>
              <span className="opacity-40">·</span>
              <span>
                {testHiddenCount} test booking{testHiddenCount === 1 ? "" : "s"} hidden
              </span>
            </>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        {onScopeChange && (
          <div
            className="inline-flex items-center p-1 rounded-xl border"
            style={{
              backgroundColor: "var(--portal-surface-2)",
              borderColor: "var(--portal-border)",
            }}
            role="tablist"
          >
            {(
              [
                { id: "live", label: "Live Only" },
                { id: "all", label: "Include Test" },
              ] as const
            ).map((opt) => {
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onScopeChange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active ? "shadow-sm" : "opacity-70 hover:opacity-100"
                  }`}
                  style={{
                    backgroundColor: active ? "var(--portal-surface)" : "transparent",
                    color: active ? "var(--portal-text)" : "var(--portal-muted)",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition-all"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#0c4a5b] ${isRefreshing ? "animate-spin" : ""}`} />
          <span>{isRefreshing ? "Syncing…" : "Refresh"}</span>
        </button>
      </div>
    </div>
  );
};
