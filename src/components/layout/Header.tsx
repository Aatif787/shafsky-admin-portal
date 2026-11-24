import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, LogOut, Search, Sun, Moon } from "lucide-react";
import { useAuth } from "../../auth/useAuth";

interface HeaderProps {
  onMenuClick: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

const SECTION_TITLES: Record<string, string> = {
  "/": "Executive Overview",
  "/bookings/bin": "Recycle Bin",
  "/bookings": "Bookings",
  "/charter": "Charter Desk",
  "/operations": "Live Operations",
  "/pricing": "Services & Pricing",
  "/contact-settings": "Website Contacts",
  "/whatsapp-notifications": "WhatsApp Routing",
  "/payments": "Payments",
  "/team": "Team & Roles",
};

export const Header: React.FC<HeaderProps> = ({ onMenuClick, theme, onToggleTheme }) => {
  const { user, logout, role } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const section =
    Object.entries(SECTION_TITLES).find(([path]) =>
      path === "/" ? location.pathname === "/" : location.pathname.startsWith(path)
    )?.[1] || "Operations";

  const isDark = theme === "dark";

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
        <h1 className="truncate text-base font-semibold tracking-tight">{section}</h1>
      </div>

      <form
        className="hidden md:flex items-center gap-2 rounded-xl border px-3 py-2 flex-1 max-w-md transition-colors"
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
        <Search className="h-3.5 w-3.5 opacity-50" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search booking ref, passenger, or flight..."
          className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
        />
      </form>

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
            {(role || "ADMIN").replace(/_/g, " ")}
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
