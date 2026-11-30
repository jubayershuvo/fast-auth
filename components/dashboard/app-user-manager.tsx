"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, ShieldBan, CalendarPlus, Trash2, Undo2, Users, CheckCircle2 } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, Spinner, type AlertMessage } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui";
import { TableScroll } from "@/components/ui/table-scroll";
import { useToast } from "@/components/ui/toast";
import { SearchFilter } from "@/components/dashboard/search-filter";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { formatDeviceLimit } from "@/lib/device-limit";
import { ShareCredentials } from "@/components/ui/share-credentials";
import { DeviceLimitEditor } from "@/components/dashboard/device-limit-editor";
import type { PublicAppUser } from "@/models/AppUser";
import { ActionDialog, CreateUserModal, inDays } from "./user-dialogs";
import { BanUserDialog, ExtendUserDialog, type UserAction } from "./user-action-dialogs";

/**
 * Application-user table with the common lifecycle actions.
 *
 * Deeper management (password reset, device limit, live devices and sessions)
 * lives on each user's detail page.
 */
export function AppUserManager({
  appId,
  publicAppId,
  appName,
  isOwner,
  users,
  total = users.length,
  search,
  listPath,
  hideCreate = false,
}: {
  appId: string;
  /** The public `fa_…` id, used to build the buyer's login link. */
  publicAppId: string;
  appName: string;
  /** Admins also see WHO created each account; resellers only see their own. */
  isOwner: boolean;
  users: PublicAppUser[];
  /** Total matching the query, which may exceed `users` on a later page. */
  total?: number;
  /** Where the search box submits. Defaults to the application's users page. */
  listPath?: string;
  /** Hide "New user" — used on a reseller's page, where accounts are THEIRS to create. */
  hideCreate?: boolean;
  /** Active search term, used only to word the empty state. */
  search?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [creating, setCreating] = useState(false);
  /** Holds the plaintext password just long enough to hand it to the buyer. */
  const [created, setCreated] = useState<{ name: string; username: string; password: string } | null>(null);
  const [action, setAction] = useState<UserAction | null>(null);
  const [pending, setPending] = useState(false);
  const [alert, setAlert] = useState<AlertMessage | null>(null);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [maxDevices, setMaxDevices] = useState(1);
  const [expiry, setExpiry] = useState<"lifetime" | number>(30);

  const [banReason, setBanReason] = useState("");
  const [banRevoke, setBanRevoke] = useState(true);
  const [extendDays, setExtendDays] = useState<number | "lifetime">(30);
  const [extendFrom, setExtendFrom] = useState<"now" | "previous">("now");

  const base = `/api/dashboard/applications/${appId}/users`;

  function close() {
    setAlert(null);
    setPending(false);
  }

  function open(next: UserAction) {
    close();
    setAction(next);
  }

  async function run(call: () => Promise<unknown>, successTitle: string) {
    setPending(true);
    setAlert(null);
    try {
      await call();
      toast({ tone: "success", title: successTitle });
      close();
      setAction(null);
      router.refresh();
    } catch (error) {
      setAlert({
        variant: "error",
        message: error instanceof ApiClientError ? error.message : "The request failed.",
        fields: error instanceof ApiClientError ? error.details : undefined,
      });
      setPending(false);
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setAlert(null);
    try {
      await apiFetch(base, {
        method: "POST",
        body: {
          name,
          username,
          password,
          maxDevices,
          expiresAt: expiry === "lifetime" ? "lifetime" : inDays(expiry),
        },
      });
      toast({ tone: "success", title: `User ${username} created` });
      setCreated({ name, username, password });
      setCreating(false);
      setName("");
      setUsername("");
      setPassword("");
      close();
      router.refresh();
    } catch (error) {
      setAlert({
        variant: "error",
        message: error instanceof ApiClientError ? error.message : "Could not create the user.",
        fields: error instanceof ApiClientError ? error.details : undefined,
      });
      setPending(false);
    }
  }

  // Hoisted so the populated header and the empty state share one button.
  // Defining it per branch previously left the empty state with no way to
  // create the very first end user.
  const createButton = hideCreate ? null : (
    <button type="button" onClick={() => { setCreating(true); close(); }} className="btn btn-md btn-primary">
      <Plus className="h-4 w-4" />
      New user
    </button>
  );

  /** The per-user action cluster, shared by the desktop table and the mobile cards. */
  const rowActions = (user: PublicAppUser) => (
      <div className="flex flex-wrap items-center gap-1">
        <DeviceLimitEditor
          appId={appId}
          userId={user.id}
          username={user.username}
          current={user.maxDevices}
          variant="icon"
        />
        <ShareMenu publicAppId={publicAppId} username={user.username} />
        {user.isBanned ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(
              () => apiFetch(`${base}/${user.id}/unban`, { method: "POST", body: {} }),
              `${user.username} unbanned`,
            )}
            className="btn btn-sm btn-ghost"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Unban
          </button>
        ) : (
          <button
            type="button"
            onClick={() => { setBanReason(""); open({ kind: "ban", user }); }}
            className="btn btn-sm btn-ghost"
          >
            <ShieldBan className="h-3.5 w-3.5" />
            Ban
          </button>
        )}
        <button
          type="button"
          onClick={() => open({ kind: "extend", user })}
          className="btn btn-sm btn-ghost"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          Extend
        </button>
        <button
          type="button"
          onClick={() => open({ kind: "delete", user })}
          className="btn btn-sm btn-ghost text-danger-400"
          aria-label={`Delete ${user.username}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
  );

  return (
    <>
      {users.length === 0 ? (
        <div className="card">
          <EmptyState
            title={search ? "No users match your search" : "No users yet"}
            description={
              search
                ? "Try a different username."
                : "Add your first end user to start issuing credentials."
            }
            icon={Users}
            action={createButton}
          />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              {createButton}
              <p className="text-[13px] text-ink-muted">
                {total} user{total === 1 ? "" : "s"}
                {search ? ` matching “${search}”` : ""}
              </p>
            </div>
            <SearchFilter
              action={listPath ?? `/dashboard/applications/${appId}/users`}
              search={search}
              placeholder="Search username…"
              className="w-full sm:w-auto sm:min-w-[16rem]"
            />
          </div>

          {/* Phones and small tablets: one card per user. */}
          <ul className="space-y-3 md:hidden">
            {users.map((user) => (
              <li key={user.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/dashboard/applications/${appId}/users/${user.id}`} className="min-w-0">
                    <span className="block truncate text-[15px] font-medium">{user.name}</span>
                    <span className="block truncate font-mono text-[12px] text-ink-subtle">{user.username}</span>
                  </Link>
                  {user.isBanned ? (
                    <span className="badge border border-danger-500/30 bg-danger-900/50 text-danger-400">Banned</span>
                  ) : user.isExpired ? (
                    <span className="badge border border-warn-500/30 bg-warn-900/50 text-warn-400">Expired</span>
                  ) : (
                    <span className="badge border border-success-500/30 bg-success-900/50 text-success-400">Active</span>
                  )}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-ink-subtle">Expires</dt>
                    <dd className="text-ink-muted">
                      {user.expiresAt === null ? "Lifetime" : new Date(user.expiresAt).toLocaleDateString("en-GB")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-ink-subtle">Devices</dt>
                    <dd className="tnum text-ink-muted">{formatDeviceLimit(user.maxDevices)}</dd>
                  </div>
                  {isOwner ? (
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-ink-subtle">Created by</dt>
                      <dd className="text-ink-muted">
                        {user.createdByRole === "reseller" && user.createdById ? (
                          <Link
                            href={`/dashboard/applications/${appId}/resellers/${user.createdById}`}
                            className="text-info-400 hover:underline"
                          >
                            {user.createdByName ?? "Reseller"} →
                          </Link>
                        ) : (
                          "You"
                        )}
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-ink-subtle">Last login</dt>
                    <dd className="text-ink-muted">
                      {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString("en-GB") : "Never"}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 border-t border-line pt-3">{rowActions(user)}</div>
              </li>
            ))}
          </ul>

          {/* md and up: the full table. */}
          <div className="card hidden overflow-hidden md:block">
            <TableScroll label="End users">
          <table className="w-full min-w-[820px]">
            <thead className="border-b border-line bg-surface-850">
              <tr>
                <th className="table-head">Username</th>
                <th className="table-head">Status</th>
                <th className="table-head">Expires</th>
                <th className="table-head">Devices</th>
                {isOwner ? <th className="table-head">Created by</th> : null}
                <th className="table-head">Last login</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-surface-850/50">
                  <td className="table-cell font-medium">
                    {/* Name above, login handle below: the owner recognises people
                        by name but authenticates them by username, and both are
                        needed. */}
                    <Link
                      href={`/dashboard/applications/${appId}/users/${user.id}`}
                      className="block hover:text-brand-300"
                    >
                      <span className="block truncate">{user.name}</span>
                      <span className="block truncate font-mono text-[11px] font-normal text-ink-subtle">
                        {user.username}
                      </span>
                    </Link>
                  </td>
                  <td className="table-cell">
                    {user.isBanned ? (
                      <span className="badge border border-danger-500/30 bg-danger-900/50 text-danger-400">Banned</span>
                    ) : user.isExpired ? (
                      <span className="badge border border-warn-500/30 bg-warn-900/50 text-warn-400">Expired</span>
                    ) : (
                      <span className="badge border border-success-500/30 bg-success-900/50 text-success-400">Active</span>
                    )}
                  </td>
                  <td className="table-cell text-ink-muted">
                    {user.expiresAt === null
                      ? "Lifetime"
                      : new Date(user.expiresAt).toLocaleDateString("en-GB")}
                  </td>
                  <td className="table-cell tnum text-ink-muted">{formatDeviceLimit(user.maxDevices)}</td>
                  {isOwner ? (
                    <td className="table-cell text-ink-muted">
                      {user.createdByRole === "reseller" ? (
                        <Link
                          href={`/dashboard/applications/${appId}/resellers/${user.createdById}`}
                          className="badge border border-info-500/30 bg-info-900/50 text-info-400 transition-colors hover:border-info-400 hover:bg-info-900"
                          title="View reseller"
                        >
                          {user.createdByName ?? "Reseller"} →
                        </Link>
                      ) : (
                        <span className="text-[13px]">You</span>
                      )}
                    </td>
                  ) : null}
                  <td className="table-cell text-ink-muted">
                    {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("en-GB") : "Never"}
                  </td>
                  <td className="table-cell">
                    {rowActions(user)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
            </TableScroll>
          </div>
        </>
      )}

      <CreateUserModal
        open={creating}
        onClose={() => setCreating(false)}
        alert={alert}
        form={{
          username, password, maxDevices, expiry,
          name, setName, setUsername, setPassword, setMaxDevices, setExpiry, onSubmit: handleCreate,
        }}
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="btn btn-sm btn-ghost">Cancel</button>
            <button type="submit" form="create-user" disabled={pending} className="btn btn-sm btn-primary">
              {pending ? <Spinner /> : null} Create user
            </button>
          </>
        }
      />

      <Modal
        open={created !== null}
        onClose={() => setCreated(null)}
        title="Account created"
        description="Send these details to your buyer. The password is shown only now."
        footer={
          <button type="button" onClick={() => setCreated(null)} className="btn btn-sm btn-primary">
            Done
          </button>
        }
      >
        {created ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl border border-success-500/30 bg-success-900/40 px-3 py-2 text-[13px] text-success-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {created.name} can now sign in.
            </div>
            <ShareCredentials
              appName={appName}
              publicAppId={publicAppId}
              username={created.username}
              password={created.password}
            />
          </div>
        ) : null}
      </Modal>

      <BanUserDialog
        action={action}
        alert={alert}
        pending={pending}
        reason={banReason}
        revokeSessions={banRevoke}
        onReasonChange={setBanReason}
        onRevokeChange={setBanRevoke}
        onClose={() => setAction(null)}
        onConfirm={() => {
          if (action?.kind !== "ban") return;
          void run(
            () => apiFetch(`${base}/${action.user.id}/ban`, {
              method: "POST",
              body: { reason: banReason, revokeSessions: banRevoke },
            }),
            `${action.user.username} banned`,
          );
        }}
      />

      <ExtendUserDialog
        action={action}
        alert={alert}
        pending={pending}
        days={extendDays}
        from={extendFrom}
        onDaysChange={setExtendDays}
        onFromChange={setExtendFrom}
        onClose={() => setAction(null)}
        onConfirm={() => {
          if (action?.kind !== "extend") return;
          void run(
            () => apiFetch(`${base}/${action.user.id}/extend`, {
              method: "POST",
              // Lifetime has no "from": only send it for a numeric extension.
              body: extendDays === "lifetime" ? { days: "lifetime" } : { days: extendDays, from: extendFrom },
            }),
            extendDays === "lifetime" ? "Set to lifetime" : "Expiry extended",
          );
        }}
      />

      {action?.kind === "delete" ? (
        <ActionDialog
          open
          onClose={() => setAction(null)}
          title={`Delete ${action.user.username}`}
          alert={alert}
          footer={
            <>
              <button type="button" onClick={() => setAction(null)} className="btn btn-sm btn-ghost">Cancel</button>
              <button
                type="button"
                disabled={pending}
                className="btn btn-sm btn-danger"
                onClick={() => run(
                  () => apiFetch(`${base}/${action.user.id}`, { method: "DELETE" }),
                  "User deleted",
                )}
              >
                {pending ? <Spinner /> : null} Delete permanently
              </button>
            </>
          }
        >
          <Alert variant="error">
            This removes <strong>{action.user.username}</strong> along with their devices and
            sessions. Authentication history is retained for auditing.
          </Alert>
        </ActionDialog>
      ) : null}
    </>
  );
}

/**
 * Per-row quick copy: the buyer's login link and the username. (The password is
 * never recoverable; it can be copied right after creation or a reset.)
 */
function ShareMenu({ publicAppId, username }: { publicAppId: string; username: string }) {
  const link =
    typeof window === "undefined" ? "" : `${window.location.origin}/app/${encodeURIComponent(publicAppId)}/login`;
  return (
    <>
      <CopyButton value={username} label={`Copy username ${username}`} iconOnly />
      <CopyButton value={link} label="Copy buyer login link" className="px-2">
        Link
      </CopyButton>
    </>
  );
}
