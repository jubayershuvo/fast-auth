import type { Metadata } from "next";

import { PageHeader } from "@/components/ui";
import { ResellerManager } from "@/components/dashboard/reseller-manager";
import { listAccessibleApplications, requireOwnerActorPage } from "@/lib/access";
import { listResellers } from "@/lib/resellers";

export const metadata: Metadata = { title: "Resellers" };

/** Admin-only: invite resellers and control what they can reach. */
export default async function ResellersPage() {
  const owner = await requireOwnerActorPage();
  const [{ resellers, invites }, applications] = await Promise.all([
    listResellers(owner.id),
    listAccessibleApplications(owner),
  ]);

  return (
    <div className="page page-md">
      <PageHeader
        title="Resellers"
        description="Invite people to sell for you. Each reseller creates and manages only their own customers; you see everything."
      />
      <div className="mt-6">
        <ResellerManager
          resellers={resellers}
          invites={invites}
          apps={applications.map((app) => ({ id: app._id.toString(), name: app.name }))}
        />
      </div>
    </div>
  );
}
