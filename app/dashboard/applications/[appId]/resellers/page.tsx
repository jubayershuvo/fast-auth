import type { Metadata } from "next";

import { ResellerManager } from "@/components/dashboard/reseller-manager";
import { requireApplicationOwnerPage } from "@/lib/authorization";
import { listMembers } from "@/lib/resellers";

export const metadata: Metadata = { title: "Resellers" };

/**
 * Owner-only: invite people to resell THIS application and manage them.
 * A reseller who opens this URL gets the 404 page.
 */
export default async function ApplicationResellersPage({
  params,
}: PageProps<"/dashboard/applications/[appId]/resellers">) {
  const { appId } = await params;
  const application = await requireApplicationOwnerPage(appId);
  const members = await listMembers(appId);

  return (
    <ResellerManager appId={appId} appName={application.name} members={members} />
  );
}
