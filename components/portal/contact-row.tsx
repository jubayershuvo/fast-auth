"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

import { copyText } from "@/components/ui/copy-button";
import { PlatformBadge } from "@/components/ui/platform-icon";
import { getPlatform } from "@/lib/contact-fields";

/**
 * One contact entry on the buyer's card. The WHOLE row is the button:
 *
 *   - when the value maps to a link (WhatsApp number -> wa.me, @handle ->
 *     t.me, URL, mailto:, tel:, …) clicking opens that platform;
 *   - otherwise (an ID that has no public deep link) clicking copies it, so
 *     the buyer can paste it into the app. Either way the row does something.
 *
 * Links are built by `getPlatform(...).href`, which only ever returns https:,
 * mailto:, tel:, skype: and viber: URLs — a seller cannot inject `javascript:`.
 */
export function ContactRow({ platform, value }: { platform: string; value: string }) {
  const info = getPlatform(platform);
  const href = info.href(value);
  const [copied, setCopied] = useState(false);

  const inner = (
    <>
      <PlatformBadge platform={platform} />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-subtle">{info.label}</span>
        <span className="block break-anywhere text-[14px] text-ink">{value}</span>
      </span>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-subtle transition-colors group-hover:bg-brand-600/15 group-hover:text-brand-400">
        {href ? <ExternalLink className="h-4 w-4" /> : copied ? <Check className="h-4 w-4 text-success-400" /> : <Copy className="h-4 w-4" />}
      </span>
    </>
  );

  const className =
    "group flex w-full items-center gap-3 rounded-2xl border border-line bg-surface-850 p-2.5 text-left transition-all hover:-translate-y-px hover:border-brand-500/50 hover:bg-surface-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

  if (href) {
    const isWeb = /^https?:/i.test(href);
    return (
      <a href={href} target={isWeb ? "_blank" : undefined} rel="noreferrer noopener" className={className}>
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (await copyText(value)) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        }
      }}
      title="Copy"
    >
      {inner}
    </button>
  );
}
