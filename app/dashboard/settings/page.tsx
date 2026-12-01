import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/ui";
import { Detail } from "@/components/ui/detail";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { ChangePasswordForm } from "@/components/dashboard/change-password-form";
import { ApiKeyManager } from "@/components/dashboard/api-key-manager";
import { KeyRound } from "lucide-react";
import { requireDashboardUserPage } from "@/lib/authorization";
import { listActiveSessions } from "@/lib/session";
import { listLinkedAccounts } from "@/lib/oauth-user";
import { listUserApiKeys, MAX_USER_API_KEYS } from "@/lib/user-api-keys";
import { connectToDatabase } from "@/lib/mongodb";
import { formatDateTime } from "@/lib/cn";
import { UserModel, toUserContact } from "@/models/User";

export const metadata: Metadata = { title: "Settings" };

/** Profile, contact card and the sessions signed in to this account. */
export default async function SettingsPage() {
  const user = await requireDashboardUserPage();
  await connectToDatabase();
  const [sessions, record, linked, apiKeys] = await Promise.all([
    listActiveSessions(user.id),
    UserModel.findById(user.id).select("contact contactLinks").lean(),
    listLinkedAccounts(user.id, "customer"),
    listUserApiKeys(user.id),
  ]);

  return (
    <div className="page page-md space-y-6">
      <PageHeader title="Settings" description="Your profile, and what your customers see when they need help." />

      <section className="card p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-ink">Account</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Detail label="Email">{user.email}</Detail>
          <Detail label="Signed in with">
            {linked.length === 0 ? "—" : linked.map((item) => item.provider).join(", ")}
          </Detail>
        </div>
        <div className="mt-6 border-t border-line pt-6">
          <ProfileForm
            initialName={user.name}
            initialContact={toUserContact(record)}
          />
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <KeyRound className="h-4 w-4 text-ink-subtle" />
          Change password
        </h2>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          Changing your password signs you out of every other browser. Accounts that sign in with a
          provider only can set a password from the sign-in page (“Forgot password”).
        </p>
        <div className="mt-4">
          <ChangePasswordForm />
        </div>
      </section>

      <ApiKeyManager keys={apiKeys} limit={MAX_USER_API_KEYS} />

      <section className="card overflow-hidden">
        <header className="flex items-center gap-2 border-b border-line px-5 py-3.5">
          <ShieldCheck className="h-4 w-4 text-ink-subtle" />
          <h2 className="text-sm font-semibold text-ink">Active sessions</h2>
        </header>
        {sessions.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-ink-muted">No active sessions.</p>
        ) : (
          <ul className="divide-y divide-line">
            {sessions.map((session) => (
              <li key={session._id.toString()} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] text-ink">{session.userAgent ?? "Unknown device"}</p>
                  <p className="font-mono text-[11px] text-ink-subtle">{session.ip ?? "unknown ip"}</p>
                </div>
                <span className="shrink-0 text-[12px] text-ink-subtle">until {formatDateTime(session.expiresAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
