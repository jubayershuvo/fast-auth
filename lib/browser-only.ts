import "server-only";

import { ApiError, ErrorCode } from "@/lib/errors";

/**
 * Refuse a request that did not come from this site's own pages.
 *
 * Used on account REGISTRATION: dashboard accounts are created on the website
 * (or by social sign-in), never programmatically. Browsers always attach either
 * `Sec-Fetch-Site` or `Origin` to a same-site form submission; curl, scripts and
 * server-to-server clients do not, and an `X-Api-Key` / `Authorization` header is
 * never something the sign-up form sends.
 *
 * This is an abuse brake, not a security boundary — a determined client can forge
 * headers. The real protections (email verification code, rate limits, bot checks)
 * stay in place behind it.
 */
export function assertBrowserRequest(request: Request): void {
  const headers = request.headers;
  const refuse = () =>
    new ApiError(
      403,
      ErrorCode.BROWSER_ONLY,
      "Accounts can only be created on the website, not through the API.",
    );

  if (headers.has("x-api-key") || headers.has("authorization")) throw refuse();

  const site = headers.get("sec-fetch-site");
  if (site) {
    if (site === "same-origin" || site === "same-site") return;
    throw refuse();
  }

  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host === host) return;
    } catch {
      /* fall through */
    }
  }
  throw refuse();
}
