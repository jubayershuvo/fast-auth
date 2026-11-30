"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";

/** Accept button for the emailed invitation link (signed-in, matching email). */
export function AcceptInvite({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ applicationId: string }>(`/api/dashboard/invitations/${memberId}`, {
        method: "POST",
        body: { accept: true },
      });
      router.push(`/dashboard/applications/${result.applicationId}/users`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not accept the invitation.");
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert variant="error" message={error} /> : null}
      <button type="button" onClick={accept} disabled={pending} className="btn btn-md btn-primary w-full">
        {pending ? <Spinner /> : <Check className="h-4 w-4" />}
        Accept invitation
      </button>
    </div>
  );
}
