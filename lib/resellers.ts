import "server-only";

import { Types } from "mongoose";

import { env } from "@/lib/env";
import { ApiError, ErrorCode } from "@/lib/errors";
import { sendMail } from "@/lib/mailer";
import { connectToDatabase } from "@/lib/mongodb";
import { generateToken, hashToken } from "@/lib/tokens";
import { ApplicationModel } from "@/models/Application";
import { AppMemberModel, type PublicAppMember } from "@/models/AppMember";
import { AppUserModel } from "@/models/AppUser";
import { DeviceModel } from "@/models/Device";
import { UserModel, toUserContact, type UserContact } from "@/models/User";

/**
 * Resellers — per-application memberships.
 *
 * The OWNER of an application invites someone by email to resell it. When the
 * invitee accepts, the application appears in their own Applications list with
 * reseller access: they create end users there and manage only the ones they
 * created. Nothing here changes what the person can do with applications THEY
 * own.
 *
 * Every function takes the application id and is scoped by it in the query
 * itself. Callers prove ownership first (`requireApplicationOwner`); the
 * invitee-side functions prove the signed-in account's VERIFIED email instead.
 */

export type SupportContact = UserContact & {
  /** Who the end user should contact: their reseller, or the app's owner. */
  kind: "reseller" | "admin";
  name: string;
};

export type PendingInvitation = {
  id: string;
  applicationName: string;
  ownerName: string;
  expiresAt: string;
};

function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

function inviteLink(origin: string, token: string): string {
  const base = origin.replace(/\/+$/, "") || env.appUrl.replace(/\/+$/, "");
  return `${base}/invite/${token}`;
}

// ---------------------------------------------------------------------------
// Owner side
// ---------------------------------------------------------------------------

export type InviteResult = {
  member: PublicAppMember;
  /** The emailed link, also returned so the owner can copy and send it directly. */
  link: string;
  emailSent: boolean;
};

/**
 * Invite `email` to resell `applicationId`. Re-inviting a pending or revoked
 * address REFRESHES the invitation (new link, new deadline) instead of failing.
 */
export async function inviteReseller(params: {
  applicationId: string;
  ownerId: string;
  email: string;
  /** Label for audit/display, e.g. the sender's email. */
  invitedBy: string;
  origin: string;
}): Promise<InviteResult> {
  await connectToDatabase();

  const applicationId = new Types.ObjectId(params.applicationId);
  const ownerId = new Types.ObjectId(params.ownerId);
  const email = normaliseEmail(params.email);

  const [application, owner] = await Promise.all([
    ApplicationModel.findOne({ _id: applicationId, ownerId }).select("name").lean(),
    UserModel.findById(ownerId).select("email name username").lean(),
  ]);
  if (!application || !owner) throw ApiError.notFound("Application not found.");
  if (owner.email === email) {
    throw ApiError.validation("You already own this application.");
  }

  const existing = await AppMemberModel.findOne({ applicationId, email });
  if (existing && (existing.status === "active" || existing.status === "suspended")) {
    throw ApiError.conflict(ErrorCode.DUPLICATE, "That person is already a reseller of this application.");
  }

  const token = generateToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + env.inviteTtlMs);

  let member;
  if (existing) {
    existing.status = "pending";
    existing.ownerId = ownerId;
    existing.userId = null;
    existing.tokenHash = hashToken(token);
    existing.expiresAt = expiresAt;
    existing.lastSentAt = now;
    existing.acceptedAt = null;
    existing.invitedBy = params.invitedBy;
    member = await existing.save();
  } else {
    member = await AppMemberModel.create({
      applicationId,
      ownerId,
      email,
      status: "pending",
      tokenHash: hashToken(token),
      invitedBy: params.invitedBy,
      expiresAt,
      lastSentAt: now,
    });
  }

  const link = inviteLink(params.origin, token);
  const ownerName = owner.name?.trim() || owner.username;
  const emailSent = await sendMail({
    to: email,
    subject: `${ownerName} invited you to resell ${application.name}`,
    text: [
      `${ownerName} invited you to be a reseller of "${application.name}" on ${env.appName}.`,
      "",
      "Once you accept, the application appears in your own Applications list and you can",
      "create and manage the customer accounts you sell. You never see anyone else's.",
      "",
      `Sign in (or create an account) with this email address: ${email}`,
      "then open this link to accept:",
      "",
      `    ${link}`,
      "",
      `The invitation expires in ${Math.round(env.inviteTtlMs / 86_400_000)} days.`,
      "If you were not expecting this, you can ignore this email.",
    ].join("\n"),
  });

  return {
    member: await toPublicMember(member, application._id as Types.ObjectId),
    link,
    emailSent,
  };
}

