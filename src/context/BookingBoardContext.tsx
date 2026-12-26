/**
 * Loads the bookings once and shares them with the sidebar counts, the overview
 * and the bookings page, so every screen shows the same numbers.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { fetchAdminBookings, isBookingTestRecord } from "../api/bookings";
import type { BookingRecord } from "../types/dashboard";
import { boardView, findPaidTwins, type BoardView } from "../lib/bookingBoard";

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const REFRESH_MS = 60_000;

type Counts = Record<BoardView, number>;

interface BookingBoard {
  /** Live bookings, or test bookings when showTest is on. */
  bookings: BookingRecord[];
  counts: Counts;
  /** Which list a booking is in. Every booking is in exactly one. */
  viewOf: (booking: BookingRecord) => BoardView;
  /** Duplicate booking ref -> the paid booking of the same guests. */
  paidTwins: Map<string, string>;
  testCount: number;
  showTest: boolean;
  setShowTest: (value: boolean) => void;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  lastUpdated: string | null;
  /** Set when the server holds more bookings than were loaded. */
  notLoaded: number;
  refresh: () => Promise<void>;
  /** Looks through every booking on the server, for records older than the loaded ones. */
  searchServer: (query: string) => Promise<void>;
}

const EMPTY_COUNTS: Counts = {
  check: 0,
  confirmed: 0,
  unpaid: 0,
  other: 0,
  completed: 0,
  cancelled: 0,
  duplicate: 0,
};

const BookingBoardContext = createContext<BookingBoard | null>(null);

export const BookingBoardProvider: React.FC<{ enabled: boolean; children: React.ReactNode }> = ({
  enabled,
  children,
}) => {
  const [all, setAll] = useState<BookingRecord[]>([]);
  const [found, setFound] = useState<BookingRecord[]>([]);
  const [serverTotal, setServerTotal] = useState(0);
  const [showTest, setShowTest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const runRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const run = ++runRef.current;
    setIsRefreshing(true);

    const first = await fetchAdminBookings({ page: 1, pageSize: PAGE_SIZE });
    if (run !== runRef.current) return;
    if (first.error || !first.data) {
      // Keep the last good list on screen and say that it is out of date.
      setError(first.error || "Bookings could not be loaded.");
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    const pages = Math.min(first.data.totalPages, MAX_PAGES);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
        fetchAdminBookings({ page: i + 2, pageSize: PAGE_SIZE })
      )
    );
    if (run !== runRef.current) return;

    const failed = rest.find((r) => r.error || !r.data);
    if (failed) {
      setError(failed.error || "Some bookings could not be loaded.");
    } else {
      // A booking created while loading can shift a row onto two pages.
      const unique = new Map<string, BookingRecord>();
      for (const b of [first.data, ...rest.map((r) => r.data!)].flatMap((d) => d.items)) {
        if (!unique.has(b.id)) unique.set(b.id, b);
      }
      setAll([...unique.values()]);
      setServerTotal(first.data.total);
      setFound([]);
      setError(null);
      setLastUpdated(new Date().toISOString());
    }
    setIsLoading(false);
    setIsRefreshing(false);
  }, [enabled]);

  const searchServer = useCallback(async (query: string) => {
    const res = await fetchAdminBookings({ search: query, page: 1, pageSize: PAGE_SIZE });
    if (res.data) setFound(res.data.items);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    const tick = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      runRef.current++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled, refresh]);

  const value = useMemo<BookingBoard>(() => {
    const ids = new Set(all.map((b) => b.id));
    const merged = [...all, ...found.filter((b) => !ids.has(b.id))];
    const bookings = merged.filter((b) => isBookingTestRecord(b) === showTest);
    const paidTwins = findPaidTwins(bookings);
    const viewOf = (b: BookingRecord): BoardView =>
      paidTwins.has(b.bookingRef) ? "duplicate" : boardView(b);
    const counts = { ...EMPTY_COUNTS };
    for (const b of all) {
      if (isBookingTestRecord(b) === showTest) counts[viewOf(b)] += 1;
    }
    return {
      bookings,
      counts,
      viewOf,
      paidTwins,
      testCount: all.filter(isBookingTestRecord).length,
      showTest,
      setShowTest,
      isLoading,
      isRefreshing,
      error,
      lastUpdated,
      notLoaded: Math.max(0, serverTotal - all.length),
      refresh,
      searchServer,
    };
  }, [all, found, serverTotal, showTest, isLoading, isRefreshing, error, lastUpdated, refresh, searchServer]);

  return <BookingBoardContext.Provider value={value}>{children}</BookingBoardContext.Provider>;
};

export function useBookingBoard(): BookingBoard {
  const value = useContext(BookingBoardContext);
  if (!value) throw new Error("useBookingBoard must be used inside BookingBoardProvider");
  return value;
}
