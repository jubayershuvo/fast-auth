import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { updateProfile } from "@/lib/auth";
import { requireSessionUser } from "@/lib/session";
import { updateProfileSchema } from "@/lib/validation";

/**
 * PATCH /api/auth/profile
 *
 * Updates the signed-in account's own display name and contact card (phone,
 * Telegram, WhatsApp, website, a short note). The contact card is what the end
 * users this account sold to see on their account page.
 *
 * Email and username are not accepted: the email is what the social provider
 * vouches for. There is no userId in the body, so this endpoint cannot be
 * pointed at another account.
 */
export async function PATCH(request: Request): Promise<Response> {
  try {
    const session = await requireSessionUser();
    const input = updateProfileSchema.parse(await readJsonBody<unknown>(request));
    const user = await updateProfile(session.id, input);
    return apiSuccess({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
