import React from "react";

interface BookingStatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

const STATUS_STYLES: Record<
  string,
  { bg: string; text: string; dot: string; border: string; label: string }
> = {
  CONFIRMED: {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-emerald-600",
    border: "border-emerald-200",
    label: "Confirmed",
  },
  PENDING: {
    bg: "bg-amber-50",
    text: "text-amber-800",
    dot: "bg-amber-500",
    border: "border-amber-200",
    label: "Pending",
  },
  PENDING_VERIFICATION: {
    bg: "bg-orange-50",
    text: "text-orange-800",
    dot: "bg-orange-500",
    border: "border-orange-200",
    label: "Flight check",
  },
  ASSIGNED: {
    bg: "bg-sky-50",
    text: "text-sky-800",
    dot: "bg-sky-500",
    border: "border-sky-200",
    label: "Assigned",
  },
  IN_PROGRESS: {
    bg: "bg-indigo-50",
    text: "text-indigo-800",
    dot: "bg-indigo-500",
    border: "border-indigo-200",
    label: "In Progress",
  },
  COMPLETED: {
    bg: "bg-slate-100",
    text: "text-slate-700",
    dot: "bg-slate-500",
    border: "border-slate-200",
    label: "Completed",
  },
  CANCELLED: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    dot: "bg-rose-500",
    border: "border-rose-200",
    label: "Cancelled",
  },
  REJECTED: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    dot: "bg-rose-500",
    border: "border-rose-200",
    label: "Rejected",
  },
  DRAFT: {
    bg: "bg-slate-50",
    text: "text-slate-600",
    dot: "bg-slate-400",
    border: "border-slate-200",
    label: "Draft",
  },
};

const DEFAULT_STYLE = {
  bg: "bg-slate-100",
  text: "text-slate-600",
  dot: "bg-slate-400",
  border: "border-slate-200",
  label: "Unknown",
};

export const BookingStatusBadge: React.FC<BookingStatusBadgeProps> = ({ status, size = "sm" }) => {
  const normalized = (status || "").toUpperCase().replace(/ /g, "_");
  const style = STATUS_STYLES[normalized] || {
    ...DEFAULT_STYLE,
    label: normalized ? normalized.replace(/_/g, " ") : "Unknown",
  };

  const sizeClasses = size === "md" ? "px-2.5 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold tracking-wide border select-none ${style.bg} ${style.text} ${style.border} ${sizeClasses}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
};
