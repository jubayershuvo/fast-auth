import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Fingerprint,
  Link2,
  ScrollText,
  Store,
  Timer,
} from "lucide-react";

import { BrandLink } from "@/components/ui/brand";
import { ThemeToggle } from "@/components/ui/theme";

const FEATURES = [
  {
    icon: Store,
    title: "Resellers, safely scoped",
    body: "Invite a reseller by email. They create and manage only the customers they sold — you still see everything.",
  },
  {
    icon: Link2,
    title: "A page for your buyers",
    body: "One sign-in link per app. Buyers see their expiry, manage devices and find who to contact.",
  },
  {
    icon: Boxes,
    title: "Isolated tenants",
    body: "Every application is a hard boundary. Users, devices, sessions and logs never cross between them.",
  },
  {
    icon: Timer,
    title: "Real expirations",
    body: "Absolute expiry dates, not day counters. Extend from today or from the previous expiry date.",
  },
  {
    icon: Fingerprint,
    title: "Device limits",
    body: "Cap how many devices a licence may activate, and reset them when a customer changes hardware.",
  },
  {
    icon: ScrollText,
    title: "Full audit trail",
    body: "Every login, ban and revoke recorded with time, IP and device for your support team.",
  },
];

/** Marketing landing page. Public, statically rendered. */
export function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="absolute inset-0 bg-grid" aria-hidden />
      <div className="absolute inset-0 bg-glow" aria-hidden />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <BrandLink />
        <nav className="flex items-center gap-2">
          <div className="hidden sm:block">
            <Link href="/docs" className="btn btn-sm btn-ghost">
              <BookOpen className="h-3.5 w-3.5" />
              API docs
            </Link>
          </div>
          <ThemeToggle />
          <Link href="/login" className="btn btn-sm btn-ghost">
            Sign in
          </Link>
          <Link href="/register" className="btn btn-sm btn-primary">
            Get started
          </Link>
        </nav>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6">
        <section className="flex flex-col items-center py-16 text-center sm:py-24">
          <span className="badge border border-brand-500/30 bg-brand-600/10 text-brand-300">
            Licences · Resellers · Devices
          </span>
          <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
            Sell access.
            <span className="text-brand-400"> Keep control.</span>
          </h1>
          <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-ink-muted">
            A hosted authentication and licensing server for your apps. Issue accounts, set expiry and device
            limits, and let resellers sell for you — without handing over the keys.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link href="/register" className="btn btn-md btn-primary h-11 px-6">
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/docs" className="btn btn-md btn-secondary h-11 px-6">
              Read the API docs
            </Link>
          </div>
        </section>

        <section className="grid gap-4 pb-20 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="card p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-600/12 text-brand-400">
                <feature.icon className="h-[18px] w-[18px]" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold tracking-tight">{feature.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{feature.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="relative z-10 border-t border-line">
        <p className="mx-auto w-full max-w-6xl px-6 py-5 text-[12px] text-ink-subtle">
          © {new Date().getFullYear()} FastAuth
        </p>
      </footer>
    </div>
  );
}
