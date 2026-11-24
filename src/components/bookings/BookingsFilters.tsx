import React from "react";
import { Search, X, RefreshCw } from "lucide-react";
import type { BookingListFilters } from "../../types/booking";

interface BookingsFiltersProps {
  filters: BookingListFilters;
  onFiltersChange: (filters: BookingListFilters) => void;
  totalCount: number;
  isLoading: boolean;
  onRefresh: () => void;
}

const CATEGORY_OPTIONS = [
  { value: "ALL", label: "All services" },
  { value: "Airport Assistance", label: "Airport Assistance" },
  { value: "Round Trip", label: "Round Trip" },
  { value: "Ticketing", label: "Ticketing" },
  { value: "Ground Transport", label: "Ground Transport" },
  { value: "Travel Support", label: "Travel Support / Hotels" },
  { value: "Medical Assistance", label: "Medical Assistance" },
  { value: "Cargo & Logistics", label: "Cargo & Logistics" },
  { value: "Private Charter", label: "Private Charter" },
];

const EMPTY_FILTERS: BookingListFilters = {
  status: "ALL",
  search: "",
  serviceCategory: "ALL",
  dateFrom: "",
  dateTo: "",
};

const controlClass =
  "rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-[#0c4a5b] focus:ring-2 focus:ring-[#0c4a5b]/15 focus:outline-none transition-all cursor-pointer hover:border-slate-300";

export const BookingsFilters: React.FC<BookingsFiltersProps> = ({
  filters,
  onFiltersChange,
  totalCount,
  isLoading,
  onRefresh,
}) => {
  const hasActiveFilters =
    filters.status !== "ALL" ||
    filters.search.trim() !== "" ||
    filters.serviceCategory !== "ALL" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  return (
    <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
      <div className="relative flex-1 min-w-0">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by passenger name, phone, booking ref, flight, or airport…"
          value={filters.search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-8 text-xs text-slate-900 placeholder-slate-400 shadow-xs focus:border-[#0c4a5b] focus:ring-2 focus:ring-[#0c4a5b]/15 focus:outline-none transition-all"
        />
        {filters.search && (
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, search: "" })}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by service category"
          value={filters.serviceCategory}
          onChange={(e) => onFiltersChange({ ...filters, serviceCategory: e.target.value })}
          className={controlClass}
        >
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => onFiltersChange({ ...filters, dateFrom: e.target.value })}
          className={controlClass}
          aria-label="From date"
          title="Travel / booking date from"
        />
        <input
          type="date"
          value={filters.dateTo}
          onChange={(e) => onFiltersChange({ ...filters, dateTo: e.target.value })}
          className={controlClass}
          aria-label="To date"
          title="Travel / booking date to"
        />

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => onFiltersChange(EMPTY_FILTERS)}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-all"
          >
            <X className="h-3.5 w-3.5" />
            Reset
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          title={`${totalCount.toLocaleString()} total bookings`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition-all"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#0c4a5b] ${isLoading ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>
    </div>
  );
};
