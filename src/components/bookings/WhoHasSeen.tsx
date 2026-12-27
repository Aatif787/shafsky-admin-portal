import React, { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { fetchWhoHasSeen, type MessagePerson, type SeenMessage } from "../../api/notifications";
import { formatOperationalDate, formatOperationalDateTime, formatOperationalTime } from "../../lib/dateUtils";

const REFRESH_MS = 30_000;

/** The time alone for today, the date as well for any other day. */
const when = (iso: string) =>
  formatOperationalDate(iso) === formatOperationalDate(new Date().toISOString())
    ? formatOperationalTime(iso)
    : formatOperationalDateTime(iso);

function stateText({ state, at }: MessagePerson): { text: string; tone: string } {
  switch (state) {
    case "seen":
      return { text: at ? `Seen ${when(at)}` : "Seen", tone: "text-lime-700" };
    case "delivered":
      return { text: "Reached the phone, not seen yet", tone: "text-orange-700" };
    case "failed":
      return { text: "Not delivered", tone: "text-rose-700" };
    case "unknown":
      return { text: "No report from WhatsApp", tone: "text-slate-500" };
    default:
      return { text: "Sent, not on the phone yet", tone: "text-slate-600" };
  }
}

/** Which team numbers, and whether the customer, opened the WhatsApp messages of this booking. */
export const WhoHasSeen: React.FC<{ bookingRef: string }> = ({ bookingRef }) => {
  const [messages, setMessages] = useState<SeenMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setMessages(null);
    setError(null);
    const load = async () => {
      const res = await fetchWhoHasSeen(bookingRef, controller.signal);
      if (controller.signal.aborted) return;
      setError(res.error);
      if (res.messages) setMessages(res.messages);
    };
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [bookingRef]);

  const ordered = [...(messages ?? [])].sort((a, b) => Number(a.to === "customer") - Number(b.to === "customer"));
  const waiting = ordered.some((m) => m.people.some((p) => p.state === "delivered"));

  return (
    <section aria-label="Who has seen it on WhatsApp" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/50 px-4 py-3">
        <Eye className="h-4 w-4 text-sky-600" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Who has seen it on WhatsApp</h3>
      </div>

      {error && !messages ? (
        <p className="p-4 text-xs text-rose-700">{error}</p>
      ) : !messages ? (
        <p className="p-4 text-xs text-slate-500">Loading...</p>
      ) : ordered.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">No WhatsApp message was sent for this booking.</p>
      ) : (
        <div className="divide-y divide-slate-200">
          {ordered.map((message) => {
            const seen = message.people.filter((p) => p.state === "seen").length;
            return (
              <div key={message.id} className="space-y-2.5 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">
                    {message.title}
                    <span className="block text-[11px] font-normal text-slate-500">
                      Sent {message.sentAt ? when(message.sentAt) : ""}
                    </span>
                  </p>
                  {message.to === "team" && (
                    <span className="shrink-0 text-[11px] font-semibold text-slate-700">
                      {seen} of {message.people.length} seen
                    </span>
                  )}
                </div>
                <ul className="space-y-2">
                  {message.people.map((person, i) => {
                    const { text, tone } = stateText(person);
                    return (
                      <li key={i} className="text-xs">
                        <span className="font-medium text-slate-900">{person.name}</span>{" "}
                        <span className="text-slate-500">{person.phone}</span>
                        <span className={`block font-semibold ${tone}`}>{text}</span>
                        {person.reason && <span className="block text-[11px] text-slate-600">{person.reason}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {waiting && (
            <p className="p-4 text-[11px] leading-relaxed text-slate-500">
              WhatsApp does not tell us when someone has turned off read receipts (blue ticks). For them it stays at
              "Reached the phone" even after they open it.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
