import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/access";
import { respondToInvitation } from "@/lib/resellers";
import { respondInvitationSchema } from "@/lib/validation";

/**
 * POST /api/dashboard/invitations/:memberId  { "accept": true | false }
 *
 * Accepting requires the signed-in account's VERIFIED email to equal the invited
 * address (checked in the service). On success the application appears in the
 * account's own Applications list with reseller access.
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/dashboard/invitations/[memberId]">,
): Promise<Response> {
  try {
    const actor = await requireSessionActor();
    const { memberId } = await ctx.params;
    const { accept } = respondInvitationSchema.parse(await readJsonBody<unknown>(request));
    const result = await respondToInvitation({ userId: actor.id, memberId, accept });
    return apiSuccess({ accepted: accept, applicationId: result.applicationId });
  } catch (error) {
    return handleApiError(error);
  }
}
