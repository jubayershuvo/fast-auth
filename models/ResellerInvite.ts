import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * An Admin's invitation for someone to become their reseller.
 *
 * HOW CLAIMING WORKS: there is no password and no invitation secret to type.
 * The invitee opens the emailed link, continues with Google / Microsoft /
 * GitHub / …, and the invitation is claimed when the provider asserts a
 * VERIFIED email address equal to `email`. Being able to sign in as that
 * address is the proof — the same rule the rest of the app uses to link
 * accounts. An unverified address can never claim an invitation.
 *
 * Only a SHA-256 hash of the link token is stored (`tokenHash`), exactly like
 * every other credential here. The token is only used to render the friendly
 * landing page; the security decision never depends on it.
 */
const resellerInviteSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      index: true,
    },
    /** Applications the reseller may sell in. EMPTY = all of the owner's. */
    applicationIds: { type: [Schema.Types.ObjectId], default: [] },
    tokenHash: { type: String, required: true, unique: true, select: false },
    status: {
      type: String,
      enum: ["pending", "accepted", "revoked"],
      default: "pending",
      index: true,
    },
    /** Who sent it, for display: "operator" when sent from the admin panel. */
    invitedBy: { type: String, default: null, maxlength: 254 },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
    acceptedUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    lastSentAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: "reseller_invites" },
);

// One live invitation per address, platform-wide: an address becomes exactly
// one account, so two Admins cannot both be waiting to claim it.
resellerInviteSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);

export type ResellerInvite = InferSchemaType<typeof resellerInviteSchema>;

export type PublicResellerInvite = {
  id: string;
  email: string;
  applicationIds: string[];
  status: "pending" | "accepted" | "revoked";
  /** Derived: a pending invitation past its deadline. */
  isExpired: boolean;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
};

export function toPublicResellerInvite(
  invite: {
    _id: { toString(): string };
    email: string;
    applicationIds?: Array<{ toString(): string }>;
    status: "pending" | "accepted" | "revoked";
    expiresAt: Date;
    createdAt: Date;
    acceptedAt?: Date | null;
  },
  now: Date = new Date(),
): PublicResellerInvite {
  return {
    id: invite._id.toString(),
    email: invite.email,
    applicationIds: (invite.applicationIds ?? []).map((id) => id.toString()),
    status: invite.status,
    isExpired: invite.status === "pending" && invite.expiresAt.getTime() <= now.getTime(),
    expiresAt: invite.expiresAt.toISOString(),
    createdAt: invite.createdAt.toISOString(),
    acceptedAt: invite.acceptedAt ? invite.acceptedAt.toISOString() : null,
  };
}

export const ResellerInviteModel =
  models.ResellerInvite ??
  model<ResellerInvite>("ResellerInvite", resellerInviteSchema);
