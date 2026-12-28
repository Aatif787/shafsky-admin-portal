import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, LogOut, Search, Sun, Moon } from "lucide-react";
import { useAuth } from "../../auth/useAuth";

interface HeaderProps {
  onMenuClick: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

const SECTION_META: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Overview",
    subtitle: "What the team has to do today",
  },
  "/bookings/new": {
    title: "New booking",
    subtitle: "Airport service for a customer, with a payment link",
  },
  "/payment-links": {
    title: "Payment Links",
    subtitle: "Ask a customer for an amount without a booking",
  },
  "/bookings/bin": {
    title: "Recycle Bin",
    subtitle: "Restore deleted bookings or remove them permanently",
  },
  "/bookings": {
    title: "Bookings",
    subtitle: "Confirmed, unpaid and other services, each in its own list",
  },
  "/charter": {
    title: "Charter Desk",
    subtitle: "Private jet inquiries, quotes, and fleet coordination",
  },
  "/operations": {
    title: "Live Operations",
    subtitle: "Assign duty officers and track real-time airport handovers",
  },
  "/pricing": {
    title: "Services & Pricing",
    subtitle: "Manage airport concierge catalog and rates",
  },
  "/contact-settings": {
    title: "Website Contacts",
    subtitle: "Update public phone numbers, WhatsApp, and support channels",
  },
  "/whatsapp-notifications": {
    title: "WhatsApp Routing",
    subtitle: "Configure department alerts and staff WhatsApp recipients",
  },
  "/earnings": {
    title: "Earnings",
    subtitle: "All the money received since the first booking",
  },
  "/payments": {
    title: "Payments",
    subtitle: "Review payment status and transaction reconciliation",
  },
  "/account": {
    title: "Account",
    subtitle: "Your sign-in and password",
  },
  "/team": {
    title: "Staff",
    subtitle: "Who can sign in, what they can open, and who is online",
  },
  "/activity": {
    title: "Activity",
    subtitle: "Who did what, and when",
  },
};

export const Header: React.FC<HeaderProps> = ({ onMenuClick, theme, onToggleTheme }) => {
  const { user, logout, role, can } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const meta =
    Object.entries(SECTION_META).find(([path]) =>
      path === "/" ? location.pathname === "/" : location.pathname.startsWith(path)
    )?.[1] || { title: "Operations", subtitle: "Shafsky Aviation Admin Portal" };

  const isDark = theme === "dark";

  // Global Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header
      className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-4 border-b backdrop-blur-md px-4 sm:px-7"
      style={{
        backgroundColor: isDark ? "rgba(11, 16, 23, 0.9)" : "rgba(255, 255, 255, 0.92)",
        borderColor: "var(--portal-border)",
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 opacity-70 hover:opacity-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-sm sm:text-base font-semibold tracking-tight leading-tight">
            {meta.title}
          </h1>
          <p
            className="hidden xl:block truncate text-[11px] leading-tight mt-0.5"
            style={{ color: "var(--portal-muted)" }}
          >
            {meta.subtitle}
          </p>
        </div>
      </div>

      {can("bookings") && <form
        className="hidden md:flex items-center gap-2 rounded-xl border px-3 py-1.5 flex-1 max-w-md transition-colors focus-within:ring-2 focus-within:ring-[#0c4a5b]/20"
        style={{
          backgroundColor: "var(--portal-surface-2)",
          borderColor: "var(--portal-border)",
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const q = query.trim();
          navigate(q ? `/bookings?q=${encodeURIComponent(q)}` : "/bookings");
        }}
      >
        <Search className="h-3.5 w-3.5 opacity-50 shrink-0" />
        <input
          ref={searchInputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setQuery("");
              searchInputRef.current?.blur();
            }
          }}
          placeholder="Find a passenger, phone, booking or flight"
          className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
        />
        <kbd
          className="hidden lg:inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] opacity-60 shrink-0"
          style={{ borderColor: "var(--portal-border)" }}
        >
          Ctrl K
        </kbd>
      </form>}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${isDark ? "Executive Light" : "Luxury Dark"} theme`}
          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
          style={{
            backgroundColor: "var(--portal-surface)",
            borderColor: "var(--portal-border)",
          }}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[#d4b26a]" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-slate-600" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>

        <div className="hidden sm:block text-right pl-1">
          <div className="text-xs font-semibold leading-tight">
            {user?.fullName || user?.email?.split("@")[0] || "Operator"}
          </div>
          <div
            className="text-[10px] leading-tight font-semibold uppercase tracking-wider"
            style={{ color: "var(--portal-muted)" }}
          >
            {user?.job || (role || "ADMIN").replace(/_/g, " ")}
          </div>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50/60 transition-all"
          style={{
            backgroundColor: "var(--portal-surface)",
            borderColor: "var(--portal-border)",
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
