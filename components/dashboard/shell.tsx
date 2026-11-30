"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";

import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "@/components/ui/theme";
import { BrandLink } from "@/components/ui/brand";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/applications", label: "Applications", icon: Boxes },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function NavLink({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition-colors",
        active
          ? "bg-gradient-to-r from-brand-600/25 to-brand-600/5 font-medium text-ink"
          : "text-ink-muted hover:bg-surface-850 hover:text-ink",
      )}
    >
      {active ? (
        <span aria-hidden className="absolute -left-4 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-500" />
      ) : null}
      <Icon className={cn("h-[18px] w-[18px]", active ? "text-brand-400" : "text-ink-subtle group-hover:text-ink-muted")} />
      {item.label}
    </Link>
  );
}

export function Sidebar({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const items = NAV;

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    // A hard navigation is required here, not router.push: signing out
    // invalidates the session cookie, and the client-side RSC router cache
    // would otherwise let a stale dashboard payload render.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate: must discard the client router cache
    window.location.assign("/login");
  }

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 pl-4 pr-3" aria-label="Main">
      {items.map((item) => (
        <NavLink key={item.href} item={item} onNavigate={close} />
      ))}
    </nav>
  );

  const identity = (
    <div className="mx-3 rounded-2xl border border-line bg-surface-900 p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-[12px] font-semibold uppercase text-white">
          {name.slice(0, 2)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-ink">{name}</p>
          <p className="truncate text-[11px] text-ink-subtle">{email}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        className="btn btn-sm btn-ghost mt-3 w-full justify-start hover:text-danger-400"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sign out
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-surface-950/90 px-4 py-3 backdrop-blur lg:hidden">
        <BrandLink href="/dashboard" onClick={close} />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation" className="btn btn-sm btn-ghost">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close navigation" onClick={close} className="absolute inset-0 bg-black/60" />
          <aside className="absolute left-0 top-0 flex h-full w-[280px] flex-col gap-6 border-r border-line bg-surface-950 py-5">
            <div className="flex items-center justify-between px-4">
              <BrandLink href="/dashboard" onClick={close} />
              <button type="button" onClick={close} aria-label="Close" className="btn btn-sm btn-ghost">
                <X className="h-4 w-4" />
              </button>
            </div>
            {nav}
            {identity}
          </aside>
        </div>
      ) : null}

      {/* Desktop sidebar */}
      <aside className="sticky top-3 m-3 mr-0 hidden h-[calc(100vh-1.5rem)] w-[256px] shrink-0 flex-col gap-7 rounded-3xl border border-line bg-surface-900/70 py-5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.6)] backdrop-blur-xl lg:flex">
        <div className="px-6">
          <BrandLink href="/dashboard" />
        </div>
        {nav}
        <div className="flex justify-center">
          <ThemeToggle />
        </div>
        {identity}
      </aside>
    </>
  );
}

export function DashboardShell({
  name,
  email,
  children,
}: {
  name: string;
  email: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col lg:flex-row">
      <div className="pointer-events-none fixed inset-0 bg-aurora" aria-hidden />
      <Sidebar name={name} email={email} />
      <main className="relative min-w-0 flex-1">{children}</main>
    </div>
  );
}
