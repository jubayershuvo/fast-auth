import { apiSuccess, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/access";
import { revokeUserApiKey } from "@/lib/user-api-keys";

/**
 * DELETE /api/dashboard/api-keys/:keyId
 *
 * Revokes one of the signed-in account's own keys. It stops working immediately.
 * Idempotent; another account's key id is indistinguishable from an unknown one (404).
 * Browser session only — see GET /api/dashboard/api-keys.
 */
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/dashboard/api-keys/[keyId]">,
): Promise<Response> {
  try {
    const actor = await requireSessionActor();
    const { keyId } = await ctx.params;
    return apiSuccess({ key: await revokeUserApiKey(actor.id, keyId) });
  } catch (error) {
    return handleApiError(error);
  }
}
