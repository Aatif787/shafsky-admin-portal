import React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  AlertTriangle,
  Archive,
  BadgeCheck,
  Hotel,
  XCircle,
  KeyRound,
  Copy,
  History,
  IndianRupee,
  Link2,
  Plus,
  Users,
  Plane,
  CreditCard,
  Radio,
  Trash2,
  Coins,
  PhoneCall,
  MessageCircle,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth";
import { useBookingBoard } from "../../context/BookingBoardContext";
import { BOARD_VIEWS, parseBoardView, type BoardView } from "../../lib/bookingBoard";

const VIEW_ICONS: Record<BoardView, LucideIcon> = {
  confirmed: BadgeCheck,
  unpaid: CreditCard,
  check: AlertTriangle,
  other: Hotel,
  completed: Archive,
  cancelled: XCircle,
  duplicate: Copy,
};

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  backendLive?: boolean | null;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, backendLive }) => {
  const location = useLocation();
  const { can } = useAuth();
  const { counts, isLoading } = useBookingBoard();
  const superAdmin = can("super");

  const navGroups = [
    {
      title: "Desks",
      items: [
        ...(superAdmin ? [{ name: "Earnings", path: "/earnings", icon: IndianRupee }] : []),
        ...(can("operations") ? [{ name: "Live Operations", path: "/operations", icon: Radio }] : []),
        ...(can("payment_links") ? [{ name: "Payment Links", path: "/payment-links", icon: Link2 }] : []),
        ...(can("charter") ? [{ name: "Charter Desk", path: "/charter", icon: Plane }] : []),
      ],
    },
    {
      title: "Website and WhatsApp",
      items: [
        ...(can("pricing") ? [{ name: "Services & Pricing", path: "/pricing", icon: Coins }] : []),
        ...(can("contacts") ? [{ name: "Website Contacts", path: "/contact-settings", icon: PhoneCall }] : []),
        ...(superAdmin
          ? [{ name: "WhatsApp Routing", path: "/whatsapp-notifications", icon: MessageCircle }]
          : []),
      ],
    },
    {
      title: "Team",
      items: superAdmin
        ? [
            { name: "Staff", path: "/team", icon: Users },
            { name: "Activity", path: "/activity", icon: History },
          ]
        : [],
    },
    {
      title: superAdmin ? "Records and account" : "Records",
      items: [
        ...(can("bin") ? [{ name: "Recycle Bin", path: "/bookings/bin", icon: Trash2 }] : []),
        ...(superAdmin ? [{ name: "Account", path: "/account", icon: KeyRound }] : []),
      ],
    },
  ].filter((g) => g.items.length > 0);

  const params = new URLSearchParams(location.search);
  const activeView =
    location.pathname === "/bookings" && !params.get("q")
      ? parseBoardView(params.get("view") || params.get("status")) || "confirmed"
      : null;
  const linkClass = (active: boolean) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
      active
        ? "bg-white/[0.11] text-white ring-1 ring-white/10"
        : "text-white/70 hover:bg-white/[0.05] hover:text-white"
    }`;

  const liveLabel = backendLive === false ? "Offline" : "Connected";
  const liveColor = backendLive === false ? "text-rose-400" : "text-emerald-400";
  const liveDot = backendLive === false ? "bg-rose-400" : "bg-emerald-400";

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-[256px] flex-col border-r border-white/[0.08] shadow-xl transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ backgroundColor: "var(--portal-sidebar)" }}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#c5a059]/15 border border-[#c5a059]/35 flex items-center justify-center text-[#d4b26a] font-serif font-semibold text-sm">
              S
            </div>
            <div>
              <div className="text-sm font-semibold text-white leading-none tracking-wide">
                Shafsky Aviation
              </div>
              <div className="text-[10px] font-semibold tracking-[0.2em] text-[#d4b26a] uppercase mt-1">
                Executive Portal
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-5" aria-label="Admin navigation">
          {can("bookings_create") && (
            <Link
              to="/bookings/new"
              onClick={onClose}
              className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#d4b26a] text-[13px] font-semibold text-[#0b1b2b] hover:bg-[#e0c283]"
            >
              <Plus className="h-4 w-4" />
              New booking
            </Link>
          )}
          {can("bookings") && (
            <div className="space-y-1">
              <NavLink to="/" end onClick={onClose} className={({ isActive }) => linkClass(isActive)}>
                <LayoutDashboard className="h-4 w-4 shrink-0 opacity-70" />
                Overview
              </NavLink>
              <div className="px-3 pb-1 pt-3 text-xs font-medium text-white/45">Bookings</div>
              {BOARD_VIEWS.map((view) => {
                const Icon = VIEW_ICONS[view.id];
                const active = activeView === view.id;
                const count = counts[view.id];
                const urgent = view.id === "check" && count > 0;
                return (
                  <Link
                    key={view.id}
                    to={`/bookings?view=${view.id}`}
                    onClick={onClose}
                    title={view.help}
                    aria-current={active ? "page" : undefined}
                    className={linkClass(active)}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${active ? "text-[#d4b26a]" : urgent ? "text-orange-300" : "opacity-70"}`}
                    />
                    <span className="flex-1 truncate">{view.label}</span>
                    {!isLoading && (
                      <span
                        className={`min-w-[22px] rounded-md px-1.5 text-center text-xs tabular-nums ${
                          urgent ? "bg-orange-400 font-semibold text-[#0b1b2b]" : "bg-white/10 text-white/80"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 pb-1 text-xs font-medium text-white/45">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => onClose()}
                    className={({ isActive }) => linkClass(isActive)}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-[#d4b26a]" : "opacity-70"
                          }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.08] px-4 py-3.5 text-[11px]">
          <div className="flex items-center justify-between text-white/45">
            <span>Environment</span>
            <span className="text-white/80 font-medium">
              {import.meta.env.DEV ? "Development" : "Production"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-white/45">API Status</span>
            <span className={`inline-flex items-center gap-1.5 font-medium ${liveColor}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${liveDot}`} />
              {liveLabel}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
