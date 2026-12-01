import "server-only";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Types } from "mongoose";

import { ApiError, ErrorCode } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import { toObjectId, type OwnedApplication } from "@/lib/authorization";
import { getSessionUser, type DashboardSessionUser } from "@/lib/session";
import { getApiKeyUser } from "@/lib/user-api-keys";
import { AppMemberModel } from "@/models/AppMember";
import { AppUserModel } from "@/models/AppUser";
import { ApplicationModel } from "@/models/Application";
import { DeviceModel } from "@/models/Device";

/**
 * Per-application access control.
 *
 * Every dashboard user can create applications and has FULL control of the ones
 * they own. The owner of an application may invite another user to RESELL it
 * (see lib/resellers.ts). Access is therefore decided per application, never
 * per account:
 *
 *   OWNER     application.ownerId === the signed-in account
 *             -> everything: settings, secret, all end users, sessions, logs,
 *                resellers.
 *   RESELLER  an ACTIVE membership of that application for the signed-in
 *             account
 *             -> may create end users there and manage ONLY the ones they
 *                created. Nothing else about the application.
 *
 * THE INVARIANT (extends the one in lib/authorization.ts):
 *
 *   signed-in account (session cookie -> database row)
 *     -> owns the application, OR holds an active membership of it
 *       -> appUser.applicationId === application._id
 *          [reseller: and appUser.createdById === that reseller]
 *
 * Every id arriving in a URL or body is only used to LOOK UP a row. Who the
 * caller is always comes from the session. A missing row and a forbidden row
 * are both a 404, so ids cannot be probed.
 */

export type Actor = DashboardSessionUser;
export type AppRole = "owner" | "reseller";

/**
 * JSON-route guard: who is calling?
 *
 * Either a signed-in browser session (cookie) or the owner's own server
 * presenting a USER API key (`X-Api-Key`). Both resolve to the same actor, so
 * every owner / reseller rule below applies identically to both — a key never
 * widens access. The cookie is tried first.
 */
export async function requireActor(): Promise<Actor> {
  const actor = (await getSessionUser()) ?? (await getApiKeyUser());
  if (!actor) {
    throw ApiError.unauthorized("You must be signed in, or send a valid user API key in X-Api-Key.");
  }
  return actor;
}

/**
 * Like `requireActor`, but ONLY a browser session qualifies. For actions that
 * must never be possible with a leaked machine credential — above all, creating
 * and revoking API keys themselves.
 */
export async function requireSessionActor(): Promise<Actor> {
  const actor = await getSessionUser();
  if (actor) return actor;
  if ((await headers()).has("x-api-key")) {
    throw new ApiError(
      403,
      ErrorCode.SESSION_REQUIRED,
      "This action needs a signed-in browser session. API keys cannot perform it.",
    );
  }
  throw ApiError.unauthorized("You must be signed in.");
}

export async function requireActorPage(): Promise<Actor> {
  const actor = await getSessionUser();
  if (!actor) redirect("/login");
  return actor;
}

/** The Mongo filter restricting end-user queries to what this role may see. */
export function appUserScope(actor: Actor, role: AppRole): Record<string, unknown> {
  return role === "owner" ? {} : { createdById: new Types.ObjectId(actor.id) };
}

export type ApplicationAccess = {
  actor: Actor;
  application: OwnedApplication;
  role: AppRole;
  isOwner: boolean;
  /** Merge into every AppUser filter. Empty for an owner. */
  scope: Record<string, unknown>;
};

async function loadAccess(
  actor: Actor,
  applicationId: string,
): Promise<ApplicationAccess | null> {
  await connectToDatabase();
  const objectId = toObjectId(applicationId, "application id");
  const application = await ApplicationModel.findById(objectId).lean();
  if (!application) return null;

  let role: AppRole | null = null;
  if (application.ownerId.toString() === actor.id) {
    role = "owner";
  } else if (
    await AppMemberModel.exists({
      applicationId: application._id,
      userId: new Types.ObjectId(actor.id),
      status: "active",
    })
  ) {
    role = "reseller";
  }
  if (!role) return null;

  return {
    actor,
    application,
    role,
    isOwner: role === "owner",
    scope: appUserScope(actor, role),
  };
}

