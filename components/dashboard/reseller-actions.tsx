"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Trash2, Undo2 } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

/**
 * Owner actions on one reseller: suspend / reinstate and remove.
 * `usersCreated` is only used to say what removal does to their customers.
 */
export function ResellerActions({
  appId,
  memberId,
  name,
  suspended,
  usersCreated,
}: {
  appId: string;
  memberId: string;
  name: string;
  suspended: boolean;
  usersCreated: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const base = `/api/dashboard/applications/${appId}/resellers/${memberId}`;
  const [pending, setPending] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function toggle() {
    setPending(true);
    try {
      await apiFetch(base, { method: "PATCH", body: { suspended: !suspended } });
      toast({ tone: "success", title: suspended ? "Reseller reinstated" : "Reseller suspended" });
      router.refresh();
    } catch (error) {
      toast({ tone: "error", title: error instanceof ApiClientError ? error.message : "The request failed." });
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    setPending(true);
    try {
      await apiFetch(base, { method: "DELETE" });
      toast({ tone: "success", title: "Reseller removed" });
      router.push(`/dashboard/applications/${appId}/resellers`);
      router.refresh();
    } catch (error) {
      toast({ tone: "error", title: error instanceof ApiClientError ? error.message : "The request failed." });
      setPending(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={toggle} disabled={pending} className="btn btn-md btn-secondary">
          {pending ? <Spinner /> : suspended ? <Undo2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
          {suspended ? "Reinstate" : "Suspend"}
        </button>
        <button type="button" onClick={() => setConfirmRemove(true)} disabled={pending} className="btn btn-md btn-danger-soft">
          <Trash2 className="h-4 w-4" />
          Remove
        </button>
      </div>

      <Modal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={`Remove ${name}?`}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setConfirmRemove(false)} className="btn btn-sm btn-ghost">Cancel</button>
            <button type="button" onClick={remove} disabled={pending} className="btn btn-sm btn-danger">
              {pending ? <Spinner /> : null} Remove
            </button>
          </>
        }
      >
        <Alert variant="warning">
          They lose access to this application immediately. Their {usersCreated} customer
          {usersCreated === 1 ? "" : "s"} {usersCreated === 1 ? "is" : "are"} <strong>kept</strong> and become yours.
        </Alert>
      </Modal>
    </>
  );
}
