"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Mail, MailCheck, Trash2, UserPlus, UsersRound, Undo2 } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { EmptyState } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatRelative } from "@/lib/cn";
import type { PublicAppMember } from "@/models/AppMember";

export function ResellerManager({
  appId,
  appName,
  members,
}: {
  appId: string;
  appName: string;
  members: PublicAppMember[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const base = `/api/dashboard/applications/${appId}/resellers`;

  const [inviting, setInviting] = useState(false);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ email: string; link: string; emailSent: boolean } | null>(null);
  const [removing, setRemoving] = useState<PublicAppMember | null>(null);

  const invites = members.filter((m) => m.status === "pending");
  const resellers = members.filter((m) => m.status === "active" || m.status === "suspended");

  function openInvite() {
    setEmail("");
    setError(null);
    setInviting(true);
  }

  async function sendInvite(to: string, fromForm: boolean) {
    setPending(true);
    if (fromForm) setError(null);
    try {
      const result = await apiFetch<{ link: string; emailSent: boolean }>(base, {
        method: "POST",
        body: { email: to },
      });
      setInviting(false);
      setSent({ email: to, link: result.link, emailSent: result.emailSent });
      router.refresh();
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : "Could not send the invitation.";
      if (fromForm) setError(message);
      else toast({ tone: "error", title: message });
    } finally {
      setPending(false);
    }
  }

  async function submitInvite(event: FormEvent) {
    event.preventDefault();
    await sendInvite(email, true);
  }

  async function run(call: () => Promise<unknown>, success: string, done: () => void) {
    setPending(true);
    try {
      await call();
      toast({ tone: "success", title: success });
      done();
      router.refresh();
    } catch (err) {
      toast({ tone: "error", title: err instanceof ApiClientError ? err.message : "The request failed." });
    } finally {
      setPending(false);
    }
  }

  const inviteButton = (
    <button type="button" onClick={openInvite} className="btn btn-md btn-primary">
      <UserPlus className="h-4 w-4" />
      Invite reseller
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-[13px] leading-relaxed text-ink-muted">
          A reseller sees <strong className="text-ink">{appName}</strong> in their own Applications list, can create
          customer accounts in it, and manages <strong className="text-ink">only the customers they created</strong>.
          You keep full control and see everyone.
        </p>
        {inviteButton}
      </div>

      {invites.length > 0 ? (
        <section className="card overflow-hidden">
          <header className="flex items-center gap-2 border-b border-line px-4 py-3">
            <Mail className="h-4 w-4 text-ink-subtle" />
            <h2 className="text-sm font-semibold">Pending invitations</h2>
          </header>
          <ul className="divide-y divide-line">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{invite.email}</p>
                  <p className="text-[12px] text-ink-subtle">
                    {invite.isExpired ? "Expired" : `Expires ${formatRelative(invite.expiresAt)}`}
                  </p>
                </div>
                <button type="button" disabled={pending} onClick={() => sendInvite(invite.email, false)} className="btn btn-sm btn-secondary">
                  Resend
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(() => apiFetch(`${base}/${invite.id}`, { method: "DELETE" }), "Invitation withdrawn", () => undefined)
                  }
                  className="btn btn-sm btn-ghost text-danger-400"
                >
                  Withdraw
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card overflow-hidden">
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <UsersRound className="h-4 w-4 text-ink-subtle" />
          <h2 className="text-sm font-semibold">Resellers of this application</h2>
          <span className="tnum ml-auto text-[12px] text-ink-subtle">{resellers.length}</span>
        </header>

        {resellers.length === 0 ? (
          <EmptyState
            title="No resellers yet"
            description="Invite someone by email. After they accept, this application shows up in their Applications list."
            icon={UsersRound}
            action={inviteButton}
          />
        ) : (
          <ul className="divide-y divide-line">
            {resellers.map((reseller) => {
              const suspended = reseller.status === "suspended";
              const label = reseller.name ?? reseller.email;
              return (
                <li key={reseller.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600/20 text-[12px] font-semibold uppercase text-brand-300">
                    {label.slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium">
                      {reseller.userId ? (
                        <Link
                          href={`/dashboard/applications/${appId}/resellers/${reseller.userId}`}
                          className="hover:text-brand-400 hover:underline"
                        >
                          {label}
                        </Link>
                      ) : (
                        label
                      )}
                      {suspended ? (
                        <span className="badge border border-danger-500/30 bg-danger-900/50 text-danger-400">Suspended</span>
                      ) : null}
                    </p>
                    <p className="truncate text-[12px] text-ink-subtle">{reseller.email}</p>
                    <p className="mt-0.5 text-[12px] text-ink-subtle">
                      {reseller.usersCreated} customer{reseller.usersCreated === 1 ? "" : "s"} · joined{" "}
                      {formatDate(reseller.acceptedAt ?? reseller.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {reseller.userId ? (
                      <Link
                        href={`/dashboard/applications/${appId}/resellers/${reseller.userId}`}
                        className="btn btn-sm btn-secondary"
                      >
                        Details
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        run(
                          () => apiFetch(`${base}/${reseller.id}`, { method: "PATCH", body: { suspended: !suspended } }),
                          suspended ? "Reseller reinstated" : "Reseller suspended",
                          () => undefined,
                        )
                      }
                      className="btn btn-sm btn-ghost"
                    >
                      {suspended ? <Undo2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                      {suspended ? "Reinstate" : "Suspend"}
                    </button>
                    <button type="button" onClick={() => setRemoving(reseller)} className="btn btn-sm btn-ghost text-danger-400" aria-label={`Remove ${label}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal
        open={inviting}
        onClose={() => setInviting(false)}
        title="Invite a reseller"
        description={`They’ll get an email. They sign in (or create an account) with this address, then accept to see ${appName}.`}
        footer={
          <>
            <button type="button" onClick={() => setInviting(false)} className="btn btn-sm btn-ghost">Cancel</button>
            <button type="submit" form="invite-reseller" disabled={pending} className="btn btn-sm btn-primary">
              {pending ? <Spinner /> : null} Send invitation
            </button>
          </>
        }
      >
        <form id="invite-reseller" onSubmit={submitInvite} className="space-y-4">
          {error ? <Alert variant="error" message={error} /> : null}
          <div>
            <label htmlFor="reseller-email" className="label">Email address</label>
            <input
              id="reseller-email"
              type="email"
              required
              autoFocus
              className="input"
              placeholder="reseller@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={sent !== null}
        onClose={() => setSent(null)}
        title="Invitation created"
        footer={<button type="button" onClick={() => setSent(null)} className="btn btn-sm btn-primary">Done</button>}
      >
        {sent ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-success-500/30 bg-success-900/40 px-3.5 py-3 text-[13px] text-success-400">
              <MailCheck className="mt-px h-4 w-4 shrink-0" />
              <span>
                {sent.emailSent ? `We emailed ${sent.email}.` : `Email isn’t configured, so nothing was sent to ${sent.email}.`}{" "}
                You can also send them this link yourself:
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-surface-950 py-1.5 pl-3 pr-1.5">
              <code className="min-w-0 flex-1 break-anywhere font-mono text-[12px]">{sent.link}</code>
              <CopyButton value={sent.link} label="Copy invitation link" variant="secondary">Copy</CopyButton>
            </div>
            <p className="text-[12px] text-ink-subtle">They must use the address {sent.email}, with a verified email.</p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={removing ? `Remove ${removing.name ?? removing.email}?` : "Remove reseller"}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRemoving(null)} className="btn btn-sm btn-ghost">Cancel</button>
            <button
              type="button"
              disabled={pending}
              className="btn btn-sm btn-danger"
              onClick={() =>
                removing &&
                run(() => apiFetch(`${base}/${removing.id}`, { method: "DELETE" }), "Reseller removed", () => setRemoving(null))
              }
            >
              {pending ? <Spinner /> : null} Remove
            </button>
          </>
        }
      >
        <Alert variant="warning">
          They lose access to this application immediately. Their {removing?.usersCreated ?? 0} customer
          {removing?.usersCreated === 1 ? "" : "s"} are <strong>kept</strong> and become yours.
        </Alert>
      </Modal>
    </div>
  );
}
