import "server-only";

import type { OAuthProviderId } from "@/lib/oauth-providers";

/**
 * Social sign-in credentials read from the ENVIRONMENT.
 *
 * This is the primary source: a provider is offered on the sign-in screen only
 * when its credentials are present here (or, as a fallback, saved by the
 * operator in the admin panel). Nothing is shown for a provider that cannot
 * work, so there is never a dead button.
 *
 *   GOOGLE_CLIENT_ID      GOOGLE_CLIENT_SECRET
 *   AZURE_CLIENT_ID       AZURE_CLIENT_SECRET     [AZURE_TENANT_ID]
 *   GITHUB_CLIENT_ID      GITHUB_CLIENT_SECRET
 *   FACEBOOK_CLIENT_ID    FACEBOOK_CLIENT_SECRET
 *   DISCORD_CLIENT_ID     DISCORD_CLIENT_SECRET
 *
 * Common aliases are accepted so an existing .env keeps working:
 *   MICROSOFT_CLIENT_ID / MICROSOFT_CLIENT_SECRET / MICROSOFT_TENANT_ID,
 *   AZURE_AD_CLIENT_ID / AZURE_AD_CLIENT_SECRET / AZURE_AD_TENANT_ID,
 *   FACEBOOK_APP_ID / FACEBOOK_APP_SECRET.
 */

const ID_NAMES: Record<OAuthProviderId, string[]> = {
  google: ["GOOGLE_CLIENT_ID"],
  azure: ["AZURE_CLIENT_ID", "MICROSOFT_CLIENT_ID", "AZURE_AD_CLIENT_ID"],
  github: ["GITHUB_CLIENT_ID"],
  facebook: ["FACEBOOK_CLIENT_ID", "FACEBOOK_APP_ID"],
  discord: ["DISCORD_CLIENT_ID"],
};

const SECRET_NAMES: Record<OAuthProviderId, string[]> = {
  google: ["GOOGLE_CLIENT_SECRET"],
  azure: ["AZURE_CLIENT_SECRET", "MICROSOFT_CLIENT_SECRET", "AZURE_AD_CLIENT_SECRET"],
  github: ["GITHUB_CLIENT_SECRET"],
  facebook: ["FACEBOOK_CLIENT_SECRET", "FACEBOOK_APP_SECRET"],
  discord: ["DISCORD_CLIENT_SECRET"],
};

const AZURE_TENANT_NAMES = ["AZURE_TENANT_ID", "MICROSOFT_TENANT_ID", "AZURE_AD_TENANT_ID"];

function firstDefined(names: string[]): string | null {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return null;
}

export type EnvProviderCredentials = {
  clientId: string;
  clientSecret: string;
  settings: Record<string, unknown>;
};

/** Credentials for one provider, or null unless BOTH id and secret are set. */
export function readEnvCredentials(
  provider: OAuthProviderId,
): EnvProviderCredentials | null {
  const clientId = firstDefined(ID_NAMES[provider]);
  const clientSecret = firstDefined(SECRET_NAMES[provider]);
  if (!clientId || !clientSecret) return null;

  const settings: Record<string, unknown> = {};
  if (provider === "azure") {
    settings.tenant = firstDefined(AZURE_TENANT_NAMES) ?? "common";
  }
  return { clientId, clientSecret, settings };
}

/** The variable names an operator should set, for the "not configured" hint. */
export function envVariableHint(provider: OAuthProviderId): string {
  return `${ID_NAMES[provider][0]} + ${SECRET_NAMES[provider][0]}`;
}

/**
 * Email addresses that become platform administrators on their first VERIFIED
 * social sign-in at /admin/login.
 *
 *   ADMIN_EMAILS=you@example.com,partner@example.com
 *
 * This is deployer-controlled configuration, so it does not weaken the rule
 * that an unknown Google account can never become an administrator: only an
 * address the person running the server wrote into the environment can.
 */
export function readAdminEmailAllowlist(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return raw
    .split(/[\s,;]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.includes("@"));
}
