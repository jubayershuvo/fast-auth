import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * A reseller's membership of ONE application.
 *
 * Any dashboard user can create applications and has full control of them. The
 * owner of an application can invite another person, by email, to RESELL it:
 *
 *   pending   invited; nothing is granted yet.
 *   active    the invitee accepted. They now see the application in their own
 *             Applications list and may create end users in it and manage ONLY
 *             the end users they created. They get no other access to it.
 *   suspended the owner paused them; access is gone until reinstated.
 *   revoked   withdrawn / removed. Kept only so a re-invite can reuse the row.
 *
 * ACCEPTING: the invitee must be signed in as an account whose VERIFIED email
 * equals `email`. Being able to sign in as that address is the proof; the link
 * token (hash only, `tokenHash`) merely identifies which invitation to show.
 *
 * Membership is per application, never a property of the account: the same
 * person can own their own apps with full control AND resell someone else's.
 */
const appMemberSchema = new Schema(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
      index: true,
    },
    /** The application's owner at invite time (denormalised for listing). */
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254, index: true },
    /** Set when the invitation is accepted. */
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    status: {
      type: String,
      enum: ["pending", "active", "suspended", "revoked"],
      default: "pending",
      index: true,
    },
    tokenHash: { type: String, required: true, unique: true, select: false },
    invitedBy: { type: String, default: null, maxlength: 254 },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: "app_members" },
);

// One membership row per (application, address); a re-invite reuses it.
appMemberSchema.index({ applicationId: 1, email: 1 }, { unique: true });
// "Which applications can this person resell?" — the hot path of every request.
appMemberSchema.index({ userId: 1, status: 1 });

export type AppMember = InferSchemaType<typeof appMemberSchema>;

export type AppMemberStatus = "pending" | "active" | "suspended" | "revoked";

export type PublicAppMember = {
  id: string;
  applicationId: string;
  email: string;
  /** The reseller's own account id, once they accepted. */
  userId: string | null;
  name: string | null;
  status: AppMemberStatus;
  /** Derived: pending and past its deadline. */
  isExpired: boolean;
  usersCreated: number;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
};

export const AppMemberModel =
  models.AppMember ?? model<AppMember>("AppMember", appMemberSchema);
