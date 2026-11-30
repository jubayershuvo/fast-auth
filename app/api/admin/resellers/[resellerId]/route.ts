import { z } from "zod";

import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireAdminIdentity } from "@/lib/admin-session";
import { ApiError } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import { removeReseller, updateReseller } from "@/lib/resellers";
import { UserModel } from "@/models/User";

const bodySchema = z.object({ suspended: z.boolean() });

async function inviterOf(resellerId: string): Promise<string> {
  await connectToDatabase();
  const reseller = /^[a-f0-9]{24}$/i.test(resellerId)
    ? await UserModel.findOne({ _id: resellerId, role: "reseller" }).select("invitedBy").lean()
    : null;
  if (!reseller?.invitedBy) throw ApiError.notFound("Reseller not found.");
  return reseller.invitedBy.toString();
}

/** PATCH /api/admin/resellers/:resellerId — suspend or reinstate. */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/admin/resellers/[resellerId]">,
): Promise<Response> {
  try {
    await requireAdminIdentity();
    const { resellerId } = await ctx.params;
    const { suspended } = bodySchema.parse(await readJsonBody<unknown>(request));
    const reseller = await updateReseller(await inviterOf(resellerId), resellerId, { suspended });
    return apiSuccess({ reseller });
  } catch (error) {
    return handleApiError(error);
  }
}

/** DELETE /api/admin/resellers/:resellerId — remove; their end users go to the Admin. */
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/admin/resellers/[resellerId]">,
): Promise<Response> {
  try {
    await requireAdminIdentity();
    const { resellerId } = await ctx.params;
    await removeReseller(await inviterOf(resellerId), resellerId);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
