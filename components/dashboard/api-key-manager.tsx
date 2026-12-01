"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Plus, ShieldAlert } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { Badge, EmptyState } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatRelative } from "@/lib/cn";
import type { PublicApiKey } from "@/models/ApiKey";

type Created = { key: string; apiKey: PublicApiKey };

const EXPIRY_CHOICES: Array<{ label: string; value: string }> = [
  { label: "Never expires", value: "" },
  { label: "30 days", value: "30" },
  { label: "90 days", value: "90" },
  { label: "1 year", value: "365" },
];

function status(key: PublicApiKey): { label: string; tone: "success" | "danger" | "warn" } {
  if (key.revokedAt) return { label: "Revoked", tone: "danger" };
  if (key.expiresAt && new Date(key.expiresAt).getTime() <= Date.now()) {
    return { label: "Expired", tone: "warn" };
  }
  return { label: "Active", tone: "success" };
}

/**
 * Settings → API keys.
 *
 * A key lets YOUR server act as this account over HTTP: manage the applications
 * you own, the ones you resell, and their end users. The plaintext is shown once,
 * in the dialog that follows creation, and is not stored anywhere recoverable.
 */
export function ApiKeyManager({ keys, limit }: { keys: PublicApiKey[]; limit: number }) {
  const router = useRouter();
  const { toast } = useToast();

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [revoking, setRevoking] = useState<PublicApiKey | null>(null);

  const activeCount = keys.filter((key) => status(key).label === "Active").length;

  function openCreate() {
    setName("");
    setExpiry("");
    setError(null);
    setCreating(true);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<Created>("/api/dashboard/api-keys", {
        method: "POST",
        body: { name, expiresInDays: expiry === "" ? null : Number(expiry) },
      });
      setCreating(false);
      setCreated(result);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not create the key.");
    } finally {
      setPending(false);
    }
  }

  async function revoke(key: PublicApiKey) {
    setPending(true);
    try {
      await apiFetch(`/api/dashboard/api-keys/${key.id}`, { method: "DELETE" });
      toast({ tone: "success", title: "API key revoked" });
      setRevoking(null);
      router.refresh();
    } catch (err) {
      toast({ tone: "error", title: err instanceof ApiClientError ? err.message : "Could not revoke the key." });
    } finally {
      setPending(false);
    }
  }

  const origin = typeof window === "undefined" ? "https://your-domain.example" : window.location.origin;

  return (
    <section className="card overflow-hidden">
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3.5">
        <KeyRound className="h-4 w-4 text-ink-subtle" />
        <h2 className="text-sm font-semibold text-ink">API keys</h2>
        <span className="tnum text-[12px] text-ink-subtle">
          {activeCount} of {limit} active
        </span>
        <button
          type="button"
          onClick={openCreate}
          disabled={activeCount >= limit}
          className="btn btn-sm btn-primary ml-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          New API key
        </button>
      </header>

      <p className="border-b border-line px-5 py-3 text-[13px] leading-relaxed text-ink-muted">
        Let your own website or server manage this account through the API — your applications, the
        applications you resell, and their users — with the same permissions you have here. Keep keys
        secret and server-side; anyone holding one can act as you.{" "}
        <a href="/docs#account-api" className="text-brand-400 hover:text-brand-300">
          Read the API docs
        </a>
        .
      </p>

      {keys.length === 0 ? (
        <EmptyState
          title="No API keys yet"
          description="Create one to call the API from your backend."
          icon={KeyRound}
        />
      ) : (
        <ul className="divide-y divide-line">
          {keys.map((key) => {
            const state = status(key);
            return (
              <li key={key.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink">
                    {key.name}
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-ink-subtle">
                    {key.keyPrefix}…{key.keyFingerprint}
                  </p>
                  <p className="mt-0.5 text-[12px] text-ink-subtle">
                    Created {formatDate(key.createdAt)} ·{" "}
                    {key.lastUsedAt ? `last used ${formatRelative(key.lastUsedAt)}` : "never used"} ·{" "}
                    {key.expiresAt ? `expires ${formatDate(key.expiresAt)}` : "no expiry"}
                  </p>
                </div>
                {state.label === "Active" ? (
                  <button
                    type="button"
                    onClick={() => setRevoking(key)}
                    className="btn btn-sm btn-ghost text-danger-400"
                  >
                    Revoke
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New API key"
        description="Name it after where it will be used, so you can tell keys apart later."
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="btn btn-sm btn-ghost">
              Cancel
            </button>
            <button type="submit" form="create-api-key" disabled={pending} className="btn btn-sm btn-primary">
              {pending ? <Spinner /> : null} Create key
            </button>
          </>
        }
      >
        <form id="create-api-key" onSubmit={create} className="space-y-4">
          {error ? <Alert variant="error" message={error} /> : null}
          <div>
            <label htmlFor="api-key-name" className="label">Name</label>
            <input
              id="api-key-name"
              required
              autoFocus
              maxLength={64}
              className="input"
              placeholder="my-website"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="api-key-expiry" className="label">Expiry</label>
            <select
              id="api-key-expiry"
              className="input"
              value={expiry}
              onChange={(event) => setExpiry(event.target.value)}
            >
              {EXPIRY_CHOICES.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      <Modal
        open={created !== null}
        onClose={() => setCreated(null)}
        title="Save your API key now"
        footer={
          <button type="button" onClick={() => setCreated(null)} className="btn btn-sm btn-primary">
            I’ve saved it
          </button>
        }
      >
        {created ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-warn-500/30 bg-warn-900/40 px-3.5 py-3 text-[13px] text-warn-400">
              <ShieldAlert className="mt-px h-4 w-4 shrink-0" />
              <span>This is the only time the key is shown. Store it in your server’s secrets, never in browser code.</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-surface-950 py-1.5 pl-3 pr-1.5">
              <code className="min-w-0 flex-1 break-anywhere font-mono text-[12px]">{created.key}</code>
              <CopyButton value={created.key} label="Copy API key" variant="secondary">Copy</CopyButton>
            </div>
            <div>
              <p className="label">Try it</p>
              <pre className="overflow-x-auto rounded-xl border border-line-strong bg-surface-950 p-3 font-mono text-[12px] leading-relaxed">
{`curl ${origin}/api/dashboard/account \\
  -H "X-Api-Key: ${created.key}"`}
              </pre>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title={revoking ? `Revoke “${revoking.name}”?` : "Revoke key"}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRevoking(null)} className="btn btn-sm btn-ghost">
              Cancel
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => revoking && revoke(revoking)}
              className="btn btn-sm btn-danger"
            >
              {pending ? <Spinner /> : null} Revoke
            </button>
          </>
        }
      >
        <Alert variant="warning">
          Anything using this key stops working immediately. This cannot be undone — create a new key if you need one again.
        </Alert>
      </Modal>
    </section>
  );
}