async function toPublicMember(
  member: {
    _id: Types.ObjectId;
    applicationId: Types.ObjectId;
    email: string;
    userId?: Types.ObjectId | null;
    status: "pending" | "active" | "suspended" | "revoked";
    expiresAt: Date;
    createdAt: Date;
    acceptedAt?: Date | null;
  },
  applicationId: Types.ObjectId,
): Promise<PublicAppMember> {
  const [user, usersCreated] = await Promise.all([
    member.userId ? UserModel.findById(member.userId).select("name username").lean() : null,
    member.userId
      ? AppUserModel.countDocuments({ applicationId, createdById: member.userId })
      : 0,
  ]);
  return {
    id: member._id.toString(),
    applicationId: member.applicationId.toString(),
    email: member.email,
    userId: member.userId ? member.userId.toString() : null,
    name: user ? user.name?.trim() || user.username : null,
    status: member.status,
    isExpired: member.status === "pending" && member.expiresAt.getTime() <= Date.now(),
    usersCreated,
    expiresAt: member.expiresAt.toISOString(),
    createdAt: member.createdAt.toISOString(),
    acceptedAt: member.acceptedAt ? member.acceptedAt.toISOString() : null,
  };
}

/** Resellers and pending invitations of one application (revoked rows hidden). */
export async function listMembers(applicationId: string): Promise<PublicAppMember[]> {
  await connectToDatabase();
  const appObjectId = new Types.ObjectId(applicationId);

  const members = await AppMemberModel.find({
    applicationId: appObjectId,
    status: { $ne: "revoked" },
  })
    .sort({ createdAt: -1 })
    .lean();

  const userIds = members.map((m) => m.userId).filter((id): id is Types.ObjectId => Boolean(id));
  const [users, counts] = await Promise.all([
    UserModel.find({ _id: { $in: userIds } }).select("name username").lean(),
    AppUserModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { applicationId: appObjectId, createdById: { $in: userIds } } },
      { $group: { _id: "$createdById", count: { $sum: 1 } } },
    ]),
  ]);
  const names = new Map(users.map((u) => [u._id.toString(), u.name?.trim() || u.username]));
  const created = new Map(counts.map((row) => [row._id.toString(), row.count]));

  return members.map((member) => ({
    id: member._id.toString(),
    applicationId: member.applicationId.toString(),
    email: member.email,
    userId: member.userId ? member.userId.toString() : null,
    name: member.userId ? (names.get(member.userId.toString()) ?? null) : null,
    status: member.status,
    isExpired: member.status === "pending" && member.expiresAt.getTime() <= Date.now(),
    usersCreated: member.userId ? (created.get(member.userId.toString()) ?? 0) : 0,
    expiresAt: member.expiresAt.toISOString(),
    createdAt: member.createdAt.toISOString(),
    acceptedAt: member.acceptedAt ? member.acceptedAt.toISOString() : null,
  }));
}

export type ResellerDetail = {
  member: PublicAppMember;
  /** The reseller's own account: who they are and how to reach them. */
  profile: {
    id: string;
    name: string;
    username: string;
    email: string;
    createdAt: string;
    lastLoginAt: string | null;
    contact: UserContact;
  };
  stats: {
    total: number;
    active: number;
    expired: number;
    banned: number;
    devices: number;
  };
};

/**
 * Everything the owner sees on a reseller's page: identity, contact card and
 * how their customers are doing. Keyed by the reseller's USER id (what an end
 * user's `createdById` holds) and scoped to the application, so it only ever
 * resolves for someone who really resells THIS application. Throws 404
 * otherwise — including for a reseller who has since been removed.
 */
