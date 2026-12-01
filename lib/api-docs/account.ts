import type { EndpointDoc } from "./types";

/**
 * Account API additions: a read-only account probe, user API keys, resellers and
 * the invitations an account received. Same group and conventions as `dashboard.ts`.
 *
 * Roles, in one place:
 *  - OWNER of an application: everything in it, including the secret, status,
 *    logs, sessions, resellers and deletion.
 *  - RESELLER (invited by an owner): reads the application, creates end users,
 *    and sees/manages ONLY the end users and devices they created.
 * A user API key carries the same role as its account — it never widens access.
 */
const KEY_HEADER = `-H "X-Api-Key: $FASTAUTH_USER_KEY"`;

export const ACCOUNT_ENDPOINTS: EndpointDoc[] = [
  // ── Account ────────────────────────────────────────────────────────────
  {
    id: "account-get",
    method: "GET",
    path: "/api/dashboard/account",
    group: "dashboard",
    title: "Get your account",
    summary: "Read-only: who the key acts as, its plan usage, and how many applications you own and resell. The best first call to check a key works.",
    auth: "cookie-or-user-key",
    requestExample: { lang: "bash", code: `curl {{BASE_URL}}/api/dashboard/account \\\n  ${KEY_HEADER}` },
    responseExample: {
      lang: "json",
      code: `{
  "success": true,
  "data": {
    "user": { "id": "6abc…", "email": "ada@example.com", "username": "ada", "name": "Ada Lovelace" },
    "plan": { "plan": { "id": "starter", "name": "Starter", "appLimit": 10 },
              "used": 3, "limit": 10, "remaining": 7, "overLimit": false, "canCreate": true },
    "applications": { "owned": 3, "shared": 1 }
  }
}`,
    },
    errors: [{ status: 401, code: "INVALID_API_KEY", when: "Missing, unknown, expired or revoked key (and no session cookie)." }],
  },
  {
    id: "apikeys-list",
    method: "GET",
    path: "/api/dashboard/api-keys",
    group: "dashboard",
    title: "List your API keys",
    summary: "Your user API keys with prefix, last four characters, expiry and last use. Plaintext is never returned.",
    auth: "cookie",
    notes: [
      "**Browser session only.** Called with an API key this returns `403 SESSION_REQUIRED`, so a leaked key can never list, create or revoke keys.",
      "Create keys in the dashboard under **Settings → API keys**, or with `POST` below from a signed-in session.",
    ],
    requestExample: { lang: "bash", code: `curl {{BASE_URL}}/api/dashboard/api-keys -b cookies.txt` },
    responseExample: {
      lang: "json",
      code: `{
  "success": true,
  "data": {
    "limit": 10,
    "keys": [{
      "id": "6aaa…", "name": "my-website", "scope": "user",
      "keyPrefix": "fak_AbCdEf", "keyFingerprint": "x9Qz",
      "expiresAt": null, "revokedAt": null, "lastUsedAt": "…", "createdAt": "…"
    }]
  }
}`,
    },
    errors: [{ status: 403, code: "SESSION_REQUIRED", when: "Called with an API key instead of a browser session." }],
  },
  {
    id: "apikeys-create",
    method: "POST",
    path: "/api/dashboard/api-keys",
    group: "dashboard",
    title: "Create an API key",
    summary: "Mint a user API key. The plaintext `key` is returned exactly once.",
    auth: "cookie",
    successStatus: 201,
    notes: [
      "**Browser session only** — see *List your API keys*.",
      "At most 10 active keys per account (`403 API_KEY_LIMIT_REACHED`). Revoked and expired keys do not count.",
      "Store the key in your server's secrets. Never ship it in browser or app code.",
    ],
    params: [
      { name: "name", in: "body", type: "string", required: true, description: "Label, 1–64 characters, e.g. the site that uses it.", example: "my-website" },
      { name: "expiresInDays", in: "body", type: "integer | null", required: false, description: "1–3650 days until it stops working. `null` or omitted = never expires." },
    ],
    requestExample: {
      lang: "bash",
      code: `curl -X POST {{BASE_URL}}/api/dashboard/api-keys \\\n  -H "Content-Type: application/json" -b cookies.txt \\\n  -d '{ "name": "my-website", "expiresInDays": 90 }'`,
    },
    responseExample: {
      lang: "json",
      code: `{
  "success": true,
  "data": {
    "key": "fak_…shown-once…",
    "apiKey": { "id": "6aaa…", "name": "my-website", "scope": "user", "keyPrefix": "fak_AbCdEf", "keyFingerprint": "x9Qz", "expiresAt": "…" }
  }
}`,
    },
    errors: [
      { status: 403, code: "API_KEY_LIMIT_REACHED", when: "Already 10 active keys." },
      { status: 403, code: "SESSION_REQUIRED", when: "Called with an API key instead of a browser session." },
      { status: 400, code: "VALIDATION_ERROR", when: "Missing name or invalid expiry." },
    ],
  },
  {
    id: "apikeys-revoke",
    method: "DELETE",
    path: "/api/dashboard/api-keys/{keyId}",
    group: "dashboard",
    title: "Revoke an API key",
    summary: "Kill one of your keys immediately. Idempotent.",
    auth: "cookie",
    notes: ["**Browser session only.** Another account's key id returns `404`, the same as an unknown id."],
    params: [{ name: "keyId", in: "path", type: "string", required: true, description: "The key's `id` from the list (not the key itself).", example: "6aaa…" }],
    requestExample: { lang: "bash", code: `curl -X DELETE {{BASE_URL}}/api/dashboard/api-keys/6aaa… -b cookies.txt` },
    responseExample: { lang: "json", code: `{ "success": true, "data": { "key": { "id": "6aaa…", "revokedAt": "…" } } }` },
    errors: [
      { status: 404, code: "NOT_FOUND", when: "Not your key, or it does not exist." },
      { status: 403, code: "SESSION_REQUIRED", when: "Called with an API key instead of a browser session." },
    ],
  },

  // ── Resellers (owner only) ─────────────────────────────────────────────
  {
    id: "resellers-list",
    method: "GET",
    path: "/api/dashboard/applications/{appId}/resellers",
    group: "dashboard",
    title: "List resellers",
    summary: "Resellers and pending invitations of an application you own.",
    auth: "cookie-or-user-key",
    notes: ["Owner only. A reseller, or anyone else, receives `404`."],
    params: [{ name: "appId", in: "path", type: "string", required: true, description: "Application ObjectId.", example: "6abc…" }],
    requestExample: { lang: "bash", code: `curl {{BASE_URL}}/api/dashboard/applications/6abc…/resellers \\\n  ${KEY_HEADER}` },
    responseExample: {
      lang: "json",
      code: `{ "success": true, "data": { "resellers": [{
  "id": "6mem…", "applicationId": "6abc…", "email": "sam@example.com", "userId": "6usr…",
  "name": "Sam", "status": "active", "isExpired": false, "usersCreated": 12,
  "expiresAt": "…", "createdAt": "…", "acceptedAt": "…" }] } }`,
    },
    errors: [{ status: 404, code: "NOT_FOUND", when: "Not your application, or it does not exist." }],
  },
  {
    id: "resellers-invite",
    method: "POST",
    path: "/api/dashboard/applications/{appId}/resellers",
    group: "dashboard",
    title: "Invite a reseller",
    summary: "Invite someone by email to resell your application.",
    auth: "cookie-or-user-key",
    successStatus: 201,
    notes: [
      "Owner only. The invitee signs in with the same, verified email and accepts.",
      "The response carries the invitation `link` and whether an email was actually sent (`emailSent` is false when SMTP is not configured).",
    ],
    params: [
      { name: "appId", in: "path", type: "string", required: true, description: "Application ObjectId.", example: "6abc…" },
      { name: "email", in: "body", type: "string", required: true, description: "The invitee's email address.", example: "sam@example.com" },
    ],
    requestExample: {
      lang: "bash",
      code: `curl -X POST {{BASE_URL}}/api/dashboard/applications/6abc…/resellers \\\n  -H "Content-Type: application/json" ${KEY_HEADER} \\\n  -d '{ "email": "sam@example.com" }'`,
    },
    responseExample: { lang: "json", code: `{ "success": true, "data": { "link": "{{BASE_URL}}/invite/…", "emailSent": true } }` },
    errors: [{ status: 400, code: "VALIDATION_ERROR", when: "Invalid email." }],
  },
  {
    id: "resellers-update",
    method: "PATCH",
    path: "/api/dashboard/applications/{appId}/resellers/{memberId}",
    group: "dashboard",
    title: "Suspend or reinstate a reseller",
    summary: "Temporarily block a reseller without removing them.",
    auth: "cookie-or-user-key",
    notes: ["Owner only."],
    params: [
      { name: "appId", in: "path", type: "string", required: true, description: "Application ObjectId.", example: "6abc…" },
      { name: "memberId", in: "path", type: "string", required: true, description: "The reseller's membership `id`.", example: "6mem…" },
      { name: "suspended", in: "body", type: "boolean", required: true, description: "`true` to suspend, `false` to reinstate." },
    ],
    requestExample: {
      lang: "bash",
      code: `curl -X PATCH {{BASE_URL}}/api/dashboard/applications/6abc…/resellers/6mem… \\\n  -H "Content-Type: application/json" ${KEY_HEADER} \\\n  -d '{ "suspended": true }'`,
    },
    responseExample: { lang: "json", code: `{ "success": true, "data": { "updated": true } }` },
    errors: [{ status: 404, code: "NOT_FOUND", when: "Unknown application or membership." }],
  },
  {
    id: "resellers-remove",
    method: "DELETE",
    path: "/api/dashboard/applications/{appId}/resellers/{memberId}",
    group: "dashboard",
    title: "Remove a reseller / withdraw an invitation",
    summary: "Ends the reseller's access. Their customers are kept and become yours.",
    auth: "cookie-or-user-key",
    notes: ["Owner only."],
    params: [
      { name: "appId", in: "path", type: "string", required: true, description: "Application ObjectId.", example: "6abc…" },
      { name: "memberId", in: "path", type: "string", required: true, description: "Membership `id`.", example: "6mem…" },
    ],
    requestExample: { lang: "bash", code: `curl -X DELETE {{BASE_URL}}/api/dashboard/applications/6abc…/resellers/6mem… \\\n  ${KEY_HEADER}` },
    responseExample: { lang: "json", code: `{ "success": true, "data": { "removed": true } }` },
    errors: [{ status: 404, code: "NOT_FOUND", when: "Unknown application or membership." }],
  },

  // ── Invitations you received ───────────────────────────────────────────
  {
    id: "invitations-list",
    method: "GET",
    path: "/api/dashboard/invitations",
    group: "dashboard",
    title: "List invitations to you",
    summary: "Reseller invitations waiting for your account (matched on your verified email).",
    auth: "cookie",
    notes: ["**Browser session only** — accepting reseller access is an account action, so an API key gets `403 SESSION_REQUIRED`."],
    requestExample: { lang: "bash", code: `curl {{BASE_URL}}/api/dashboard/invitations -b cookies.txt` },
    responseExample: {
      lang: "json",
      code: `{ "success": true, "data": { "invitations": [{
  "id": "6mem…", "applicationName": "MyGame", "ownerName": "Ada Lovelace", "expiresAt": "…" }] } }`,
    },
  },
  {
    id: "invitations-respond",
    method: "POST",
    path: "/api/dashboard/invitations/{memberId}",
    group: "dashboard",
    title: "Accept or decline an invitation",
    summary: "On accept, the application appears in your `shared` applications with reseller access.",
    auth: "cookie",
    notes: ["**Browser session only** — an API key gets `403 SESSION_REQUIRED`."],
    params: [
      { name: "memberId", in: "path", type: "string", required: true, description: "Invitation `id` from the list.", example: "6mem…" },
      { name: "accept", in: "body", type: "boolean", required: true, description: "`true` to accept, `false` to decline." },
    ],
    requestExample: {
      lang: "bash",
      code: `curl -X POST {{BASE_URL}}/api/dashboard/invitations/6mem… \\\n  -H "Content-Type: application/json" -b cookies.txt \\\n  -d '{ "accept": true }'`,
    },
    responseExample: { lang: "json", code: `{ "success": true, "data": { "accepted": true, "applicationId": "6abc…" } }` },
    errors: [{ status: 404, code: "NOT_FOUND", when: "Unknown, expired or already-answered invitation." }],
  },
];