/** JSON-route guard: the caller owns, or actively resells, this application. */
export async function requireApplicationAccess(
  applicationId: string,
): Promise<ApplicationAccess> {
  const actor = await requireActor();
  const access = await loadAccess(actor, applicationId);
  if (!access) throw ApiError.notFound("Application not found.");
  return access;
}

/** Page guard. Unknown / forbidden applications render the 404 page. */
export async function requireApplicationAccessPage(
  applicationId: string,
): Promise<ApplicationAccess> {
  const actor = await requireActorPage();
  const access = await loadAccess(actor, applicationId);
  if (!access) notFound();
  return access;
}

/**
 * JSON-route guard for everything under `/users/:userId`.
 *
 * Proves application access AND that this exact end user is within the
 * caller's scope. After it resolves, the application-scoped services can be
 * called unchanged — the decision has already been made.
 */
export async function requireAppUserAccess(
  applicationId: string,
  userId: string,
): Promise<ApplicationAccess & { appUserId: Types.ObjectId }> {
  const access = await requireApplicationAccess(applicationId);
  const appUserId = toObjectId(userId, "user id");

  const found = await AppUserModel.exists({
    _id: appUserId,
    applicationId: access.application._id,
    ...access.scope,
  });
  if (!found) throw ApiError.notFound("User not found.");

  return { ...access, appUserId };
}

/** Page guard for `/users/:userId/…` pages. Out-of-scope users render the 404 page. */
export async function requireAppUserAccessPage(
  applicationId: string,
  userId: string,
): Promise<ApplicationAccess> {
  const access = await requireApplicationAccessPage(applicationId);
  if (!Types.ObjectId.isValid(userId)) notFound();
  const found = await AppUserModel.exists({
    _id: new Types.ObjectId(userId),
    applicationId: access.application._id,
    ...access.scope,
  });
  if (!found) notFound();
  return access;
}

/**
 * JSON-route guard for `/devices/:deviceId`: the device must belong to an end
 * user within the caller's scope.
 */
export async function requireDeviceAccess(
  applicationId: string,
  deviceId: string,
): Promise<ApplicationAccess> {
  const access = await requireApplicationAccess(applicationId);
  const device = await DeviceModel.findOne({
    _id: toObjectId(deviceId, "device id"),
    applicationId: access.application._id,
  })
    .select("userId")
    .lean();
  if (!device) throw ApiError.notFound("Device not found.");

  if (Object.keys(access.scope).length > 0) {
    const visible = await AppUserModel.exists({
      _id: device.userId,
      applicationId: access.application._id,
      ...access.scope,
    });
    if (!visible) throw ApiError.notFound("Device not found.");
  }
  return access;
}

/** Applications the actor owns, and ones they resell (with their role). */
export async function listAccessibleApplications(actor: Actor): Promise<{
  owned: Array<OwnedApplication>;
  shared: Array<OwnedApplication>;
}> {
  await connectToDatabase();
  const userId = new Types.ObjectId(actor.id);

  const [owned, memberships] = await Promise.all([
    ApplicationModel.find({ ownerId: userId }).sort({ createdAt: -1 }).lean(),
    AppMemberModel.find({ userId, status: "active" }).select("applicationId").lean(),
  ]);

  const shared = memberships.length
    ? await ApplicationModel.find({
        _id: { $in: memberships.map((member) => member.applicationId) },
        // Defensive: an application the person owns is never also "shared".
        ownerId: { $ne: userId },
      })
        .sort({ createdAt: -1 })
        .lean()
    : [];

  return { owned, shared };
}
