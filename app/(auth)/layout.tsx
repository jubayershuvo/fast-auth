import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Boxes, Link2, UsersRound } from "lucide-react";

import { getSessionUser } from "@/lib/session";
import { ThemeToggle } from "@/components/ui/theme";
import { BrandLink } from "@/components/ui/brand";

export const metadata: Metadata = {
  title: "Sign in",
};

const POINTS = [
  { icon: Boxes, title: "One place for every app", text: "Create applications, issue accounts, set expiry and device limits." },
  { icon: UsersRound, title: "Resellers with their own scope", text: "Invite a reseller by email. They create and manage only the customers they sold to." },
  { icon: Link2, title: "A sign-in page for buyers", text: "Share one link. Buyers see their expiry, devices and who to contact." },
];

/**
 * (auth) route group — brand panel + centred form.
 * Already-authenticated visitors are redirected straight to the dashboard.
 */
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="relative hidden w-[48%] shrink-0 overflow-hidden border-r border-line bg-surface-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 bg-grid" aria-hidden />
        <div className="absolute inset-0 bg-glow" aria-hidden />

        <BrandLink className="relative" />

        <div className="relative max-w-md">
          <p className="eyebrow text-brand-400">Licence &amp; access platform</p>
          <h2 className="mt-3 text-[34px] font-semibold leading-[1.1] tracking-tight">
            Sell access.
            <br />
            <span className="text-ink-muted">Keep control.</span>
          </h2>

          <ul className="mt-10 space-y-5">
            {POINTS.map((point) => (
              <li key={point.title} className="flex items-start gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface-900 text-brand-400">
                  <point.icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-ink">{point.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-muted">{point.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-ink-subtle">© {new Date().getFullYear()} FastAuth</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          <BrandLink className="mb-10 lg:hidden" />
          {children}
        </div>
      </main>

      <div className="pointer-events-none fixed right-4 top-4 z-10 sm:right-6 sm:top-6">
        <div className="pointer-events-auto">
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
