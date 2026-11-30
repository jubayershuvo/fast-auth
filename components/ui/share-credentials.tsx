"use client";

import { useSyncExternalStore } from "react";
import { Link2, Send } from "lucide-react";

import { CopyButton } from "@/components/ui/copy-button";
import { buildPortalLoginUrl, buildShareMessage } from "@/lib/share";

const subscribe = () => () => {};

/** The page origin on the client; empty during server render. */
function useOrigin(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
}

function Row({
  label,
  value,
  mono = true,
  copyLabel,
}: {
  label: string;
  value: string;
  mono?: boolean;
  copyLabel: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-surface-950 py-1.5 pl-3 pr-1.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wide text-ink-subtle">{label}</p>
        <p className={`break-anywhere text-[13px] text-ink ${mono ? "font-mono" : ""}`}>{value}</p>
      </div>
      <CopyButton value={value} label={copyLabel} variant="secondary" />
    </div>
  );
}

/**
 * Everything needed to hand an account to a buyer, each piece individually
 * copyable plus a single "copy everything" message.
 *
 * `password` is only passed while the caller still holds it — right after
 * creating the account or resetting its password. Afterwards it is a hash and
 * no UI can show it, so the block degrades to link + username.
 */
export function ShareCredentials({
  appName,
  publicAppId,
  username,
  password,
}: {
  appName: string;
  publicAppId: string;
  username: string;
  password?: string | null;
}) {
  const origin = useOrigin();
  const loginUrl = origin ? buildPortalLoginUrl(origin, publicAppId) : "";
  const message = buildShareMessage({ appName, loginUrl, username, password });

  return (
    <div className="space-y-2.5">
      <Row label="Login link" value={loginUrl || "…"} copyLabel="Copy login link" />
      <Row label="Username" value={username} copyLabel="Copy username" />
      {password ? <Row label="Password" value={password} copyLabel="Copy password" /> : null}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton value={message} label="Copy message for the buyer" variant="primary" className="h-9">
          <Send className="h-3.5 w-3.5" />
          Copy message for buyer
        </CopyButton>
        <CopyButton
          value={loginUrl}
          label="Copy login link"
          variant="secondary"
          className="h-9"
        >
          <Link2 className="h-3.5 w-3.5" />
          Link only
        </CopyButton>
      </div>
      {!password ? (
        <p className="text-[12px] text-ink-subtle">
          The password is stored as a hash and cannot be shown again. Use “Reset
          password” to generate one you can send.
        </p>
      ) : null}
    </div>
  );
}
