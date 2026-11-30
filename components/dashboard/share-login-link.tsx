"use client";

import { useSyncExternalStore } from "react";
import { ExternalLink, Link2 } from "lucide-react";

import { CopyButton } from "@/components/ui/copy-button";
import { buildPortalLoginUrl } from "@/lib/share";

const subscribe = () => () => {};

/**
 * The application's buyer-facing sign-in link, with a one-click copy.
 *
 * This is the page end users open to see their expiry date, devices and who to
 * contact. It is the same for every buyer of the application.
 */
export function ShareLoginLink({
  appName,
  publicAppId,
}: {
  appName: string;
  publicAppId: string;
}) {
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
  const url = origin ? buildPortalLoginUrl(origin, publicAppId) : "";

  return (
    <section className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-500/30 bg-brand-600/15 text-brand-400">
          <Link2 className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Buyer login link</h2>
          <p className="text-[12px] text-ink-subtle">
            Share with {appName} customers so they can sign in and see their access.
          </p>
          <p className="mt-1 break-anywhere font-mono text-[12px] text-ink-muted">{url || "…"}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <CopyButton value={url} label="Copy buyer login link" variant="secondary" className="h-9">
          Copy link
        </CopyButton>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="btn btn-sm btn-ghost h-9" aria-label="Open login page">
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : null}
      </div>
    </section>
  );
}