export async function getResellerDetail(
  applicationId: string,
  resellerUserId: string,
): Promise<ResellerDetail> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(resellerUserId)) throw ApiError.notFound("Reseller not found.");
  const appObjectId = new Types.ObjectId(applicationId);
  const userId = new Types.ObjectId(resellerUserId);

  const member = await AppMemberModel.findOne({
    applicationId: appObjectId,
    userId,
    status: { $in: ["active", "suspended"] },
  }).lean();
  if (!member) throw ApiError.notFound("Reseller not found.");

  const [user, mine] = await Promise.all([
    UserModel.findById(userId).lean(),
    AppUserModel.find({ applicationId: appObjectId, createdById: userId })
      .select("_id isBanned expiresAt")
      .lean(),
  ]);
  if (!user) throw ApiError.notFound("Reseller not found.");

  const now = Date.now();
  const banned = mine.filter((u) => u.isBanned).length;
  const expired = mine.filter(
    (u) => !u.isBanned && u.expiresAt !== null && u.expiresAt.getTime() <= now,
  ).length;
  const devices = await DeviceModel.countDocuments({
    applicationId: appObjectId,
    userId: { $in: mine.map((u) => u._id) },
  });

  return {
    member: await toPublicMember(member, appObjectId),
    profile: {
      id: user._id.toString(),
      name: user.name?.trim() || user.username,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      contact: toUserContact(user),
    },
    stats: { total: mine.length, active: mine.length - banned - expired, expired, banned, devices },
  };
}

/** Pause or resume an ACTIVE reseller. Takes effect on their next request. */
export async function setMemberSuspended(
  applicationId: string,
  memberId: string,
  suspended: boolean,
): Promise<void> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(memberId)) throw ApiError.notFound("Reseller not found.");

  const result = await AppMemberModel.updateOne(
    {
      _id: new Types.ObjectId(memberId),
      applicationId: new Types.ObjectId(applicationId),
      status: suspended ? "active" : "suspended",
    },
    { $set: { status: suspended ? "suspended" : "active" } },
  );
  if (result.matchedCount === 0) throw ApiError.notFound("Reseller not found.");
}

/**
 * Remove a reseller or withdraw a pending invitation.
 *
 * The end users they created are KEPT and handed to the owner: deleting a
 * customer's paid licence because the person who sold it left would punish the
 * customer.
 */
export async function removeMember(applicationId: string, memberId: string): Promise<void> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(memberId)) throw ApiError.notFound("Reseller not found.");
  const appObjectId = new Types.ObjectId(applicationId);

  const member = await AppMemberModel.findOne({
    _id: new Types.ObjectId(memberId),
    applicationId: appObjectId,
    status: { $ne: "revoked" },
  });
  if (!member) throw ApiError.notFound("Reseller not found.");

  if (member.userId) {
    await AppUserModel.updateMany(
      { applicationId: appObjectId, createdById: member.userId },
      { $set: { createdByRole: "owner", createdById: member.ownerId } },
    );
  }
  member.status = "revoked";
  await member.save();
}

// ---------------------------------------------------------------------------
// Invitee side
// ---------------------------------------------------------------------------

/** Resolve a link token to what the landing page may show. Never throws. */
export async function describeInviteToken(token: string): Promise<{
  id: string;
  email: string;
  applicationName: string;
  ownerName: string;
  state: "pending" | "expired" | "accepted" | "revoked";
} | null> {
  if (!token || token.length > 200) return null;
  await connectToDatabase();

  const member = await AppMemberModel.findOne({ tokenHash: hashToken(token) }).lean();
  if (!member) return null;

  const [application, owner] = await Promise.all([
    ApplicationModel.findById(member.applicationId).select("name").lean(),
    UserModel.findById(member.ownerId).select("name username").lean(),
  ]);
  if (!application) return null;

  const expired = member.status === "pending" && member.expiresAt.getTime() <= Date.now();
  return {
    id: member._id.toString(),
    email: member.email,
    applicationName: application.name,
    ownerName: owner ? owner.name?.trim() || owner.username : "An application owner",
    state: expired
      ? "expired"
      : member.status === "pending"
        ? "pending"
        : member.status === "revoked"
          ? "revoked"
          : "accepted",
  };
}

