import React, { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { quietButton } from "../staff/parts";

const future = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));

/** A payment link with the two ways staff send it: copied, or on WhatsApp from their own phone. */
export const ShareLink: React.FC<{
  url: string;
  phone: string;
  /** What the customer reads above the link. */
  message: string;
  expiresAt: string | null;
}> = ({ url, phone, message, expiresAt }) => {
  const [copied, setCopied] = useState(false);
  const text = [message, `Pay here: ${url}`, expiresAt && `Please pay before ${future(expiresAt)} (India time).`]
    .filter(Boolean)
    .join("\n\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // No clipboard access. The link is on screen to copy by hand.
    }
  };

  return (
    <div className="space-y-3">
      <p className="break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-[13px] text-slate-900">
        {url}
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-[13px] font-semibold text-white hover:bg-emerald-800"
        >
          <MessageCircle className="h-4 w-4" />
          Send on WhatsApp
        </a>
        <button type="button" onClick={copy} className={`${quietButton} inline-flex items-center gap-2`}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      {expiresAt && <p className="text-xs text-slate-500">Works until {future(expiresAt)}</p>}
    </div>
  );
};
