import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireApplicationOwner } from "@/lib/authorization";
import { removeMember, setMemberSuspended } from "@/lib/resellers";
import { updateResellerSchema } from "@/lib/validation";

type Context = RouteContext<"/api/dashboard/applications/[appId]/resellers/[memberId]">;

/** PATCH — suspend or reinstate a reseller of this application. */
export async function PATCH(request: Request, ctx: Context): Promise<Response> {
  try {
    const { appId, memberId } = await ctx.params;
    await requireApplicationOwner(appId);
    const { suspended } = updateResellerSchema.parse(await readJsonBody<unknown>(request));
    await setMemberSuspended(appId, memberId, suspended);
    return apiSuccess({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}

/** DELETE — remove a reseller / withdraw an invitation. Their customers become yours. */
export async function DELETE(_request: Request, ctx: Context): Promise<Response> {
  try {
    const { appId, memberId } = await ctx.params;
    await requireApplicationOwner(appId);
    await removeMember(appId, memberId);
    return apiSuccess({ removed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
