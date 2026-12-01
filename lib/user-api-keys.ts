import "server-only";

import { headers } from "next/headers";
import { Types } from "mongoose";

import { resolveApiKeyFromHeaders } from "@/lib/api-key";
import { ApiError, ErrorCode } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import type { DashboardSessionUser } from "@/lib/session";
import { apiKeyPrefix, generateApiKey, hashToken, secretFingerprint } from "@/lib/tokens";
import type { CreateUserApiKeyInput } from "@/lib/validation";
import { ApiKeyModel, toPublicApiKey, type PublicApiKey } from "@/models/ApiKey";
import { UserModel } from "@/models/User";

/**
 * USER API keys — a credential that lets an account holder's OWN server act as
 * that account over HTTP, without a browser session.
 *
 *   key (scope "user", userId = U)
 *     -> acts as dashboard account U
 *       -> owns the application, OR holds an active reseller membership of it
 *         -> (reseller) appUser.createdById === U
 *
 * A user key adds NO privilege of its own. It resolves to the same
 * `DashboardSessionUser` a cookie session would, and every route then runs the
 * existing owner / reseller checks in lib/access.ts and lib/authorization.ts. So
 * a key issued to a reseller can only ever touch what that reseller could touch
 * in the dashboard, and an owner's key can do what the owner can.
 *
 * What a user key can NOT do — by construction, not by a deny list:
 *   - mint, list or revoke API keys      (those routes read the session cookie only)
 *   - change the password, sign out, or edit login methods (/api/auth/* is cookie-only)
 *   - reach /api/keys/* or /api/admin/*  (different realms; user keys are refused there)
 *
 * Only a SHA-256 hash is stored. The plaintext is returned once, at creation.
 */

/** Live (unrevoked, unexpired) user keys one account may hold at a time. */
export const MAX_USER_API_KEYS = 10;

export type CreatedUserApiKey = {
  /** The plaintext key. Shown exactly once; never retrievable again. */
  key: string;
  apiKey: PublicApiKey;
};

function liveFilter(userId: Types.ObjectId) {
  return {
    scope: "user" as const,
    userId,
    revokedAt: null,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  };
}

export async function createUserApiKey(
  userId: string,
  input: CreateUserApiKeyInput,
): Promise<CreatedUserApiKey> {
  await connectToDatabase();
  const owner = new Types.ObjectId(userId);

  const live = await ApiKeyModel.countDocuments(liveFilter(owner));
  if (live >= MAX_USER_API_KEYS) {
    throw new ApiError(
      403,
      ErrorCode.API_KEY_LIMIT_REACHED,
      `You already have ${MAX_USER_API_KEYS} active API keys. Revoke one before creating another.`,
    );
  }

  const key = generateApiKey();
  const expiresAt =
    input.expiresInDays === null ? null : new Date(Date.now() + input.expiresInDays * 86_400_000);

  const doc = await ApiKeyModel.create({
    name: input.name,
    keyHash: hashToken(key),
    keyPrefix: apiKeyPrefix(key),
    keyFingerprint: secretFingerprint(key),
    scope: "user",
    userId: owner,
    applicationId: null,
    expiresAt,
    revokedAt: null,
    lastUsedAt: null,
    lastUsedIp: null,
  });

  return { key, apiKey: toPublicApiKey(doc) };
}

/** Every user key the account has created, newest first (revoked ones included). */
export async function listUserApiKeys(userId: string): Promise<PublicApiKey[]> {
  await connectToDatabase();
  const keys = await ApiKeyModel.find({ scope: "user", userId: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .lean();
  return keys.map((key) => toPublicApiKey(key));
}

/** Revoke one of the account's own keys. Idempotent; another account's key is a 404. */
export async function revokeUserApiKey(userId: string, keyId: string): Promise<PublicApiKey> {
  if (!Types.ObjectId.isValid(keyId)) throw ApiError.validation("Invalid key id.");
  await connectToDatabase();

  const _id = new Types.ObjectId(keyId);
  const key = await ApiKeyModel.findOne({
    _id,
    scope: "user",
    userId: new Types.ObjectId(userId),
  }).lean();
  if (!key) throw ApiError.notFound("API key not found.");

  if (key.revokedAt === null) {
    const now = new Date();
    await ApiKeyModel.updateOne({ _id, revokedAt: null }, { $set: { revokedAt: now } });
    key.revokedAt = now;
  }
  return toPublicApiKey(key);
}

/**
 * Resolve the `X-Api-Key` header of the current request to the account it acts
 * as, or null when there is no header or it is not a live USER key.
 *
 * Platform and app keys are not accepted here: they are operator credentials for
 * `/api/keys/*` and must never be mistaken for an account.
 */
export async function getApiKeyUser(): Promise<DashboardSessionUser | null> {
  const identity = await resolveApiKeyFromHeaders(await headers());
  if (!identity || identity.scope !== "user" || !identity.userId) return null;

  await connectToDatabase();
  const user = await UserModel.findById(identity.userId).lean();
  if (!user) return null;

  return {
    id: user._id.toString(),
    email: user.email,
    username: user.username,
    name: user.name?.trim() || user.username,
  };
}
