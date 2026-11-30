/**
 * Helpers for handing an account to the person who bought it.
 *
 * Pure and isomorphic (no server-only imports): used by client components that
 * build a link from `window.location.origin`.
 */

/** The page a buyer opens to sign in and see their access. */
export function buildPortalLoginUrl(origin: string, publicAppId: string): string {
  return `${origin.replace(/\/+$/, "")}/app/${encodeURIComponent(publicAppId)}/login`;
}

/**
 * A ready-to-send message for the buyer. The password is included only when
 * the caller still has it (right after creation or a reset) — it is stored as
 * a hash and cannot be recovered later.
 */
export function buildShareMessage(params: {
  appName: string;
  loginUrl: string;
  username: string;
  password?: string | null;
}): string {
  const lines = [
    `Your ${params.appName} account is ready.`,
    "",
    `Sign in: ${params.loginUrl}`,
    `Username: ${params.username}`,
  ];
  if (params.password) lines.push(`Password: ${params.password}`);
  lines.push("", "After signing in you can see your expiry date and manage your devices.");
  return lines.join("\n");
}
