import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { sendHeartbeat } from "../api/auth";
import { useAuth } from "../auth/useAuth";

const EVERY_MS = 45_000;

/** Tells the server this portal is open, on which page, and picks up a change of access. */
export function useHeartbeat() {
  const { pathname, search } = useLocation();
  const { setAccess } = useAuth();
  const lastInput = useRef(Date.now());
  const view = pathname === "/bookings" ? new URLSearchParams(search).get("view") : null;
  const page = view ? `${pathname}?view=${view}` : pathname;

  useEffect(() => {
    const note = () => {
      lastInput.current = Date.now();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, note, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, note));
  }, []);

  useEffect(() => {
    let stopped = false;
    const beat = async () => {
      const mine = await sendHeartbeat(page, Math.round((Date.now() - lastInput.current) / 1000));
      if (mine && !stopped) setAccess(mine);
    };
    const first = window.setTimeout(beat, 800);
    const timer = window.setInterval(beat, EVERY_MS);
    return () => {
      stopped = true;
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [page, setAccess]);
}
