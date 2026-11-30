"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { DeviceLimitInput } from "@/components/dashboard/device-limit-input";
import { MAX_DEVICE_LIMIT, MIN_DEVICE_LIMIT, formatDeviceLimit, isUnlimited } from "@/lib/device-limit";

/**
 * Edit how many devices one end user may activate.
 *
 * Saved with `PATCH …/users/:userId { maxDevices }`, which the server scopes to
 * what the caller may manage (an Admin: every user; a reseller: their own).
 * Lowering the limit does NOT unregister devices already activated — it only
 * stops new ones from being added until the count is back under the limit.
 */
export function DeviceLimitEditor({
  appId,
  userId,
  username,
  current,
  devicesUsed,
  variant = "button",
}: {
  appId: string;
  userId: string;
  username: string;
  current: number;
  /** When known, shown so the owner can see what lowering would mean. */
  devicesUsed?: number;
  variant?: "button" | "icon";
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 0 = unlimited is a valid value; otherwise 1–100.
  const valid =
    Number.isInteger(value) && (isUnlimited(value) || (value >= MIN_DEVICE_LIMIT && value <= MAX_DEVICE_LIMIT));
  const overUsed =
    devicesUsed !== undefined && valid && !isUnlimited(value) && value < devicesUsed;

  function show() {
    setValue(current);
    setError(null);
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/dashboard/applications/${appId}/users/${userId}`, {
        method: "PATCH",
        body: { maxDevices: value },
      });
      toast({ tone: "success", title: `Device limit for ${username}: ${formatDeviceLimit(value)}` });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update the device limit.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={show}
          className="btn btn-sm btn-ghost px-2"
          aria-label={`Edit device limit for ${username}`}
          title="Edit device limit"
        >
          <Fingerprint className="h-3.5 w-3.5" />
        </button>
      ) : (
        <button type="button" onClick={show} className="btn btn-sm btn-secondary">
          <Fingerprint className="h-3.5 w-3.5" />
          Device limit ({formatDeviceLimit(current)})
        </button>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Device limit"
        description={`How many devices ${username} can use at the same time.`}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-sm btn-ghost">
              Cancel
            </button>
            <button
              type="submit"
              form={`device-limit-${userId}`}
              disabled={pending || !valid || value === current}
              className="btn btn-sm btn-primary"
            >
              {pending ? <Spinner /> : null} Save
            </button>
          </>
        }
      >
        <form id={`device-limit-${userId}`} onSubmit={save} className="space-y-4">
          {error ? <Alert variant="error" message={error} /> : null}

          <DeviceLimitInput value={value} onChange={setValue} />

          {!valid ? (
            <p className="text-center text-[12px] text-danger-400">Enter a whole number from {MIN_DEVICE_LIMIT} to {MAX_DEVICE_LIMIT}, or choose Unlimited.</p>
          ) : null}

          {devicesUsed !== undefined ? (
            <p className="text-center text-[12px] text-ink-subtle">
              Currently using {devicesUsed} · limit {formatDeviceLimit(current)}.
            </p>
          ) : null}

          {overUsed ? (
            <Alert variant="warning">
              {username} already has {devicesUsed} devices registered. They stay registered; no new device can sign in
              until some are reset.
            </Alert>
          ) : null}
        </form>
      </Modal>
    </>
  );
}
