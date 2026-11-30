import Link from "next/link";
import { ArrowRight, Store } from "lucide-react";

import type { OwnedApplication } from "@/lib/authorization";

/** Applications someone else owns that this account resells. */
export function SharedApplications({ applications }: { applications: OwnedApplication[] }) {
  if (applications.length === 0) return null;

  return (
    <section className="card overflow-hidden">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Store className="h-4 w-4 text-ink-subtle" />
        <div>
          <h2 className="text-sm font-semibold">Shared with you</h2>
          <p className="text-[12px] text-ink-subtle">
            You resell these. You see and manage only the customers you created.
          </p>
        </div>
      </header>
      <ul className="divide-y divide-line">
        {applications.map((app) => (
          <li key={app._id.toString()}>
            <Link
              href={`/dashboard/applications/${app._id.toString()}/users`}
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-surface-850"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-2 truncate text-sm font-medium">
                  {app.name}
                  <span className="badge border border-info-500/30 bg-info-900/50 text-info-400">Reseller</span>
                </span>
                <span className="block truncate text-[12px] text-ink-subtle">{app.description || app.appId}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-brand-400">
                Manage customers <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
