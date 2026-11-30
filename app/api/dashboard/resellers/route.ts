import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireOwnerActor } from "@/lib/access";
import { inviteReseller, listResellers } from "@/lib/resellers";
import { inviteResellerSchema } from "@/lib/validation";

/**
 * GET  /api/dashboard/resellers — the Admin's resellers and pending invitations.
 * POST /api/dashboard/resellers — invite someone by email.
 *
 * Admin-only. The owner id always comes from the session, so an Admin can never
 * list or invite on behalf of somebody else's workspace.
 */
export async function GET(): Promise<Response> {
  try {
    const owner = await requireOwnerActor();
    return apiSuccess(await listResellers(owner.id));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const owner = await requireOwnerActor();
    const input = inviteResellerSchema.parse(await readJsonBody<unknown>(request));
    const result = await inviteReseller({
      ownerId: owner.id,
      email: input.email,
      applicationIds: input.applicationIds,
      invitedBy: owner.email,
      origin: new URL(request.url).origin,
    });
    return apiSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
