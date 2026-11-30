"use client";

import { useSyncExternalStore } from "react";
import { Terminal } from "lucide-react";

import { CopyButton } from "@/components/ui/copy-button";

const subscribe = () => () => {};

/**
 * Ready-to-paste cURL snippet showing how to call the public API.
 *
 * The host is read from the page the owner is looking at (`window.location.origin`),
 * so the snippet is right on localhost, a staging domain and production alike —
 * no hard-coded URL to edit. During server rendering the origin is unknown, so a
 * placeholder is shown until the browser takes over.
 */
export function ApiExample({ appId }: { appId: string }) {
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "https://your-domain",
  );

  const snippet = `# 1. Log in an end user — returns a session token
curl -X POST ${origin}/api/v1/auth/login \\
  -H "Content-Type: application/json" \\
  -H "X-App-Id: ${appId}" \\
  -d '{
    "username": "player123",
    "password": "Secret123",
    "deviceId": "device-unique-id",
    "deviceName": "Device Name"
  }'

# 2. Validate the token on every protected request
curl ${origin}/api/v1/auth/validate \\
  -H "Authorization: Bearer <sessionToken>"`;

  return (
    <section className="card overflow-hidden">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Terminal className="h-4 w-4 text-ink-subtle" />
          Quick start
        </h2>
        <CopyButton value={snippet} label="Copy example" variant="secondary">
          Copy
        </CopyButton>
      </header>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12px] leading-relaxed text-ink-muted">
        {snippet}
      </pre>
    </section>
  );
}
