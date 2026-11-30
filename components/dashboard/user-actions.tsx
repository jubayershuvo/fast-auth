"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, LogOut, ShieldBan, ShieldCheck, Trash2, KeyRound, RotateCcw } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { ShareCredentials } from "@/components/ui/share-credentials";
import { DeviceLimitEditor } from "@/components/dashboard/device-limit-editor";

/**
 * Action bar for a single application user.
 * Every call is scoped by BOTH applicationId and userId on the server.
 */
export function UserActions({
  appId,
  publicAppId,
  appName,
  username,
  userId,
  isBanned,
  maxDevices,
  devicesUsed,
  activeSessions,
}: {
  appId: string;
  publicAppId: string;
  appName: string;
  username: string;
  userId: string;
  isBanned: boolean;
  maxDevices: number;
  devicesUsed: number;
  activeSessions: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** Non-null while the one-time password reveal dialog is open. */
  const [newPassword, setNewPassword] = useState<string | null>(null);

  const base = `/api/dashboard/applications/${appId}/users/${userId}`;

  /**
   * Reset to a server-generated password and SHOW it.
   *
   * The password used to be generated here with Math.random() and sent up in a
   * PATCH. That was wrong twice over: Math.random() is a seeded, predictable
   * PRNG, and the owner was never shown the value, so "Reset password" locked
   * the end user out of their own account. The server now generates it with a
   * CSPRNG and returns the plaintext exactly once — so it has to be displayed,
   * or the same lock-out returns.
   */
  async function resetPassword() {
    setPending("password");
    setError(null);
    try {
      const result = await apiFetch<{ password: string; sessionsRevoked: number }>(
        `${base}/reset-password`,
        { method: "POST" },
      );

      setPending(null);
      setNewPassword(result.password);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not reset the password.");
      setPending(null);
    }
  }

  async function run(key: string, call: () => Promise<unknown>, title: string) {
    setPending(key);
    setError(null);
    try {
      await call();
      toast({ tone: "success", title });
      setPending(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "The request failed.");
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert variant="error" message={error} /> : null}

      <div className="flex flex-wrap gap-2">
        {isBanned ? (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => run("unban", () => apiFetch(`${base}/unban`, { method: "POST", body: {} }), "User unbanned")}
            className="btn btn-sm btn-secondary"
          >
            {pending === "unban" ? <Spinner /> : <ShieldCheck className="h-3.5 w-3.5" />}
            Unban
          </button>
        ) : (
          <a href="#ban" className="btn btn-sm btn-secondary">
            <ShieldBan className="h-3.5 w-3.5" />
            Ban
          </a>
        )}

        <DeviceLimitEditor
          appId={appId}
          userId={userId}
          username={username}
          current={maxDevices}
          devicesUsed={devicesUsed}
        />

        <button
          type="button"
          disabled={pending !== null || devicesUsed === 0}
          onClick={() => run(
            "devices",
            () => apiFetch(`${base}/reset-devices`, { method: "POST" }),
            `Reset ${devicesUsed} device${devicesUsed === 1 ? "" : "s"}`,
          )}
          className="btn btn-sm btn-secondary"
        >
          {pending === "devices" ? <Spinner /> : <Fingerprint className="h-3.5 w-3.5" />}
          Reset devices ({devicesUsed})
        </button>

        <button
          type="button"
          disabled={pending !== null || activeSessions === 0}
          onClick={() => run(
            "sessions",
            () => apiFetch(`${base}/revoke-sessions`, { method: "POST", body: {} }),
            `Revoked ${activeSessions} session${activeSessions === 1 ? "" : "s"}`,
          )}
          className="btn btn-sm btn-secondary"
        >
          {pending === "sessions" ? <Spinner /> : <LogOut className="h-3.5 w-3.5" />}
          Revoke sessions ({activeSessions})
        </button>

        <button
          type="button"
          disabled={pending !== null}
          onClick={resetPassword}
          className="btn btn-sm btn-secondary"
        >
          {pending === "password" ? <Spinner /> : <RotateCcw className="h-3.5 w-3.5" />}
          Reset password
        </button>

        <button
          type="button"
          disabled={pending !== null}
          onClick={() => setConfirmDelete(true)}
          className="btn btn-sm btn-danger-soft"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>

      {confirmDelete ? (
        <div className="rounded-lg border border-danger-500/30 bg-danger-900/30 p-3">
          <p className="text-[13px] text-ink">
            Delete this user, their devices and sessions? This cannot be undone.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => run("delete", () => apiFetch(base, { method: "DELETE" }), "User deleted")}
              className="btn btn-sm btn-danger"
            >
              {pending === "delete" ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" />}
              Yes, delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="btn btn-sm btn-ghost"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <Modal
        open={newPassword !== null}
        onClose={() => setNewPassword(null)}
        title="New password — copy it now"
        description="Shown only once. Every live session was revoked, so send these details to the user."
        footer={
          <button type="button" onClick={() => setNewPassword(null)} className="btn btn-sm btn-primary">
            Done
          </button>
        }
      >
        {newPassword !== null ? (
          <ShareCredentials
            appName={appName}
            publicAppId={publicAppId}
            username={username}
            password={newPassword}
          />
        ) : null}
      </Modal>

      <p className="flex items-start gap-1.5 text-[12px] text-ink-subtle">
        <KeyRound className="mt-px h-3.5 w-3.5 shrink-0" />
        Resetting generates a new random password on the server and revokes all live
        sessions. The new password is shown once and is not recoverable afterwards.
      </p>
    </div>
  );
}
