import { apiSuccess, handleApiError, readJsonBody } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/access";
import { createUserApiKey, listUserApiKeys, MAX_USER_API_KEYS } from "@/lib/user-api-keys";
import { createUserApiKeySchema, type CreateUserApiKeyInput } from "@/lib/validation";

/**
 * GET /api/dashboard/api-keys
 *
 * The signed-in account's own user API keys. Never includes a key's plaintext or
 * hash — only the prefix and last four characters, so a key can be recognised.
 *
 * BROWSER SESSION ONLY. An API key cannot list, create or revoke keys, so a leaked
 * key can never be used to mint a longer-lived replacement for itself.
 */
export async function GET(): Promise<Response> {
  try {
    const actor = await requireSessionActor();
    return apiSuccess({ keys: await listUserApiKeys(actor.id), limit: MAX_USER_API_KEYS });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/dashboard/api-keys  { "name": "my-website", "expiresInDays": 90 | null }
 *
 * Creates a user key and returns its plaintext ONCE (201). The response is never
 * cacheable, and the value cannot be shown again.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await requireSessionActor();
    const input: CreateUserApiKeyInput = createUserApiKeySchema.parse(
      await readJsonBody<unknown>(request),
    );
    return apiSuccess(await createUserApiKey(actor.id, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
