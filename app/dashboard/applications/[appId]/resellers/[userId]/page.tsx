import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, ArrowLeft, Ban, CheckCircle2, Clock, Fingerprint, Mail, Users } from "lucide-react";

import { AppUserManager } from "@/components/dashboard/app-user-manager";
import { ResellerActions } from "@/components/dashboard/reseller-actions";
import { ContactRow } from "@/components/portal/contact-row";
import { StatCard } from "@/components/ui";
import { ApiError } from "@/lib/errors";
import { requireApplicationOwnerPage } from "@/lib/authorization";
import { listAppUsers } from "@/lib/app-user";
import { getResellerDetail } from "@/lib/resellers";
import { formatDate, formatRelative } from "@/lib/cn";
import { paginationSchema } from "@/lib/validation";
import { Types } from "mongoose";

export const metadata: Metadata = { title: "Reseller" };

/**
 * Owner-only reseller page: who they are, how their customers are doing, every
 * customer they created (with the same actions as the main list) and the
 * suspend / remove controls. A reseller, or anyone who does not own the
 * application, gets the 404 page.
 */
export default async function ResellerDetailPage({
  params,
  searchParams,
}: PageProps<"/dashboard/applications/[appId]/resellers/[userId]">) {
  const { appId, userId } = await params;
  const query = await searchParams;
  const application = await requireApplicationOwnerPage(appId);

  let detail;
  try {
    detail = await getResellerDetail(appId, userId);
  } catch (error) {
    if (error instanceof ApiError) notFound();
    throw error;
  }

  const options = paginationSchema.parse({
    page: query.page,
    limit: query.limit,
    search: typeof query.search === "string" ? query.search : undefined,
  });
  // The scope is the reseller's own — the same filter the reseller is held to.
  const result = await listAppUsers(appId, {
    ...options,
    scope: { createdById: new Types.ObjectId(detail.profile.id) },
  });

  const { member, profile, stats } = detail;
  const suspended = member.status === "suspended";

  return (
    <div className="space-y-6">
      <Link
        href={`/dashboard/applications/${appId}/resellers`}
        className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All resellers
      </Link>

      {/* Identity + actions */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-lg font-semibold uppercase text-white shadow-sm shadow-brand-700/40">
              {profile.name.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">
                <span className="break-anywhere">{profile.name}</span>
                {suspended ? (
                  <span className="badge border border-danger-500/30 bg-danger-900/50 text-danger-400">Suspended</span>
                ) : (
                  <span className="badge border border-success-500/30 bg-success-900/50 text-success-400">Active</span>
                )}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-muted">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span className="break-anywhere">{profile.email}</span>
              </p>
              <p className="mt-1 text-[12px] text-ink-subtle">
                Reseller of {application.name} since {formatDate(member.acceptedAt ?? member.createdAt)} · last signed in{" "}
                {profile.lastLoginAt ? formatRelative(profile.lastLoginAt) : "never"}
              </p>
            </div>
          </div>
          <ResellerActions
            appId={appId}
            memberId={member.id}
            name={profile.name}
            suspended={suspended}
            usersCreated={stats.total}
          />
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <StatCard label="Customers" value={stats.total} icon={Users} tone="info" />
        <StatCard label="Active" value={stats.active} icon={CheckCircle2} tone="success" />
        <StatCard label="Expired" value={stats.expired} icon={Clock} tone="warn" />
        <StatCard label="Banned" value={stats.banned} icon={Ban} tone="danger" />
        <StatCard label="Devices" value={stats.devices} icon={Fingerprint} tone="neutral" />
      </div>

      {/* Contact card */}
      <section className="card overflow-hidden">
        <header className="flex items-center gap-2 border-b border-line px-5 py-3.5">
          <Activity className="h-4 w-4 text-ink-subtle" />
          <div>
            <h3 className="text-sm font-semibold">Contact card</h3>
            <p className="text-[12px] text-ink-subtle">What their customers see as “Your reseller”.</p>
          </div>
        </header>
        {profile.contact.links.length === 0 && !profile.contact.note ? (
          <p className="px-5 py-6 text-[13px] text-ink-muted">
            They haven’t added any contact details yet. Customers will see their email: {profile.email}.
          </p>
        ) : (
          <div className="p-3">
            {profile.contact.note ? <p className="px-2 pb-3 text-[13px] text-ink-muted">{profile.contact.note}</p> : null}
            <ul className="grid gap-2 sm:grid-cols-2">
              {profile.contact.links.map((link, index) => (
                <li key={`${link.platform}-${index}`}>
                  <ContactRow platform={link.platform} value={link.value} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Their customers — the same list and actions as the main Users tab */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Customers created by {profile.name}</h3>
        <AppUserManager
          appId={appId}
          publicAppId={application.appId}
          appName={application.name}
          isOwner
          users={result.users}
          total={result.total}
          search={options.search}
          listPath={`/dashboard/applications/${appId}/resellers/${profile.id}`}
          hideCreate
        />
      </section>
    </div>
  );
}
