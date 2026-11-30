import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ServerCog } from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { isEmailPasswordEnabled, isRegistrationAllowed } from "@/lib/auth-method";
import { listEnabledProviders } from "@/lib/oauth-config";

export const metadata: Metadata = {
  title: "Sign in",
};

/** The only reasons a sign-in can bounce back here — a fixed vocabulary. */
const ERRORS: Record<string, string> = {
  state_expired: "The sign-in took too long. Please try again.",
  access_denied: "Sign-in was cancelled.",
  oauth_unavailable: "That provider is not available right now.",
  oauth_failed: "We couldn’t sign you in. Please try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  // Only providers that are enabled AND fully configured (admin panel first,
  // environment as fallback) are offered.
  const providers = await listEnabledProviders("customer");
  // The password form shows only while the operator has left email+password on.
  // Hiding it is a convenience; the server enforces it either way.
  const [passwordEnabled, registrationOpen] = await Promise.all([
    isEmailPasswordEnabled(),
    isRegistrationAllowed(),
  ]);
  const { error } = await searchParams;
  const code = typeof error === "string" ? error : undefined;
  const message = code ? (ERRORS[code] ?? ERRORS.oauth_failed) : null;

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-[26px] font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Sign in to manage your applications, customers and resellers.
        </p>
      </header>

      {message ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-danger-500/30 bg-danger-900/40 px-3.5 py-3 text-[13px] text-danger-400"
        >
          <AlertCircle className="mt-px h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      ) : null}

      <div className="space-y-6">
        {passwordEnabled ? <LoginForm providers={providers} /> : null}

        <SocialAuthButtons providers={providers} realm="customer" action="Continue" />

        {!passwordEnabled && providers.length === 0 ? (
          <div className="well p-4 text-[13px] text-ink-muted">
            <p className="flex items-center gap-2 font-medium text-ink">
              <ServerCog className="h-4 w-4 text-ink-subtle" />
              No sign-in method is available
            </p>
            <p className="mt-2">
              Turn on email &amp; password or add a social provider at{" "}
              <code className="font-mono">/admin</code> → Sign-in &amp; email, or set provider
              credentials in the environment.
            </p>
          </div>
        ) : null}
      </div>

      {passwordEnabled && registrationOpen ? (
        <p className="mt-8 text-[13px] text-ink-muted">
          New here?{" "}
          <Link href="/register" className="font-medium text-brand-400 hover:underline">
            Create an account
          </Link>
        </p>
      ) : null}

      <p className="mt-4 text-[12px] leading-relaxed text-ink-subtle">
        Invited to resell an application? Sign in (or create an account) with the email address the
        invitation was sent to, then accept it from your dashboard.
      </p>
    </div>
  );
}
