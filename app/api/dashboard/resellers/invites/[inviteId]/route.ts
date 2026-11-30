import { apiSuccess, handleApiError } from "@/lib/api-response";
import { requireOwnerActor } from "@/lib/access";
import { revokeInvite } from "@/lib/resellers";

/** DELETE /api/dashboard/resellers/invites/:inviteId — withdraw a pending invitation. */
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/dashboard/resellers/invites/[inviteId]">,
): Promise<Response> {
  try {
    const owner = await requireOwnerActor();
    const { inviteId } = await ctx.params;
    await revokeInvite(owner.id, inviteId);
    return apiSuccess({ revoked: true });
  } catch (error) {
    return handleApiError(error);
  }
}
