import React from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck2,
  Clock,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import type { DashboardMetrics } from "../../types/dashboard";
import { formatCurrencyINR } from "../../lib/dateUtils";

interface SummaryCardsProps {
  metrics?: DashboardMetrics;
  isLoading: boolean;
  binCount?: number | null;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ metrics, isLoading, binCount }) => {
  const navigate = useNavigate();
  const showBin = typeof binCount === "number";

  if (isLoading || !metrics) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[1, 2, 3, 4, 5, ...(showBin ? [6] : [])].map((i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm animate-pulse"
          >
            <div className="h-3 w-20 bg-slate-100 rounded" />
            <div className="mt-4 h-7 w-14 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Today's Bookings",
      hint: "View all live reservations",
      value: metrics.todayBookings.toLocaleString(),
      icon: CalendarCheck2,
      iconBg: "bg-slate-100 text-[#0c4a5b]",
      to: "/bookings",
    },
    {
      label: "Needs Review",
      hint: "Filter pending bookings",
      value: metrics.pendingBookings.toLocaleString(),
      icon: Clock,
      iconBg:
        metrics.pendingBookings > 0
          ? "bg-amber-50 text-amber-700"
          : "bg-slate-100 text-slate-500",
      to: "/bookings?status=PENDING",
    },
    {
      label: "Confirmed Today",
      hint: "Filter confirmed bookings",
      value: metrics.confirmedToday.toLocaleString(),
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-700",
      to: "/bookings?status=CONFIRMED",
    },
    {
      label: "Unpaid Bookings",
      hint: "Review pending payments",
      value: metrics.pendingPayments.toLocaleString(),
      icon: CreditCard,
      iconBg:
        metrics.pendingPayments > 0
          ? "bg-rose-50 text-rose-700"
          : "bg-slate-100 text-slate-500",
      to: "/bookings?status=PENDING",
    },
    {
      label: "Today's Revenue",
      hint: "Collected payments (INR)",
      value: formatCurrencyINR(metrics.dailyRevenueINR),
      icon: IndianRupee,
      iconBg: "bg-[#c5a059]/15 text-[#9a7832]",
      to: "/bookings?status=CONFIRMED",
    },
    ...(showBin
      ? [
          {
            label: "Recycle Bin",
            hint: "Restore or permanently delete",
            value: binCount.toLocaleString(),
            icon: Trash2,
            iconBg: "bg-slate-100 text-slate-500",
            to: "/bookings/bin",
          },
        ]
      : []),
  ];

  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-3 ${
        showBin ? "lg:grid-cols-6" : "lg:grid-cols-5"
      } gap-3.5`}
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.label}
            type="button"
            onClick={() => navigate(card.to)}
            className="group bg-white rounded-2xl border border-slate-200 p-4 text-left shadow-sm hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {card.label}
              </span>
              <span
                className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-3 flex items-end justify-between gap-1">
              <div className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="mt-1 text-[11px] text-slate-400 truncate">{card.hint}</div>
          </button>
        );
      })}
    </div>
  );
};
