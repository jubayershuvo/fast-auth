import { apiSuccess, handleApiError } from "@/lib/api-response";
import { listAccessibleApplications, requireActor } from "@/lib/access";
import { connectToDatabase } from "@/lib/mongodb";
import { getPlanUsage } from "@/lib/plans";
import { UserModel, toPublicUser } from "@/models/User";
import { ApiError } from "@/lib/errors";

/**
 * GET /api/dashboard/account
 *
 * Read-only "who am I": the account behind the key or session, its plan and
 * application usage, and how many applications it owns versus resells. A good first
 * request to confirm a key is wired up. The account itself is never edited through
 * the API — profile, password and sign-in methods are website-only.
 */
export async function GET(): Promise<Response> {
  try {
    const actor = await requireActor();
    await connectToDatabase();

    const [record, plan, access] = await Promise.all([
      UserModel.findById(actor.id).lean(),
      getPlanUsage(actor.id),
      listAccessibleApplications(actor),
    ]);
    if (!record) throw ApiError.notFound("Account not found.");

    return apiSuccess({
      user: toPublicUser(record),
      plan,
      applications: { owned: access.owned.length, shared: access.shared.length },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
