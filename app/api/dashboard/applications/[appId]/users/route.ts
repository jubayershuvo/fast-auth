import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { createAppUser, listAppUsers } from "@/lib/app-user";
import { requireApplicationAccess } from "@/lib/access";
import { paginationSchema, type PaginationInput } from "@/lib/validation";

/**
 * GET /api/dashboard/applications/:appId/users
 * POST /api/dashboard/applications/:appId/users
 *
 * `requireApplicationAccess` runs first in both handlers, so the applicationId
 * in the URL is only ever used to scope a query the caller is allowed to make.
 * An Admin sees and creates for every end user; a reseller is confined to the
 * users they created themselves (`scope`).
 */

type Context = RouteContext<"/api/dashboard/applications/[appId]/users">;

export async function GET(request: Request, ctx: Context): Promise<Response> {
  try {
    const { appId } = await ctx.params;
    const { scope } = await requireApplicationAccess(appId);

    const url = new URL(request.url);
    const options: PaginationInput & { status?: string } = paginationSchema.parse({
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
    });
    const status = url.searchParams.get("status") ?? undefined;
    if (status && !["active", "banned", "expired"].includes(status)) {
      return apiSuccess({ users: [], total: 0, page: 1, limit: options.limit, totalPages: 1 });
    }

    const result = await listAppUsers(appId, { ...options, status, scope });
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, ctx: Context): Promise<Response> {
  try {
    const { appId } = await ctx.params;
    const { actor, role } = await requireApplicationAccess(appId);

    const input = await readJsonBody<Parameters<typeof createAppUser>[1]>(request);
    // Validate with the same schema the service expects.
    const { createAppUserSchema } = await import("@/lib/validation");
    const parsed = createAppUserSchema.parse(input);

    // The creator is recorded from the SESSION, never from the body — that is
    // what a reseller's isolation (and the buyer's contact card) rests on.
    const user = await createAppUser(appId, parsed, { id: actor.id, role });
    return apiSuccess(user, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
