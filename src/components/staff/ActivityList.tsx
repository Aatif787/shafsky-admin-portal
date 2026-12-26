import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getActivity, type ActivityItem } from "../../api/staff";
import { changeText, clock, dayTitle, linkOf, objectOf, verb } from "../../lib/staffText";

const WARN = new Set(["LOGIN_FAILED", "LOGIN_BLOCKED", "BOOKING_CANCEL", "BOOKING_PURGE", "SERVICE_PURGE"]);

const Line: React.FC<{ item: ActivityItem; showTarget: boolean }> = ({ item, showTarget }) => {
  const object = showTarget ? objectOf(item) : "";
  const link = linkOf(item);
  return (
    <li className="grid grid-cols-[68px_minmax(0,1fr)] gap-3 px-4 py-3">
      <time dateTime={item.at} className="pt-px text-xs tabular-nums text-slate-500">
        {clock(item.at)}
      </time>
      <div className="min-w-0 text-[13px] text-slate-700">
        <p className="break-words">
          <span className="font-semibold text-slate-900">{item.name || item.email}</span>{" "}
          <span className={WARN.has(item.action) ? "font-medium text-rose-700" : ""}>{verb(item)}</span>{" "}
          {object &&
            (link ? (
              <Link to={link} className="font-medium text-[#0c4a5b] hover:underline">
                {object}
              </Link>
            ) : (
              <span className="font-medium text-slate-900">{object}</span>
            ))}
        </p>
        {item.changes.length > 0 && (
          <ul className="mt-1 space-y-0.5">
            {item.changes.map(changeText).map((c) => (
              <li key={c.field} className="break-words text-slate-600">
                {c.field}: {!c.isNew && <><del className="text-slate-500">{c.from}</del>{" to "}</>}
                <strong className="font-semibold text-slate-900">{c.to}</strong>
              </li>
            ))}
          </ul>
        )}
        {item.note && <p className="mt-1 break-words text-slate-600">Reason: {item.note}</p>}
        {(item.device || item.ipAddress) && /^LOGIN/.test(item.action) && (
          <p className="mt-0.5 text-xs text-slate-500">
            {[item.device, item.ipAddress].filter(Boolean).join(", ")}
          </p>
        )}
      </div>
    </li>
  );
};

export const ActivityList: React.FC<{ items: ActivityItem[]; showTarget?: boolean }> = ({
  items,
  showTarget = true,
}) => {
  const days: { title: string; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const title = dayTitle(item.at);
    if (days[days.length - 1]?.title !== title) days.push({ title, items: [] });
    days[days.length - 1].items.push(item);
  }
  return (
    <div className="space-y-5">
      {days.map((day) => (
        <section key={day.title}>
          <h3 className="mb-2 text-[13px] font-semibold text-slate-900">{day.title}</h3>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {day.items.map((item) => (
              <Line key={item.id} item={item} showTarget={showTarget} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

/** Everything staff did to one booking. Loads again when the booking changes. */
export const RecordHistory: React.FC<{ target: string; version?: number }> = ({ target, version }) => {
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await getActivity({ target });
    if (res.data) setItems(res.data.items);
    setError(res.data ? null : res.error);
  }, [target]);

  useEffect(() => {
    void load();
  }, [load, version]);

  return (
    <section>
      <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Who worked on this booking</h2>
      {error ? (
        <p role="alert" className="text-[13px] text-rose-700">{error}</p>
      ) : !items ? (
        <p className="text-[13px] text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-[13px] text-slate-500">Nobody has opened or changed it since activity recording started.</p>
      ) : (
        <ActivityList items={items} showTarget={false} />
      )}
    </section>
  );
};
