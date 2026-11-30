"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, MailPlus, X } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Spinner } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";
import { formatRelative } from "@/lib/cn";
import type { PendingInvitation } from "@/lib/resellers";

/**
 * Reseller invitations addressed to this account's verified email.
 *
 * Accepting adds the application to the person's own Applications list with
 * reseller access. It never changes anything about applications they own.
 */
export function PendingInvitations({ invitations }: { invitations: PendingInvitation[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  if (invitations.length === 0) return null;

  async function respond(id: string, accept: boolean) {
    setBusy(id);
    try {
      const result = await apiFetch<{ applicationId: string }>(`/api/dashboard/invitations/${id}`, {
        method: "POST",
        body: { accept },
      });
      toast({
        tone: "success",
        title: accept ? "Invitation accepted — the application is in your list" : "Invitation declined",
      });
      if (accept) router.push(`/dashboard/applications/${result.applicationId}/users`);
      else router.refresh();
    } catch (error) {
      toast({ tone: "error", title: error instanceof ApiClientError ? error.message : "The request failed." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-brand-500/30 bg-brand-600/10 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <MailPlus className="h-4 w-4 text-brand-400" />
        You’ve been invited to resell
      </h2>
      <ul className="mt-3 space-y-2">
        {invitations.map((invite) => (
          <li
            key={invite.id}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-900 px-3.5 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{invite.applicationName}</p>
              <p className="text-[12px] text-ink-subtle">
                from {invite.ownerName} · expires {formatRelative(invite.expiresAt)}
              </p>
            </div>
            <button type="button" disabled={busy !== null} onClick={() => respond(invite.id, true)} className="btn btn-sm btn-primary">
              {busy === invite.id ? <Spinner /> : <Check className="h-3.5 w-3.5" />}
              Accept
            </button>
            <button type="button" disabled={busy !== null} onClick={() => respond(invite.id, false)} className="btn btn-sm btn-ghost">
              <X className="h-3.5 w-3.5" />
              Decline
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
