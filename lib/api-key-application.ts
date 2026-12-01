import { ApiError } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import { toObjectId } from "@/lib/authorization";
import { createApplication } from "@/lib/application";
import { UserModel } from "@/models/User";
import type { KeyCreateApplicationInput } from "@/lib/validation";

/**
 * Platform-side application creation for the API-key realm.
 *
 * A deliberately thin wrapper: `createApplication` already does the plan gate,
 * the appId collision retry and the "return the secret exactly once" handling;
 * duplicating that would create a second place for a plan-limit bypass to hide.
 *
 * There is intentionally NO account-creation helper here. Dashboard accounts are
 * never registered through the API — only through the website's own sign-up or
 * social sign-in.
 */

export async function createApplicationForKey(input: KeyCreateApplicationInput) {
  await connectToDatabase();

  const owner = await UserModel.findById(
    toObjectId(input.ownerId, "owner id"),
  )
    .select("_id")
    .lean();

  if (!owner) {
    throw ApiError.validation(
      "No such customer. `ownerId` must be the ObjectId of an existing dashboard account.",
    );
  }

  return createApplication(owner._id.toString(), {
    name: input.name,
    description: input.description,
  });
}
