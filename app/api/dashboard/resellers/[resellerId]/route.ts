import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireOwnerActor } from "@/lib/access";
import { removeReseller, updateReseller } from "@/lib/resellers";
import { updateResellerSchema } from "@/lib/validation";

type Context = RouteContext<"/api/dashboard/resellers/[resellerId]">;

/** PATCH — suspend / reinstate a reseller, or change which applications they may sell in. */
export async function PATCH(request: Request, ctx: Context): Promise<Response> {
  try {
    const owner = await requireOwnerActor();
    const { resellerId } = await ctx.params;
    const input = updateResellerSchema.parse(await readJsonBody<unknown>(request));
    const reseller = await updateReseller(owner.id, resellerId, input);
    return apiSuccess({ reseller });
  } catch (error) {
    return handleApiError(error);
  }
}

/** DELETE — remove a reseller. Their end users are kept and become the Admin's. */
export async function DELETE(_request: Request, ctx: Context): Promise<Response> {
  try {
    const owner = await requireOwnerActor();
    const { resellerId } = await ctx.params;
    await removeReseller(owner.id, resellerId);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
