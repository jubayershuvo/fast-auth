import { handleApiError, apiSuccess, readJsonBody } from "@/lib/api-response";
import { registerAccount } from "@/lib/auth";
import { assertBrowserRequest } from "@/lib/browser-only";
import { registerSchema, type RegisterInput } from "@/lib/validation";

/**
 * POST /api/auth/register
 *
 * WEBSITE ONLY: requests that do not come from this site's own pages (scripts,
 * API clients, anything carrying X-Api-Key) get 403 BROWSER_ONLY. Registration is
 * deliberately not part of the public API.
 *
 * Creates a dashboard account and emails a 6-digit verification code. NO session
 * is issued: the account cannot be used until the code is entered, which is what
 * stops someone registering with an address they do not own.
 *
 * Returns 201 with the safe user shape plus `verificationRequired: true`, and
 * never the code itself — the only copy ever produced went to the inbox.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    assertBrowserRequest(request);
    const input: RegisterInput = registerSchema.parse(
      await readJsonBody<unknown>(request),
    );
    const result = await registerAccount(input, request);
    return apiSuccess(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
