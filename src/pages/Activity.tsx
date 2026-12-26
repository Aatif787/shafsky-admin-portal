import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getActivity, getStaff, type ActivityItem, type StaffMember } from "../api/staff";
import { ActivityList } from "../components/staff/ActivityList";
import { ACTIVITY_GROUPS, todayKey } from "../lib/staffText";

const field =
  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-800 focus:border-[#0c4a5b] focus:outline-none focus:ring-2 focus:ring-[#0c4a5b]/15";

export const Activity: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const user = params.get("user") || "";
  const day = params.get("day") || "";
  const kind = params.get("kind") || "";

  const [people, setPeople] = useState<StaffMember[]>([]);
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);

  useEffect(() => {
    getStaff().then((res) => res.data && setPeople(res.data));
  }, []);

  const load = useCallback(
    async (next: number) => {
      const mine = ++run.current;
      const res = await getActivity({
        userId: user,
        day,
        actions: ACTIVITY_GROUPS.find((g) => g.id === kind)?.actions,
        page: next,
      });
      if (mine !== run.current) return;
      setError(res.data ? null : res.error || "Activity could not be loaded.");
      if (!res.data) return;
      const { items: rows, total: count } = res.data;
      // A new line can push an old one onto the next page, so skip what is already shown.
      setItems((old) => {
        if (next === 1 || !old) return rows;
        const shown = new Set(old.map((i) => i.id));
        return [...old, ...rows.filter((i) => !shown.has(i.id))];
      });
      setTotal(count);
      setPage(next);
    },
    [user, day, kind]
  );

  useEffect(() => {
    setItems(null);
    void load(1);
  }, [load]);

  // Stay live while the first page is on screen.
  useEffect(() => {
    if (page !== 1) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(1);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [page, load]);

  const set = (key: string, value: string) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (value) out.set(key, value);
      else out.delete(key);
      return out;
    }, { replace: true });

  return (
    <div className="max-w-3xl space-y-5 pb-10">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Person" value={user} onChange={(e) => set("user", e.target.value)} className={`${field} max-w-full`}>
          <option value="">Everyone</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name || p.email}
            </option>
          ))}
        </select>
        <select aria-label="Kind of activity" value={kind} onChange={(e) => set("kind", e.target.value)} className={field}>
          <option value="">Everything</option>
          {ACTIVITY_GROUPS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
        <input type="date" aria-label="Day" value={day} max={todayKey()} onChange={(e) => set("day", e.target.value)} className={field} />
        {(user || day || kind) && (
          <button type="button" onClick={() => setParams({}, { replace: true })} className="h-10 rounded-lg px-2 text-[13px] font-medium text-[#0c4a5b] hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-rose-700">
          {error}{" "}
          <button type="button" onClick={() => void load(1)} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}

      {!items ? (
        !error && <p className="text-[13px] text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-14 text-center text-sm text-slate-500">
          {user || day || kind ? "No activity for these filters." : "No activity yet. It shows here as soon as someone signs in."}
        </p>
      ) : (
        <>
          <ActivityList items={items} />
          {items.length < total && (
            <button
              type="button"
              onClick={() => void load(page + 1)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Show older ({total - items.length} left)
            </button>
          )}
        </>
      )}
    </div>
  );
};
