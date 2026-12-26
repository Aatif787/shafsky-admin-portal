import React, { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import { buildApiUrl, isNgrokBackend } from "../../api/config";
import { useAuth } from "../../auth/useAuth";
import { useHeartbeat } from "../../hooks/useHeartbeat";
import { BookingBoardProvider } from "../../context/BookingBoardContext";

const THEME_KEY = "shafsky_admin_portal_theme";

export const AdminLayout: React.FC = () => {
  const location = useLocation();
  const { can } = useAuth();
  useHeartbeat();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // ignore storage errors
    }
    return "light";
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const ping = async () => {
      try {
        const headers: Record<string, string> = {};
        if (isNgrokBackend()) {
          headers["ngrok-skip-browser-warning"] = "true";
        }
        const res = await fetch(buildApiUrl("/api/health"), { headers });
        if (!cancelled) setBackendLive(res.ok);
      } catch {
        if (!cancelled) setBackendLive(false);
      }
    };
    ping();
    const id = window.setInterval(ping, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return (
    <BookingBoardProvider enabled={can("bookings")}>
    <div className="admin-shell min-h-screen flex" data-theme={theme}>
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        backendLive={backendLive}
      />
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[256px]">
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        <main className="flex-1 p-5 sm:p-7 max-w-[1440px] w-full mx-auto">
          <ErrorBoundary resetKey={location.pathname + location.search}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
    </BookingBoardProvider>
  );
};
