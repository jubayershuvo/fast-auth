import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, ShieldCheck } from "lucide-react";

import { AdminLoginForm, NoAdminNotice } from "@/components/admin/admin-login-form";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { ThemeToggle } from "@/components/ui/theme";
import { getAdminIdentity } from "@/lib/admin-session";
import { listEnabledProviders } from "@/lib/oauth-config";
import { readAdminEmailAllowlist } from "@/lib/oauth-env";
import { connectToDatabase } from "@/lib/mongodb";
import { AdminUserModel } from "@/models/AdminUser";

export const metadata: Metadata = {
  title: "Administrator sign in",
  // Operator back-office: never index or cache.
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  oauth_failed:
    "That account is not an administrator. Add its verified email to ADMIN_EMAILS, or create one with `npm run create-admin`.",
  state_expired: "The sign-in took too long. Please try again.",
  access_denied: "Sign-in was cancelled.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  // Already signed in? Skip straight to the panel.
  if (await getAdminIdentity()) {
    redirect("/admin");
  }

  await connectToDatabase();
  const [adminCount, providers, { error }] = await Promise.all([
    AdminUserModel.estimatedDocumentCount(),
    listEnabledProviders("admin"),
    searchParams,
  ]);
  const allowlist = readAdminEmailAllowlist();
  const code = typeof error === "string" ? error : undefined;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-6">
      <div className="absolute inset-0 bg-glow" aria-hidden />
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="relative w-full max-w-[420px]">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-500/15 ring-1 ring-danger-500/30">
            <ShieldCheck className="h-5 w-5 text-danger-400" />
          </span>
          <div>
            <p className="text-[15px] font-semibold tracking-tight">FastAuth</p>
            <p className="eyebrow">Operator console</p>
          </div>
        </div>

        <div className="card p-6">
          <h1 className="text-lg font-semibold tracking-tight">Administrator sign in</h1>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            Restricted to platform operators. Continue with the account whose email is allowed.
          </p>

          {code ? (
            <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-500/30 bg-danger-900/40 px-3.5 py-3 text-[13px] text-danger-400">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" />
              <span>{ERRORS[code] ?? ERRORS.oauth_failed}</span>
            </div>
          ) : null}

          <div className="mt-5 space-y-5">
            <AdminLoginForm />
            <SocialAuthButtons providers={providers} realm="admin" action="Sign in" />

            {adminCount === 0 ? (
              <>
                <NoAdminNotice />
                {allowlist.length === 0 ? (
                  <p className="well p-3.5 text-[13px] text-ink-muted">
                    To sign in with a provider instead, set{" "}
                    <code className="font-mono">ADMIN_EMAILS=you@example.com</code> in the environment.
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        </div>

        <p className="mt-5 text-center text-[12px] text-ink-subtle">
          <Link href="/login" className="hover:text-ink">
            ← Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
