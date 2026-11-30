import type { Metadata } from "next";
import Link from "next/link";
import { MailWarning, Store } from "lucide-react";

import { AcceptInvite } from "@/components/dashboard/accept-invite";
import { BrandLink } from "@/components/ui/brand";
import { ThemeToggle } from "@/components/ui/theme";
import { connectToDatabase } from "@/lib/mongodb";
import { describeInviteToken } from "@/lib/resellers";
import { getSessionUser } from "@/lib/session";
import { UserModel } from "@/models/User";

export const metadata: Metadata = {
  title: "Reseller invitation",
  robots: { index: false, follow: false },
};

/**
 * Landing page for an emailed reseller invitation.
 *
 * It only EXPLAINS the invitation and offers the right next step. Accepting is
 * decided server-side by the signed-in account's VERIFIED email — never by the
 * link — so the token cannot be used to join an application as someone else.
 */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await describeInviteToken(token);
  const session = await getSessionUser();

  let verified = false;
  if (session) {
    await connectToDatabase();
    const row = await UserModel.findById(session.id).select("emailVerified").lean();
    verified = Boolean(row?.emailVerified);
  }

  const usable = invite?.state === "pending";
  const matches = Boolean(session && invite && session.email === invite.email);

  return (
    <div className="relative flex min-h-screen items-center justify-center px-6 py-12">
      <div className="absolute inset-0 bg-glow" aria-hidden />
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="relative w-full max-w-[420px]">
        <BrandLink className="mb-8" />

        <div className="card p-6">
          {usable && invite ? (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-600/15 text-brand-400">
                <Store className="h-5 w-5" />
              </span>
              <h1 className="mt-4 text-xl font-semibold tracking-tight">Resell {invite.applicationName}</h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                <strong className="text-ink">{invite.ownerName}</strong> invited you to create and manage customer
                accounts for this application. It will appear in your own Applications list, and you will see only the
                customers you create.
              </p>
              <p className="well mt-3 break-anywhere px-3 py-2 font-mono text-[13px] text-ink">{invite.email}</p>

              <div className="mt-5">
                {!session ? (
                  <div className="grid gap-2.5">
                    <Link href="/login" className="btn btn-md btn-primary w-full">Sign in to accept</Link>
                    <Link href="/register" className="btn btn-md btn-secondary w-full">Create an account</Link>
                    <p className="text-[12px] leading-relaxed text-ink-subtle">
                      Use the address above. After signing in, come back to this link or accept it from your dashboard.
                    </p>
                  </div>
                ) : matches && verified ? (
                  <AcceptInvite memberId={invite.id} />
                ) : matches ? (
                  <p className="rounded-xl border border-warn-500/30 bg-warn-900/40 px-3.5 py-3 text-[13px] text-warn-400">
                    Verify your email address first (check your inbox for the code), then return here.
                  </p>
                ) : (
                  <p className="rounded-xl border border-warn-500/30 bg-warn-900/40 px-3.5 py-3 text-[13px] text-warn-400">
                    You’re signed in as {session.email}, but this invitation is for {invite.email}. Sign out and use that
                    address.
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-warn-500/30 bg-warn-900/40 text-warn-400">
                <MailWarning className="h-5 w-5" />
              </span>
              <h1 className="mt-4 text-xl font-semibold tracking-tight">This invitation can’t be used</h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {invite?.state === "accepted"
                  ? "It has already been accepted. Open your dashboard to find the application."
                  : invite?.state === "expired"
                    ? "It has expired. Ask the owner to send a new one."
                    : invite?.state === "revoked"
                      ? "It was withdrawn by the owner."
                      : "The link isn’t valid. Check that you copied the whole link."}
              </p>
              <Link href={session ? "/dashboard" : "/login"} className="btn btn-md btn-secondary mt-5 w-full">
                {session ? "Go to dashboard" : "Go to sign in"}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
