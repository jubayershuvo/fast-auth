import { z } from "zod";

import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireAdminIdentity } from "@/lib/admin-session";
import { inviteReseller } from "@/lib/resellers";
import { emailSchema, objectIdSchema } from "@/lib/validation";

const bodySchema = z.object({
  /** The Admin (workspace owner) the reseller will work for. */
  ownerId: objectIdSchema,
  email: emailSchema,
  applicationIds: z.array(objectIdSchema).max(100).default([]),
});

/**
 * POST /api/admin/resellers — an operator invites a reseller on behalf of an
 * Admin. The invitation is still scoped to that one Admin's workspace.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const admin = await requireAdminIdentity();
    const input = bodySchema.parse(await readJsonBody<unknown>(request));
    const result = await inviteReseller({
      ownerId: input.ownerId,
      email: input.email,
      applicationIds: input.applicationIds,
      invitedBy: `operator:${admin.email}`,
      origin: new URL(request.url).origin,
    });
    return apiSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
