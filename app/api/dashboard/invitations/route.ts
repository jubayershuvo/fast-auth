import { apiSuccess, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/access";
import { listPendingInvitations } from "@/lib/resellers";

/** GET /api/dashboard/invitations — reseller invitations waiting for the signed-in account. */
export async function GET(): Promise<Response> {
  try {
    const actor = await requireSessionActor();
    return apiSuccess({ invitations: await listPendingInvitations(actor.id) });
  } catch (error) {
    return handleApiError(error);
  }
}
