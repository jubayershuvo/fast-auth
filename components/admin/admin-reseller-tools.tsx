"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, Undo2, UserPlus } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { useToast } from "@/components/ui/toast";

/** Operator: invite a reseller on behalf of a chosen Admin. */
export function AdminInviteReseller({
  owners,
}: {
  owners: Array<{ id: string; email: string; name: string }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState(owners[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ link: string }>("/api/admin/resellers", {
        method: "POST",
        body: { ownerId, email, applicationIds: [] },
      });
      setLink(result.link);
      setEmail("");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not send the invitation.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setLink(null); setError(null); }} className="btn btn-md btn-primary" disabled={owners.length === 0}>
        <UserPlus className="h-4 w-4" />
        Invite reseller
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Invite a reseller"
        description="Sent on behalf of the Admin you choose. The reseller can sell in all of that Admin’s applications."
        footer={
          link ? (
            <button type="button" onClick={() => setOpen(false)} className="btn btn-sm btn-primary">Done</button>
          ) : (
            <>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-sm btn-ghost">Cancel</button>
              <button type="submit" form="admin-invite" disabled={pending} className="btn btn-sm btn-primary">
                {pending ? <Spinner /> : null} Send invitation
              </button>
            </>
          )
        }
      >
        {link ? (
          <div className="space-y-3">
            <Alert variant="success" message="Invitation created. You can also send this link yourself:" />
            <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-surface-950 py-1.5 pl-3 pr-1.5">
              <code className="min-w-0 flex-1 break-anywhere font-mono text-[12px]">{link}</code>
              <CopyButton value={link} label="Copy invitation link" variant="secondary">Copy</CopyButton>
            </div>
          </div>
        ) : (
          <form id="admin-invite" onSubmit={submit} className="space-y-4">
            {error ? <Alert variant="error" message={error} /> : null}
            <div>
              <label htmlFor="inv-owner" className="label">Admin (workspace)</label>
              <select id="inv-owner" className="input" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>{owner.name} — {owner.email}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-email" className="label">Reseller email</label>
              <input id="inv-email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reseller@example.com" />
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}

export function AdminResellerSuspend({ id, suspended }: { id: string; suspended: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    try {
      await apiFetch(`/api/admin/resellers/${id}`, { method: "PATCH", body: { suspended: !suspended } });
      toast({ tone: "success", title: suspended ? "Reseller reinstated" : "Reseller suspended" });
      router.refresh();
    } catch (err) {
      toast({ tone: "error", title: err instanceof ApiClientError ? err.message : "The request failed." });
    } finally {
      setPending(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={pending} className="btn btn-sm btn-ghost">
      {suspended ? <Undo2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
      {suspended ? "Reinstate" : "Suspend"}
    </button>
  );
}
