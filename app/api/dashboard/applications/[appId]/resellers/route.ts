import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireApplicationOwner, requireDashboardUser } from "@/lib/authorization";
import { inviteReseller, listMembers } from "@/lib/resellers";
import { inviteResellerSchema } from "@/lib/validation";

type Context = RouteContext<"/api/dashboard/applications/[appId]/resellers">;

/**
 * GET  — the resellers and pending invitations of THIS application.
 * POST — invite someone by email to resell it.
 *
 * Owner-only: `requireApplicationOwner` proves the caller owns the application
 * before anything is read or sent, so a reseller (or anyone else) gets a 404.
 */
export async function GET(_request: Request, ctx: Context): Promise<Response> {
  try {
    const { appId } = await ctx.params;
    await requireApplicationOwner(appId);
    return apiSuccess({ resellers: await listMembers(appId) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, ctx: Context): Promise<Response> {
  try {
    const { appId } = await ctx.params;
    const application = await requireApplicationOwner(appId);
    const input = inviteResellerSchema.parse(await readJsonBody<unknown>(request));
    // Browser session or user API key: both resolve to the owner here.
    const owner = await requireDashboardUser();
    const result = await inviteReseller({
      applicationId: appId,
      ownerId: application.ownerId.toString(),
      email: input.email,
      invitedBy: owner.email,
      origin: new URL(request.url).origin,
    });
    return apiSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
