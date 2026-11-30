import type { Metadata } from "next";
import { Store } from "lucide-react";

import { AdminTablePage } from "@/components/admin/admin-table-page";
import { AdminInviteReseller, AdminResellerSuspend } from "@/components/admin/admin-reseller-tools";
import { requireAdminPage } from "@/lib/authorization";
import { listAllResellers, listInvitableOwners } from "@/lib/admin-data";
import { paginationSchema } from "@/lib/validation";
import { formatDate, formatRelative } from "@/lib/cn";

export const metadata: Metadata = { title: "Resellers" };

/** Every reseller on the platform, with the Admin who invited them. */
export default async function AdminResellersPage({ searchParams }: PageProps<"/admin/resellers">) {
  await requireAdminPage();
  const query = await searchParams;
  const options = paginationSchema.parse({
    page: query.page,
    limit: query.limit,
    search: typeof query.search === "string" ? query.search : undefined,
  });

  const [{ resellers, total, pendingInvites }, owners] = await Promise.all([
    listAllResellers(options),
    listInvitableOwners(),
  ]);

  return (
    <AdminTablePage
      title="Resellers"
      description={`Invited by Admins to sell licences. ${pendingInvites} pending invitation${pendingInvites === 1 ? "" : "s"}.`}
      total={total}
      page={options.page}
      limit={options.limit}
      search={options.search}
      searchPlaceholder="Search name or email"
      columns={["Reseller", "Admin", "Customers", "Joined", "Last sign-in", ""]}
      emptyTitle="No resellers yet"
      emptyDescription="Resellers appear here once they accept an invitation."
      emptyIcon={Store}
      header={<AdminInviteReseller owners={owners} />}
      rows={resellers.map((reseller) => (
        <tr key={reseller.id} className="transition-colors hover:bg-surface-850/50">
          <td className="table-cell">
            <p className="flex items-center gap-2 font-medium">
              {reseller.name}
              {reseller.suspended ? (
                <span className="badge border border-danger-500/30 bg-danger-900/50 text-danger-400">Suspended</span>
              ) : null}
            </p>
            <p className="text-[11px] text-ink-subtle">{reseller.email}</p>
          </td>
          <td className="table-cell text-ink-muted">{reseller.ownerEmail ?? "—"}</td>
          <td className="table-cell tnum text-ink-muted">{reseller.usersCreated}</td>
          <td className="table-cell text-ink-muted">{formatDate(reseller.createdAt)}</td>
          <td className="table-cell text-ink-muted">
            {reseller.lastLoginAt ? formatRelative(reseller.lastLoginAt) : "Never"}
          </td>
          <td className="table-cell text-right">
            <AdminResellerSuspend id={reseller.id} suspended={reseller.suspended} />
          </td>
        </tr>
      ))}
    />
  );
}