/** Invitations waiting for this account — only when its email is VERIFIED. */
export async function listPendingInvitations(userId: string): Promise<PendingInvitation[]> {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select("email emailVerified").lean();
  if (!user?.emailVerified) return [];

  const members = await AppMemberModel.find({
    email: user.email,
    status: "pending",
    expiresAt: { $gt: new Date() },
    ownerId: { $ne: new Types.ObjectId(userId) },
  })
    .sort({ createdAt: -1 })
    .lean();
  if (members.length === 0) return [];

  const [applications, owners] = await Promise.all([
    ApplicationModel.find({ _id: { $in: members.map((m) => m.applicationId) } })
      .select("name")
      .lean(),
    UserModel.find({ _id: { $in: members.map((m) => m.ownerId) } })
      .select("name username")
      .lean(),
  ]);
  const appName = new Map(applications.map((a) => [a._id.toString(), a.name]));
  const ownerName = new Map(owners.map((o) => [o._id.toString(), o.name?.trim() || o.username]));

  return members
    .filter((m) => appName.has(m.applicationId.toString()))
    .map((m) => ({
      id: m._id.toString(),
      applicationName: appName.get(m.applicationId.toString()) as string,
      ownerName: ownerName.get(m.ownerId.toString()) ?? "An application owner",
      expiresAt: m.expiresAt.toISOString(),
    }));
}

/**
 * Accept (or decline) an invitation as the signed-in account.
 *
 * The decision rests entirely on the SESSION account: its email must be
 * VERIFIED and equal the invited address. The id comes from the account's own
 * pending list or from the emailed link, and is only used to find the row.
 */
export async function respondToInvitation(params: {
  userId: string;
  memberId: string;
  accept: boolean;
}): Promise<{ applicationId: string }> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(params.memberId)) throw ApiError.notFound("Invitation not found.");

  const user = await UserModel.findById(params.userId).select("email emailVerified").lean();
  if (!user) throw ApiError.unauthorized("You must be signed in.");

  const member = await AppMemberModel.findOne({
    _id: new Types.ObjectId(params.memberId),
    status: "pending",
    expiresAt: { $gt: new Date() },
  });
  // Same 404 for "missing", "not yours" and "expired": ids cannot be probed.
  if (!member || member.email !== user.email) throw ApiError.notFound("Invitation not found.");

  if (!params.accept) {
    member.status = "revoked";
    await member.save();
    return { applicationId: member.applicationId.toString() };
  }

  if (!user.emailVerified) {
    throw ApiError.forbidden("Verify your email address before accepting an invitation.");
  }
  if (member.ownerId.toString() === params.userId) {
    throw ApiError.validation("You already own this application.");
  }

  member.status = "active";
  member.userId = new Types.ObjectId(params.userId);
  member.acceptedAt = new Date();
  await member.save();
  return { applicationId: member.applicationId.toString() };
}

// ---------------------------------------------------------------------------
// What an end user sees: who to contact
// ---------------------------------------------------------------------------

/**
 * Resolve the support contact for an end user of `applicationId`:
 *
 *   created by an ACTIVE reseller of that application -> their contact card
 *   otherwise (owner-created, legacy, or the reseller has since gone)
 *                                                      -> the owner's card
 */
export async function resolveSupportContact(params: {
  applicationId: Types.ObjectId;
  applicationOwnerId: Types.ObjectId;
  createdByRole: "owner" | "reseller";
  createdById: Types.ObjectId | null;
}): Promise<SupportContact | null> {
  await connectToDatabase();

  if (params.createdByRole === "reseller" && params.createdById) {
    const stillResells = await AppMemberModel.exists({
      applicationId: params.applicationId,
      userId: params.createdById,
      status: "active",
    });
    if (stillResells) {
      const reseller = await UserModel.findById(params.createdById).lean();
      if (reseller) return toSupportContact("reseller", reseller);
    }
  }

  const owner = await UserModel.findById(params.applicationOwnerId).lean();
  return owner ? toSupportContact("admin", owner) : null;
}

function toSupportContact(
  kind: SupportContact["kind"],
  user: {
    name?: string | null;
    username: string;
    email: string;
    contact?: Record<string, unknown> | null;
    contactLinks?: Array<{ platform?: string | null; value?: string | null }> | null;
  },
): SupportContact {
  const contact = toUserContact(user);
  // Always give the buyer a way to reach the seller: fall back to the sign-in
  // email unless they published a contact email of their own.
  const hasEmail = contact.links.some((link) => link.platform === "email");
  return {
    kind,
    name: user.name?.trim() || user.username,
    note: contact.note,
    links: hasEmail ? contact.links : [{ platform: "email", value: user.email }, ...contact.links],
  };
}
