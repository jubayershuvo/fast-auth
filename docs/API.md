# FastAuth API Reference

> Generated from `lib/api-docs/` by `npm run docs:generate`. Do not edit by hand —
> change the catalogue and regenerate. The live version is served at `/docs`, and the
> machine-readable OpenAPI 3.1 spec at `/docs/openapi.json`.

## Conventions

- **Base URL:** `https://your-domain.example` (replace with your deployment).
- **Format:** JSON request and response bodies, `Content-Type: application/json`.
- **Envelope:** every response uses one shape.

```jsonc
// success
{ "success": true, "data": { } }

// failure
{ "success": false, "error": "ACCOUNT_BANNED", "message": "This account has been banned." }
```

`error` is a stable machine-readable code — branch on it. `message` is for humans and may change.

## Choosing the right API

| You are building… | Use | Authenticates with |
| --- | --- | --- |
| Called from your game, desktop app or script. Authenticates an END USER with a bearer token. | **Public API** | End user: `X-App-Id` header, then `Authorization: Bearer <sessionToken>` |
| Operator-issued keys for provisioning ACROSS customers. A platform key manages every application; an app key manages one application's users and devices. To manage your OWN account from your website, use a user API key with the Account API instead. | **API keys** | `X-Api-Key: fak_...` |
| Manage your APPLICATIONS and their END USERS from your own website or server with a user API key (X-Api-Key) — or from a browser session, as the dashboard does. Covers the applications you own and the ones you resell: users, devices, sessions, logs and resellers. A key can do exactly what the account can there: owners control everything in their applications; resellers see and manage only the end users they created. Accounts are never registered, edited or secured through the API — sign-up, profile, password, sign-in methods, invitations and API-key management are website-only. | **Account API** | Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...` |
| Called by the self-service portal at /app/<appId>/login, where one of YOUR application's end users signs in to see their expiry date, change their password and manage their devices. Not for your backend — that is the v1 API. | **End-user portal API** | End-user portal cookie (`fa_app_session`) |
| Platform-operator only. Manage subscription plans and social sign-in providers. Not for customer use. | **Operator API** | Operator session cookie (`fa_admin_session`) |

## Contents

- [Public API](#public-api)
- [API keys](#api-keys)
- [Account API](#account-api)
- [End-user portal API](#end-user-portal-api)
- [Operator API](#operator-api)
- [Error codes](#error-codes)

## Public API

Called from your game, desktop app or script. Authenticates an END USER with a bearer token.

| Method | Path | Summary |
| --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Log in an end user |
| `GET` | `/api/v1/auth/validate` | Validate a session |
| `GET` | `/api/v1/auth/me` | Who am I |
| `POST` | `/api/v1/auth/logout` | Log out |
| `POST` | `/api/v1/auth/refresh` | Refresh a session |
| `POST` | `/api/v1/auth/password` | Change your own password |
| `GET` | `/api/v1/auth/sessions` | List your sessions |
| `POST` | `/api/v1/auth/sessions/revoke-others` | Revoke your other sessions |

### Log in an end user

`POST /api/v1/auth/login`

Exchange an end user's credentials and a device id for a session token.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-App-Id` | header | string | yes | Your application id, shown once when the application is created. |
| `username` | body | string | yes | The end user's username. Up to 254 characters, any characters except control codes. **Not** restricted to letters/digits/underscores — an end user may be a Steam ID, an email, a UUID or any opaque token your backend issues. Case-insensitive. |
| `password` | body | string | yes | The end user's password. Any characters, at least 1, at most 72 **bytes**. No character-class rules. |
| `deviceId` | body | string | yes | A stable per-installation identifier (8–128 chars). Send the SAME value for a given machine, e.g. a generated HWID. |
| `appSecret` | body | string | no | Your application secret. Optional, but recommended: it makes the app-level credential a second factor. |
| `deviceName` | body | string | no | Friendly label (1–80 chars) shown in the owner's device list. Applied **only when the device is registered for the first time** — later logins keep whatever name the owner set, so a client cannot rename a device or wipe a label just by logging in again. Send an empty string for no name. |

**Request**

```bash
curl -X POST https://your-domain.example/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp" \
  -d '{
    "username":  "player123",
    "password":  "Secret123",
    "deviceId":  "device-8f2a91c4",
    "deviceName": "Device Name"
  }'
```

**Response**

```json
{
  "success": true,
  "data": {
    "sessionToken": "bXk9…",
    "expiresAt": "2026-11-29T12:00:00.000Z",
    "user": {
      "username": "player123",
      "deviceId": "device-8f2a91c4",
      "devicesUsed": 1,
      "maxDevices": 2,
      "isNewDevice": true
    }
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The `X-App-Id` header is missing or malformed. |
| 404 | `INVALID_APPLICATION` | The `X-App-Id` header names an unknown application. |
| 401 | `INVALID_APP_SECRET` | `appSecret` does not match. |
| 401 | `INVALID_CREDENTIALS` | Username or password is wrong. |
| 403 | `ACCOUNT_BANNED` | The owner has banned this user. |
| 403 | `ACCOUNT_EXPIRED` | The licence expiry has passed. |
| 403 | `DEVICE_LIMIT_REACHED` | All device seats are in use. |
| 429 | `RATE_LIMITED` | Too many attempts for this appId + ip + username. |

**Notes**

- The `sessionToken` is returned exactly once. Store it server-side; it is never retrievable again.
- The first login on a device registers that device against the user's seat allowance. Later logins on the same `deviceId` do not consume another seat.
- A user may hold at most `MAX_SESSIONS_PER_USER` live sessions (20 by default). Beyond that, login returns `429 TOO_MANY_SESSIONS`; the user should sign out on another device first, or call `POST /api/v1/auth/sessions/revoke-others`.
- Returns `503 APP_SUSPENDED` while the owner has stopped the application, so no player can sign in at all.
- Failed attempts are still written to the application's audit log, so the owner can see them.
- The application id travels in the `X-App-Id` **header**, not the body. It used to be accepted in the body, but a single source for the app scope means the id can never disagree with the credentials beside it.

### Validate a session

`GET /api/v1/auth/validate`

Check whether a session token is still usable. Call this on every protected request.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | yes | Enforce that the token was issued for this application. |
| `deviceId` | query | string | no | Enforce that the token was issued to this exact device. |

**Request**

```bash
curl "https://your-domain.example/api/v1/auth/validate?deviceId=device-8f2a91c4" \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp"
```

**Response**

```json
{
  "success": true,
  "data": {
    "valid": true,
    "username": "player123",
    "deviceId": "device-8f2a91c4",
    "expiresAt": "2026-11-29T12:00:00.000Z"
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The `X-App-Id` header is missing or malformed. |
| 401 | `UNAUTHORIZED` | No `Authorization: Bearer` header. |
| 401 | `SESSION_EXPIRED` | The token has passed `expiresAt`. |
| 401 | `SESSION_REVOKED` | The owner revoked the session. |
| 403 | `DEVICE_MISMATCH` | `deviceId` does not match the token. |

**Notes**

- Failure is always a 401/403 status, never a 200 with a false body — so a single `if (!res.ok)` is enough.

### Who am I

`GET /api/v1/auth/me`

Return the identity bound to the presented session token.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | yes | The application the token belongs to. |

**Request**

```bash
curl https://your-domain.example/api/v1/auth/me \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp"
```

**Response**

```json
{
  "success": true,
  "data": {
    "valid": true,
    "username": "player123",
    "deviceId": "device-8f2a91c4",
    "expiresAt": "2026-11-29T12:00:00.000Z"
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The `X-App-Id` header is missing or malformed. |
| 401 | `UNAUTHORIZED` | Missing, expired or revoked token. |

### Log out

`POST /api/v1/auth/logout`

Revoke ONLY the presented session. Idempotent.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | no | Optional. Restricts the revoke to this application. |

**Request**

```bash
curl -X POST https://your-domain.example/api/v1/auth/logout \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp"
```

**Response**

```json
{ "success": true, "data": { "loggedOut": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No bearer token supplied. |

**Notes**

- This does not free a device seat. The owner frees seats with the dashboard's **Reset devices** action.
- Takes no body. The `X-App-Id` header is optional here — omitting it still revokes the token.

### Refresh a session

`POST /api/v1/auth/refresh`

Extend the caller's session before it expires. Takes no body.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | yes | Your application id. |

**Request**

```bash
curl -X POST https://your-domain.example/api/v1/auth/refresh \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp"
```

**Response**

```json
{
  "success": true,
  "data": { "expiresAt": "2026-12-29T12:00:00.000Z" }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The `X-App-Id` header is missing or malformed. |
| 401 | `UNAUTHORIZED` | No bearer token, or it is not one of ours. |
| 401 | `SESSION_EXPIRED` | The session has already expired and cannot be revived. |
| 401 | `SESSION_REVOKED` | Revoked by logout, a ban or device removal. |
| 503 | `APP_SUSPENDED` | The application owner has stopped this application. |

**Notes**

- The token is returned **unchanged** — there is nothing new to store. Call this shortly before `expiresAt` to keep an active player signed in.
- Sliding window, clamped to `createdAt + APP_SESSION_MAX_LIFETIME_DAYS` (90 days by default). A session cannot be renewed past that ceiling, so a stolen token cannot be kept alive forever by renewing in a loop.
- An **expired** session is rejected, not revived. Renewing a dead session would turn any leaked historical token into a permanent credential.
- Refuses with `503 APP_SUSPENDED` while the application is stopped, so Stop cannot be bypassed by renewing.
- The token is not rotated. Rotation would force every client to swap credentials atomically, and a client failing halfway would be locked out.

### Change your own password

`POST /api/v1/auth/password`

Self-service password change for an end user.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | yes | Your application id. |
| `currentPassword` | body | string | yes | The password currently in force. This is the step-up check. |
| `newPassword` | body | string | yes | The replacement. Must satisfy the account password policy and differ from the current one. |

**Request**

```bash
curl -X POST https://your-domain.example/api/v1/auth/password \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp" \
  -d '{
    "currentPassword": "Secret123",
    "newPassword":   "NewSecret456"
  }'
```

**Response**

```json
{
  "success": true,
  "data": { "revokedSessions": 2 }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The new password fails the password policy. |
| 400 | `PASSWORD_UNCHANGED` | The new password equals the current one. |
| 401 | `UNAUTHORIZED` | No bearer token supplied. |
| 401 | `CURRENT_PASSWORD_INCORRECT` | `currentPassword` does not match. |
| 503 | `APP_SUSPENDED` | The application owner has stopped this application. |

**Notes**

- Requires the **current** password even though the caller already holds a valid session. That step-up check is what stops a stolen session from taking the account over permanently.
- Every OTHER session for the user is revoked, so a stolen token dies the moment the real user changes their password. The session making the request stays valid — you are not logged out of the call you just made.
- End-user credentials are deliberately permissive: the format is your product's business, not ours. A hardware-generated HWID, a single character or an opaque token are all valid. The only rules are that neither value may be empty and both must fit bcrypt's 72-byte limit (bytes, not characters — 30 emoji would exceed it).

### List your sessions

`GET /api/v1/auth/sessions`

Where this account is currently signed in. Most recently used first.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | yes | Your application id. |

**Request**

```bash
curl https://your-domain.example/api/v1/auth/sessions \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp"
```

**Response**

```json
{
  "success": true,
  "data": {
    "currentSessionId": "6abc…",
    "sessions": [
      {
        "id": "6abc…",
        "deviceId": "device-8f2a91c4",
        "createdAt": "2026-10-01T09:00:00.000Z",
        "expiresAt": "2026-10-31T09:00:00.000Z",
        "lastUsedAt": "2026-10-20T18:00:00.000Z",
        "ip": "203.0.113.9",
        "isActive": true
      }
    ]
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No bearer token supplied. |
| 503 | `APP_SUSPENDED` | The application owner has stopped this application. |

**Notes**

- Always scoped to the **caller's own** sessions — there is no `userId` parameter, so this endpoint cannot be pointed at another account.
- Only live sessions are returned; expired and revoked ones are filtered out.
- Pair with **Revoke your other sessions** to respond to "someone else has my account".

### Revoke your other sessions

`POST /api/v1/auth/sessions/revoke-others`

Sign out every other device for this account, keeping the current one.

**Auth:** `Authorization: Bearer <sessionToken>`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `Authorization` | header | string | yes | `Bearer <sessionToken>` |
| `X-App-Id` | header | string | yes | Your application id. |

**Request**

```bash
curl -X POST https://your-domain.example/api/v1/auth/sessions/revoke-others \
  -H "Authorization: Bearer bXk9…" \
  -H "X-App-Id: fa_AbCdEfGhIjKlMnOp"
```

**Response**

```json
{ "success": true, "data": { "revoked": 2 } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No bearer token supplied. |
| 401 | `SESSION_EXPIRED` | Your own session has already expired. |
| 503 | `APP_SUSPENDED` | The application owner has stopped this application. |

**Notes**

- The caller's own session deliberately **survives**. Revoking it would log you out of the very request you sent, which reads as a random failure.
- Revocations are flagged rather than deleted, so those clients receive `SESSION_REVOKED` — a signal they can act on — instead of a generic invalid-token error.

## API keys

Operator-issued keys for provisioning ACROSS customers. A platform key manages every application; an app key manages one application's users and devices. To manage your OWN account from your website, use a user API key with the Account API instead.

| Method | Path | Summary |
| --- | --- | --- |
| `GET` | `/api/keys/me` | Describe the presented key |
| `GET` | `/api/keys/applications` | List every application |
| `POST` | `/api/keys/applications` | Create an application |
| `GET` | `/api/keys/applications/{appId}` | Read an application |
| `PATCH` | `/api/keys/applications/{appId}` | Edit an application |
| `DELETE` | `/api/keys/applications/{appId}` | Delete an application |
| `PATCH` | `/api/keys/applications/{appId}/status` | Start or stop an application |
| `GET` | `/api/keys/applications/{appId}/stats` | Application statistics |
| `GET` | `/api/keys/applications/{appId}/logs` | Audit log |
| `GET` | `/api/keys/applications/{appId}/sessions` | List live sessions |
| `GET` | `/api/keys/applications/{appId}/users` | List application users |
| `POST` | `/api/keys/applications/{appId}/users` | Create an application user |
| `GET` | `/api/keys/applications/{appId}/users/{userId}` | Read an application user |
| `PATCH` | `/api/keys/applications/{appId}/users/{userId}` | Edit an application user |
| `DELETE` | `/api/keys/applications/{appId}/users/{userId}` | Delete an application user |
| `POST` | `/api/keys/applications/{appId}/users/{userId}/ban` | Ban a user |
| `POST` | `/api/keys/applications/{appId}/users/{userId}/extend` | Extend a licence |
| `POST` | `/api/keys/applications/{appId}/users/{userId}/reset-password` | Reset a user's password |
| `POST` | `/api/keys/applications/{appId}/users/{userId}/revoke-sessions` | Revoke all of a user's sessions |
| `POST` | `/api/keys/applications/{appId}/users/{userId}/reset-devices` | Reset a user's devices |
| `GET` | `/api/keys/applications/{appId}/devices` | List devices |
| `PATCH` | `/api/keys/applications/{appId}/devices/{deviceId}` | Edit a device |
| `DELETE` | `/api/keys/applications/{appId}/devices/{deviceId}` | Remove a device |
| `POST` | `/api/keys/applications/{appId}/rotate-secret` | Rotate the application secret |
| `POST` | `/api/keys/applications/{appId}/users/{userId}/unban` | Lift a ban |

### Describe the presented key

`GET /api/keys/me`

Confirm a key works, and see whether it is platform-scoped or pinned to one application.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Your API key. |

**Request**

```bash
curl https://your-domain.example/api/keys/me -H "X-Api-Key: $FASTAUTH_API_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "key": {
      "id": "6abc…", "name": "ci-deploy", "scope": "app",
      "applicationId": "6def…", "header": "X-Api-Key"
    }
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |

**Notes**

- The cheapest possible health check for an integration: a 200 means the key is valid, live and unexpired.
- Returns no secret material — just the id, the label and the scope, which is enough to debug a wiring problem.

### List every application

`GET /api/keys/applications`

Platform key only. Returns all applications across all customers, newest first.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | A platform-scoped key. |
| `page` | query | number | no | 1-based page number. Default 1. |
| `limit` | query | number | no | 1–100. Default 25. |
| `search` | query | string | no | Matches name, appId or description. Regex metacharacters are escaped. |
| `status` | query | string | no | `active` or `suspended`. |

**Request**

```bash
curl "https://your-domain.example/api/keys/applications?search=game&limit=50" \
  -H "X-Api-Key: $FASTAUTH_API_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "applications": [{
      "id": "6abc…", "ownerId": "6def…", "name": "MyGame",
      "description": "", "appId": "fa_AbCdEfGhIjKlMnOp",
      "appSecretFingerprint": "x9", "status": "active",
      "createdAt": "…", "updatedAt": "…"
    }],
    "total": 1, "page": 1, "limit": 50, "totalPages": 1
  }
}
```

**Notes**

- **Platform keys only.** An app-scoped key receives `403 API_KEY_SCOPE_DENIED` — enumerating other tenants' applications is exactly what such a key must not be able to do.
- Use this to discover the `{appId}` the other endpoints in this section expect. It is the Mongo ObjectId, NOT the public `fa_...` id.
- The application secret is never returned — only a fingerprint of it.

### Create an application

`POST /api/keys/applications`

Platform key only. Creates an application owned by a given customer.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | A platform-scoped key. |
| `ownerId` | body | string | yes | ObjectId of the dashboard account that will own this application. |
| `name` | body | string | yes | Application name, 1–64 characters. |
| `description` | body | string | no | Up to 280 characters. |

**Request**

```bash
curl -X POST https://your-domain.example/api/keys/applications \
  -H "Content-Type: application/json" \
  -H "X-Api-Key: $FASTAUTH_API_KEY" \
  -d '{"ownerId":"6def…","name":"MyGame","description":"Live client"}'
```

**Response**

```json
{
  "success": true,
  "data": { "application": {
    "id": "6abc…", "ownerId": "6def…", "name": "MyGame",
    "appId": "fa_AbCdEfGhIjKlMnOp",
    "appSecret": "fas_…",  "appSecretFingerprint": "x9",
    "status": "active", "createdAt": "…", "updatedAt": "…"
  } }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Missing fields, or `ownerId` names no customer. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 403 | `API_KEY_SCOPE_DENIED` | The key is scoped to a single application. |
| 403 | `APP_LIMIT_REACHED` | That customer is at their plan's application cap. |

**Notes**

- **Platform keys only.**
- `ownerId` is REQUIRED: an application always belongs to a customer, so this route can never create one that belongs to nobody. Pass the customer's dashboard user id.
- The app secret is returned **exactly once**. It is hashed immediately and is unrecoverable — store it now.
- That customer's plan cap is still enforced. A platform key bypasses the cookie, never a business rule: exceeding the limit returns `403 APP_LIMIT_REACHED`.

### Read an application

`GET /api/keys/applications/{appId}`

Both key scopes. Returns one application the key is allowed to see.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key, platform or app-scoped. |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl https://your-domain.example/api/keys/applications/6abc… -H "X-Api-Key: $FASTAUTH_API_KEY"
```

**Response**

```json
{
  "success": true,
  "data": { "application": {
    "id": "6abc…", "ownerId": "6def…", "name": "MyGame", "description": "",
    "appId": "fa_AbCdEfGhIjKlMnOp", "appSecretFingerprint": "x9",
    "status": "active", "createdAt": "…", "updatedAt": "…"
  } }
}
```

**Notes**

- `{appId}` is the Mongo ObjectId from `GET /api/keys/applications`, not the public `fa_...` id.
- An app-scoped key presenting any other application's id gets `404` — the same response as an id that does not exist, so the API cannot be used to probe for valid ids.

### Edit an application

`PATCH /api/keys/applications/{appId}`

Both key scopes. Rename it or change its description.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key. |
| `appId` | path | string | yes | Application ObjectId. |
| `name` | body | string | no | New name, 1–64 characters. |
| `description` | body | string | no | New description, up to 280 characters. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/keys/applications/6abc… \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_API_KEY" \
  -d '{"name":"MyGame v2"}'
```

**Response**

```json
{ "success": true, "data": { "application": { "id": "6abc…", "name": "MyGame v2", "…": "…" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Empty body, or no field supplied. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or does not exist. |

**Notes**

- Only `name` and `description` are writable. The owner, the app id and the secret are NOT accepted here — a mass-assignment guard, not an omission.

### Delete an application

`DELETE /api/keys/applications/{appId}`

Both key scopes. Cascades to its users, devices, sessions and logs.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key. |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/keys/applications/6abc… -H "X-Api-Key: $FASTAUTH_API_KEY"
```

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or does not exist. |

**Notes**

- DESTRUCTIVE and irreversible. Every app user, device, session and audit log belonging to the application is deleted with it.
- Runs in a transaction when the deployment supports one, and orders the deletes children-first, so a mid-way failure leaves the application row intact and the call safely retryable.

### Start or stop an application

`PATCH /api/keys/applications/{appId}/status`

Both key scopes. Suspends or resumes all authentication for the app.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key. |
| `appId` | path | string | yes | Application ObjectId. |
| `status` | body | string | yes | `active` or `suspended`. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/keys/applications/6abc…/status \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_API_KEY" \
  -d '{"status":"suspended"}'
```

**Response**

```json
{ "success": true, "data": { "application": { "id": "6abc…", "status": "suspended", "…": "…" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `status` is not `active` or `suspended`. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or does not exist. |

**Notes**

- While stopped, every `/api/v1` call is refused with `503 APP_SUSPENDED` — new logins **and** already-issued sessions.
- Reversible and non-destructive: nothing is deleted, so starting the app again restores service without every end user having to log in once more.
- Separate from the application PATCH because it cuts live traffic right now — it earns its own endpoint and its own audit entry instead of riding along with a rename.

### Application statistics

`GET /api/keys/applications/{appId}/stats`

Both key scopes. Users by state, devices, live sessions, 7-day success/failure split.

**Auth:** `X-Api-Key: fak_...`

**Success status:** `200`

**Notes**

- Suitable for polling from a monitoring job.
- `active + banned + expired === total` by construction: banned users are excluded from the expired count, so the four numbers always reconcile.

### Audit log

`GET /api/keys/applications/{appId}/logs`

Both key scopes. Every authentication and management event, newest first.

**Auth:** `X-Api-Key: fak_...`

**Success status:** `200`

**Notes**

- Records identifiers and outcomes only — never passwords, tokens or secret material.
- Filter with `action` (e.g. `LOGIN_FAILED`) and `search` (matches action, username, deviceId, ip, userAgent).

### List live sessions

`GET /api/keys/applications/{appId}/sessions`

Both key scopes. Read-only — sessions are revoked per user or per device.

**Auth:** `X-Api-Key: fak_...`

**Success status:** `200`

**Notes**

- Deliberately read-only: there is no "delete session by id" route, so a leaked key cannot quietly drop one user's session and nothing else. Revocation goes through `.../users/{userId}/revoke-sessions` or device removal, both audited.

### List application users

`GET /api/keys/applications/{appId}/users`

Both key scopes. The end users of one application, newest first.

**Auth:** `X-Api-Key: fak_...`

**Success status:** `200`

**Notes**

- `search` is anchored and escaped, so `jo` finds `john` and a term like `.*` is matched literally instead of sweeping the collection.
- Filter with `status`: `active`, `banned` or `expired`.

### Create an application user

`POST /api/keys/applications/{appId}/users`

Both key scopes. Issues credentials for one licence.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key. |
| `appId` | path | string | yes | Application ObjectId. |
| `username` | body | string | yes | Login handle, 3–32 chars. Unique within this application only. |
| `name` | body | string | yes | Display name, 1–80 characters. |
| `password` | body | string | yes | 8+ chars with upper case, lower case and a number. |
| `maxDevices` | body | number | no | Concurrent device seats, 1–100, or 0 for unlimited. Default 1. |
| `expiresAt` | body | string | no | ISO-8601 instant, `"lifetime"`, or `null`. |
| `notes` | body | string | no | Private note, up to 500 characters. |

**Request**

```bash
curl -X POST https://your-domain.example/api/keys/applications/6abc…/users \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_API_KEY" \
  -d '{"username":"player123","name":"Player One","password":"Secret123","maxDevices":2}'
```

**Response**

```json
{
  "success": true,
  "data": { "user": {
    "id": "6ghi…", "username": "player123", "isBanned": false,
    "expiresAt": null, "maxDevices": 2, "…": "…"
  } }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Weak password, or a malformed field. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or does not exist. |
| 409 | `USERNAME_TAKEN` | That username already exists in this application. |

**Notes**

- The same body the dashboard sends. The password you supply is hashed with bcrypt before storage and is never returned again.
- `expiresAt` is an absolute ISO-8601 instant, or `"lifetime"` / `null` for a licence that never expires. A day counter is deliberately not accepted: the server, not the client, decides what "now" means.

### Read an application user

`GET /api/keys/applications/{appId}/users/{userId}`

Both key scopes.

**Auth:** `X-Api-Key: fak_...`

**Success status:** `200`

### Edit an application user

`PATCH /api/keys/applications/{appId}/users/{userId}`

Both key scopes. Name, notes, device allowance, expiry or password.

**Auth:** `X-Api-Key: fak_...`

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | No field supplied, or a value breaks the policy. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- Supplying `password` revokes that user's live sessions in the same call, so a stolen session does not outlive the change.
- An explicit allow-list decides what is written, so `isBanned` and `passwordHash` cannot be set through this route — use the dedicated actions below.

### Delete an application user

`DELETE /api/keys/applications/{appId}/users/{userId}`

Both key scopes. Cascades to that user's devices and sessions.

**Auth:** `X-Api-Key: fak_...`

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- AuthLogs are deliberately RETAINED after the user row is gone — an audit trail must survive deletion of its subject, which is why `username` is denormalised onto each log.

### Ban a user

`POST /api/keys/applications/{appId}/users/{userId}/ban`

Both key scopes. Refuses login and kills live sessions by default.

**Auth:** `X-Api-Key: fak_...`

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- `revokeSessions` defaults to **true**: a ban that leaves live sessions running is trivially bypassed by a client that simply never re-authenticates.
- Banned users are refused with `403 ACCOUNT_BANNED` before any device seat is consumed.

### Extend a licence

`POST /api/keys/applications/{appId}/users/{userId}/extend`

Both key scopes. Adds days to the expiry.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key. |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | Application-user ObjectId. |
| `days` | body | number | "lifetime" | yes | 1–3650 days to add, or `"lifetime"` to remove the expiry (then `from` is ignored). |
| `from` | body | string | no | `now` (default) or `previous`. |

**Request**

```bash
curl -X POST https://your-domain.example/api/keys/applications/6abc…/users/6def…/extend \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_API_KEY" \
  -d '{"days":30,"from":"previous"}'
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `days` outside 1–3650. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- `from: "now"` starts a fresh period. `from: "previous"` continues from the current expiry — which is how an **already-expired** licence is restored for its full remaining term rather than only for the days that have not yet elapsed.

### Reset a user's password

`POST /api/keys/applications/{appId}/users/{userId}/reset-password`

Both key scopes. Generates a new password server-side and returns it once.

**Auth:** `X-Api-Key: fak_...`

**Response**

```json
{
  "success": true,
  "data": {
    "password": "Kx7#mQ2pLv",  "sessionsRevoked": 2,
    "user": { "id": "6def…", "username": "player123" }
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- The plaintext is generated ON THE SERVER and returned **exactly once**. It is hashed immediately and is unrecoverable — treat the response as a one-time secret and never log it.
- All of that user's live sessions are revoked in the same call: a reset that leaves a stolen session running has not really reset anything.

### Revoke all of a user's sessions

`POST /api/keys/applications/{appId}/users/{userId}/revoke-sessions`

Both key scopes. Signs the user out on every device.

**Auth:** `X-Api-Key: fak_...`

**Response**

```json
{ "success": true, "data": { "revoked": 2 } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- Sessions are flagged rather than deleted, so the client receives `SESSION_REVOKED` — which it can act on — instead of a generic "invalid token" that reads as corruption.

### Reset a user's devices

`POST /api/keys/applications/{appId}/users/{userId}/reset-devices`

Both key scopes. Frees every device seat.

**Auth:** `X-Api-Key: fak_...`

**Response**

```json
{ "success": true, "data": { "devicesRemoved": 2 } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- Sessions bound to those devices are revoked alongside: otherwise the user retains unlimited concurrent access through devices that are no longer supposed to exist.
- This is the support action for "I reinstalled and lost my seats".

### List devices

`GET /api/keys/applications/{appId}/devices`

Both key scopes. Every registered device in the application.

**Auth:** `X-Api-Key: fak_...`

**Success status:** `200`

**Notes**

- Filter by `userId` to see one licence's seats, or `search` across device id, name, platform and last IP.
- Remember that `deviceId` is client-supplied: this is a seat-control mechanism, not tamper-proof hardware attestation.

### Edit a device

`PATCH /api/keys/applications/{appId}/devices/{deviceId}`

Both key scopes. Change the display name and/or the client identifier.

**Auth:** `X-Api-Key: fak_...`

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | No fields supplied, or a value breaks the format rules. |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such device. |
| 409 | `DUPLICATE` | That device id already belongs to another of the same user's devices. |

**Notes**

- `{deviceId}` here is the device ROW's ObjectId, not the client-supplied identifier the game sends at login.
- Changing the `deviceId` is **not** free: a client still sending the old value registers as a NEW device and consumes another seat. Existing sessions are unaffected.
- The owning user is never read from the request body, so a device cannot be moved between users through this route.

### Remove a device

`DELETE /api/keys/applications/{appId}/devices/{deviceId}`

Both key scopes. Frees one seat and revokes its sessions.

**Auth:** `X-Api-Key: fak_...`

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such device. |

**Notes**

- Sessions are flagged, not deleted, so clients see `SESSION_REVOKED` rather than a bare "invalid token".

### Rotate the application secret

`POST /api/keys/applications/{appId}/rotate-secret`

Both key scopes. Issues a new app secret and returns it once.

**Auth:** `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `X-Api-Key` | header | string | yes | Any valid key. |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl -X POST https://your-domain.example/api/keys/applications/6abc…/rotate-secret -H "X-Api-Key: $FASTAUTH_API_KEY"
```

**Response**

```json
{ "success": true, "data": { "application": { "id": "6abc…", "appSecret": "fas_…", "appSecretFingerprint": "x9" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or does not exist. |

**Notes**

- BREAKING for live clients: any client still sending the previous secret stops working immediately. Rotate deliberately, not on a schedule.
- The new plaintext is returned **exactly once** and is unrecoverable afterwards.

### Lift a ban

`POST /api/keys/applications/{appId}/users/{userId}/unban`

Both key scopes. Restores access.

**Auth:** `X-Api-Key: fak_...`

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key. |
| 404 | `NOT_FOUND` | Not in this key's scope, or no such user. |

**Notes**

- `revokeSessions` defaults to **false** here, unlike ban: a routine unban should not sign the user out everywhere. Send `true` to also drop sessions issued while the ban was in force.

## Account API

Manage your APPLICATIONS and their END USERS from your own website or server with a user API key (X-Api-Key) — or from a browser session, as the dashboard does. Covers the applications you own and the ones you resell: users, devices, sessions, logs and resellers. A key can do exactly what the account can there: owners control everything in their applications; resellers see and manage only the end users they created. Accounts are never registered, edited or secured through the API — sign-up, profile, password, sign-in methods, invitations and API-key management are website-only.

| Method | Path | Summary |
| --- | --- | --- |
| `POST` | `/api/auth/set-password/request` | Request a password-setup code |
| `POST` | `/api/auth/forgot-password` | Request a password-reset code |
| `POST` | `/api/auth/forgot-password/verify` | Check the reset code before setting a password |
| `POST` | `/api/auth/forgot-password/confirm` | Reset the password with a code |
| `POST` | `/api/auth/set-password/confirm` | Set a password with a code |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Current account |
| `POST` | `/api/auth/change-password` | Change password |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/dashboard/applications` | List applications |
| `POST` | `/api/dashboard/applications` | Create an application |
| `GET` | `/api/dashboard/applications/{appId}` | Get an application |
| `PATCH` | `/api/dashboard/applications/{appId}` | Rename / describe |
| `POST` | `/api/dashboard/applications/{appId}/rotate-secret` | Rotate the app secret |
| `DELETE` | `/api/dashboard/applications/{appId}` | Delete an application |
| `GET` | `/api/dashboard/applications/{appId}/users` | List application users |
| `POST` | `/api/dashboard/applications/{appId}/users` | Create an application user |
| `GET` | `/api/dashboard/applications/{appId}/users/{userId}` | Get an application user |
| `PATCH` | `/api/dashboard/applications/{appId}/users/{userId}` | Update an application user |
| `DELETE` | `/api/dashboard/applications/{appId}/users/{userId}` | Delete an application user |
| `POST` | `/api/dashboard/applications/{appId}/users/{userId}/ban` | Ban a user |
| `POST` | `/api/dashboard/applications/{appId}/users/{userId}/unban` | Unban a user |
| `POST` | `/api/dashboard/applications/{appId}/users/{userId}/extend` | Extend an expiry |
| `POST` | `/api/dashboard/applications/{appId}/users/{userId}/reset-devices` | Reset devices |
| `POST` | `/api/dashboard/applications/{appId}/users/{userId}/revoke-sessions` | Revoke all sessions |
| `GET` | `/api/dashboard/applications/{appId}/devices` | List devices |
| `DELETE` | `/api/dashboard/applications/{appId}/devices/{deviceId}` | Remove a device |
| `GET` | `/api/dashboard/applications/{appId}/sessions` | List sessions |
| `GET` | `/api/dashboard/applications/{appId}/logs` | Read the audit log |
| `GET` | `/api/dashboard/applications/{appId}/stats` | Application statistics |
| `PATCH` | `/api/auth/profile` | Update your profile |
| `PATCH` | `/api/dashboard/applications/{appId}/status` | Start or stop an application |
| `PATCH` | `/api/dashboard/applications/{appId}/devices/{deviceId}` | Edit a device |
| `POST` | `/api/dashboard/applications/{appId}/users/{userId}/reset-password` | Reset a user's password |
| `GET` | `/api/dashboard/account` | Get your account |
| `GET` | `/api/dashboard/api-keys` | List your API keys |
| `POST` | `/api/dashboard/api-keys` | Create an API key |
| `DELETE` | `/api/dashboard/api-keys/{keyId}` | Revoke an API key |
| `GET` | `/api/dashboard/applications/{appId}/resellers` | List resellers |
| `POST` | `/api/dashboard/applications/{appId}/resellers` | Invite a reseller |
| `PATCH` | `/api/dashboard/applications/{appId}/resellers/{memberId}` | Suspend or reinstate a reseller |
| `DELETE` | `/api/dashboard/applications/{appId}/resellers/{memberId}` | Remove a reseller / withdraw an invitation |
| `GET` | `/api/dashboard/invitations` | List invitations to you |
| `POST` | `/api/dashboard/invitations/{memberId}` | Accept or decline an invitation |

### Request a password-setup code

`POST /api/auth/set-password/request`

Email a code to an account that has no password, so one can be claimed.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `email` | body | string | yes | The address on the account. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/set-password/request \
  -H "Content-Type: application/json" \
  -d '{"email":"you@company.com"}'
```

**Response**

```json
{ "success": true, "data": {
  "sent": true,
  "message": "If that account has no password, a 6-digit code is on its way."
} }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 429 | `RATE_LIMITED` | Too many codes requested for this address. |
| 503 | `EMAIL_DELIVERY_FAILED` | The code could not be sent. |

**Notes**

- This is the path for an account created through social sign-in, which has no password until one is claimed.
- Only accounts with NO password qualify. A request for an account that already has one is a password-RESET attempt, and treating it as a setup would let anyone who knows an address overwrite a working credential by "claiming" it. Such a request is silently ignored.
- The response is identical for an unknown address, an address that already has a password, and a real one.

### Request a password-reset code

`POST /api/auth/forgot-password`

Email a code that lets the owner choose a new password — works whether or not one already exists.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `identifier` | body | string | yes | The email OR username on the account. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"identifier":"you@company.com"}'
```

**Response**

```json
{ "success": true, "data": {
  "sent": true,
  "maskedEmail": "yo*******@c***.com"
} }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 429 | `RATE_LIMITED` | Too many reset requests from this IP, or codes requested for this address. |
| 503 | `EMAIL_DELIVERY_FAILED` | The code could not be sent. |

**Notes**

- **Handles both cases in one call.** If the account already has a password it is REPLACED; if it never had one, this writes the first. The two situations are indistinguishable to the caller, which is the point: from the sign-in screen, "I forgot my password" and "I never had one" are the same problem.
- Requesting a code changes NOTHING and proves nothing on its own — only someone who can actually read the mailbox can spend the code at the next step. An attacker who merely knows an address triggers an email to the victim and makes no further progress.
- The reply names the destination in MASKED form (`maskedEmail`, empty when nothing was sent) so a person can tell which inbox to check instead of burning attempts on a typo.
- **This is an enumeration trade-off.** Returning the masked address means a caller can tell a real account from a fake one. It is accepted because the flow is rate limited per IP, the per-address code limit still protects any victim's inbox, and the alternative is a dead end. Strict indistinguishability would mean dropping `maskedEmail` from the response.
- Accepts a USERNAME as well as an email in `identifier` — people who cannot sign in frequently do not remember which they used.
- Rate limited per address AND per IP, and a code is valid for 15 minutes and for 5 wrong guesses.
- Use `POST /api/auth/set-password/request` instead when the account is known to have no password — same mechanism, but its wording and rules are specific to claiming one.

### Check the reset code before setting a password

`POST /api/auth/forgot-password/verify`

Validate the code on its own, so the client only shows the password fields to someone who can read the mailbox.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `identifier` | body | string | yes | The email OR username on the account. |
| `code` | body | string | yes | The 6-digit code from the email. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/forgot-password/verify \
  -H "Content-Type: application/json" \
  -d '{"identifier":"you@company.com","code":"123456"}'
```

**Response**

```json
{ "success": true, "data": {
  "valid": true,
  "maskedEmail": "yo*******@c***.com"
} }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `INVALID_VERIFICATION_CODE` | The code is wrong, or no reset is in progress. |
| 400 | `VERIFICATION_CODE_EXPIRED` | The code is older than 15 minutes. |
| 429 | `TOO_MANY_CODE_ATTEMPTS` | Five wrong guesses; the code is destroyed. |

**Notes**

- Does **not** consume the code — `POST /api/auth/forgot-password/confirm` does that, which is what keeps it single-use.
- Everything else is enforced in full: the 15-minute expiry, and the five-attempt budget that destroys the code when it is spent. A wrong guess here costs exactly as much as one at the real step, so this cannot be used to brute-force the code for free.
- A username works here too, and anywhere else an email is accepted.

### Reset the password with a code

`POST /api/auth/forgot-password/confirm`

Exchange the emailed code for a new password, then sign in.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `identifier` | body | string | yes | The email OR username the code was sent for. |
| `code` | body | string | yes | The 6-digit code from the email. |
| `password` | body | string | yes | The NEW password to store. 8+ chars with upper case, lower case and a number. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/forgot-password/confirm \
  -H "Content-Type: application/json" -c cookies.txt \
  -d '{"identifier":"you@company.com","code":"713844","password":"NewOwner456"}'
```

**Response**

```json
{
  "success": true,
  "data": { "user": { "id": "6abc…", "authSource": "self",
                       "emailVerified": true, "hasPassword": true } }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Weak password, or a malformed code. |
| 400 | `INVALID_VERIFICATION_CODE` | Wrong code, or none was ever issued. |
| 400 | `VERIFICATION_CODE_EXPIRED` | The code was right but has expired. |
| 429 | `TOO_MANY_CODE_ATTEMPTS` | The 5-attempt budget was spent; the code is destroyed. |

**Notes**

- Writes the new password whether the account had one or not — the same single write covers both, matching what `POST /api/auth/forgot-password` promised.
- **Every other session for the account is revoked before the new one is issued.** That is what makes this a reset rather than a rename: someone replacing a password they believe is compromised needs whoever was using it locked out. A reset that left old sessions alive would defeat its own purpose.
- A `reset_password` code cannot be replayed as a `set_password` or `verify_email` one even if the digits coincide — the purpose is mixed into the stored hash.
- Confirming the code also marks the address verified, because the code proves control of the mailbox.
- On success a **'password changed' notice is emailed** to the owner, and this device is signed in — the person has just proved they own the mailbox, so asking them to type the new password again would be pure friction. The notice is what makes a hijacked mailbox visible to the real owner.
- `identifier` may be a USERNAME instead of an email, exactly as on the request step.

### Set a password with a code

`POST /api/auth/set-password/confirm`

Exchange the emailed code for a real password, then sign in.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `email` | body | string | yes | The address the code was sent to. |
| `code` | body | string | yes | The 6-digit code from the email. |
| `password` | body | string | yes | The password to store. 8+ chars with upper case, lower case and a number. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/set-password/confirm \
  -H "Content-Type: application/json" -c cookies.txt \
  -d '{"email":"you@company.com","code":"713844","password":"Owner123"}'
```

**Response**

```json
{
  "success": true,
  "data": { "user": { "id": "6abc…", "authSource": "platform",
                       "emailVerified": true, "hasPassword": true } }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Weak password, or a malformed code. |
| 400 | `INVALID_VERIFICATION_CODE` | Wrong code, or none was ever issued. |
| 400 | `VERIFICATION_CODE_EXPIRED` | The code was correct but has timed out. |
| 409 | `NO_PASSWORD_SET` | This account already has a password. Use the change-password flow. |
| 429 | `TOO_MANY_CODE_ATTEMPTS` | Too many wrong codes; the code was destroyed. |

**Notes**

- The code is what proves the requester owns the mailbox — that is the entire reason this flow is safe. Without it, anyone who learned an address could claim an account that had no password.
- On success the account gains a normal password and the caller is signed in. From here it is indistinguishable from a self-registered account: same row, same login path, no flag flipped.
- A `set_password` code cannot be replayed as a `verify_email` one even if the digits coincide — the purpose is mixed into the stored hash.

### Sign in

`POST /api/auth/login`

Exchange credentials for the `fa_session` cookie.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `identifier` | body | string | yes | Either the email or the username. |
| `password` | body | string | yes | Account password. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/login \
  -H "Content-Type: application/json" -c cookies.txt \
  -d '{"identifier":"you@company.com","password":"Owner123"}'
```

**Response**

```json
{
  "success": true,
  "data": { "id": "6abc…", "email": "you@company.com", "username": "acme",
            "authSource": "self", "emailVerified": true, "hasPassword": true,
            "createdAt": "…", "lastLoginAt": "…" }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | Wrong identifier or password. |
| 403 | `EMAIL_NOT_VERIFIED` | Password is right; confirm the emailed code. |
| 409 | `NO_PASSWORD_SET` | This account has no password. `details.providers` lists the platforms it is linked to (empty for an operator-created account), so a client can name the right one. Request a code to set a password. |
| 429 | `RATE_LIMITED` | Too many attempts for this IP. |

**Notes**

- Send the cookie with curl's `-c`/`-b` or a cookie jar. It is httpOnly, so JavaScript cannot read it.
- Failures are deliberately generic so the endpoint cannot be used to discover which accounts exist — with one deliberate exception: an account that exists but has NO password answers `409 NO_PASSWORD_SET` rather than "incorrect password". That is a real (accepted) enumeration trade-off, because the alternative is telling someone with a genuine account that they can never sign in. `POST /api/auth/set-password/request` is the fix.
- `403 EMAIL_NOT_VERIFIED` means the password was CORRECT but the address is unconfirmed — enter the emailed code and sign in again.

### Current account

`GET /api/auth/me`

Return the signed-in dashboard account.

**Auth:** Dashboard session cookie (`fa_session`)

**Request**

```bash
curl https://your-domain.example/api/auth/me -b cookies.txt
```

**Response**

```json
{
  "success": true,
  "data": { "id": "6abc…", "email": "you@company.com", "username": "acme",
            "name": "Ada Lovelace",
            "createdAt": "…", "lastLoginAt": "…" }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Cookie missing, expired or revoked. |

### Change password

`POST /api/auth/change-password`

Change the account password and revoke every other session.

**Auth:** Dashboard session cookie (`fa_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `currentPassword` | body | string | yes | Existing password. |
| `newPassword` | body | string | yes | 8+ chars, mixed case and a number. |

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/change-password \
  -H "Content-Type: application/json" -b cookies.txt -c cookies.txt \
  -d '{"currentPassword":"Owner123","newPassword":"NewOwner456"}'
```

**Response**

```json
{ "success": true, "data": { "updated": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The new password fails the policy. |
| 401 | `INVALID_CREDENTIALS` | `currentPassword` is wrong. |

**Notes**

- All other sessions are invalidated and the calling browser is re-issued a session, so a stolen cookie cannot outlive a password change.

### Sign out

`POST /api/auth/logout`

Revoke the dashboard session and clear the cookie. Idempotent.

**Auth:** Dashboard session cookie (`fa_session`)

**Request**

```bash
curl -X POST https://your-domain.example/api/auth/logout -b cookies.txt
```

**Response**

```json
{ "success": true, "data": { "loggedOut": true } }
```

### List applications

`GET /api/dashboard/applications`

The applications you own, plus the ones other owners invited you to resell (`shared`).

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "applications": [{
      "id": "6abc…", "ownerId": "6abd…", "name": "MyGame",
      "description": "Our shooter", "appId": "fa_XXXXXXXXXXXXXXXX",
      "appSecretFingerprint": "a91c", "appSecretRotatedAt": "…",
      "createdAt": "…", "updatedAt": "…"
    }]
  }
}
```

### Create an application

`POST /api/dashboard/applications`

Create an application and receive its `appId` and `appSecret` once.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `name` | body | string | yes | Display name, 1–64 chars. |
| `description` | body | string | no | Up to 280 chars. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{"name":"MyGame","description":"Our shooter"}'
```

**Response**

```json
{
  "success": true,
  "data": { "id": "6abc…", "name": "MyGame", "appId": "fa_XXXXXXXXXXXXXXXX",
            "appSecret": "fas_…", "appSecretFingerprint": "a91c" }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 403 | `APP_LIMIT_REACHED` | The plan has no free application slot. |
| 429 | `RATE_LIMITED` | Too many requests. |

**Notes**

- The `appSecret` is returned EXACTLY ONCE — only a SHA-256 hash is stored and it cannot be recovered.
- Subject to the account's plan. With no slots left this returns `403 APP_LIMIT_REACHED`.

### Get an application

`GET /api/dashboard/applications/{appId}`

Fetch one application you own or resell.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId from the URL (NOT the public `fa_…` id). |

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications/6abc… -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "application": { "id": "6abc…", "name": "MyGame", "appId": "fa_XXXXXXXXXXXXXXXX" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `appId` is not a valid ObjectId. |
| 404 | `NOT_FOUND` | No such application, or it belongs to another account. |

### Rename / describe

`PATCH /api/dashboard/applications/{appId}`

Update the name and/or description.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `name` | body | string | no | New display name. |
| `description` | body | string | no | New description. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/dashboard/applications/6abc… \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" -d '{"name":"MyGame v2"}'
```

**Response**

```json
{ "success": true, "data": { "application": { "id": "6abc…", "name": "MyGame v2" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- Only the fields you send change. `ownerId` cannot be set — mass-assignment is rejected.

### Rotate the app secret

`POST /api/dashboard/applications/{appId}/rotate-secret`

Issue a new application secret and return it once.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/rotate-secret -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "application": { "appId": "fa_XXXXXXXXXXXXXXXX", "appSecret": "fas_…" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- The previous secret stops working IMMEDIATELY; clients still sending it get `INVALID_APP_SECRET`.

### Delete an application

`DELETE /api/dashboard/applications/{appId}`

Permanently delete the application, its users, devices, sessions and logs.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/dashboard/applications/6abc… -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- Cascades and cannot be undone. Runs in a transaction where the deployment supports one.

### List application users

`GET /api/dashboard/applications/{appId}/users`

Paginated end users belonging to one application.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `page` | query | number | no | 1-based page, default 1. |
| `limit` | query | number | no | 1–100, default 25. |
| `search` | query | string | no | Prefix match on username. |
| `status` | query | string | no | `active`, `banned` or `expired`. |

**Request**

```bash
curl "https://your-domain.example/api/dashboard/applications/6abc…/users?status=banned" -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "users": [{
      "id": "6abd…", "applicationId": "6abc…", "username": "player123",
      "isBanned": false, "banReason": null, "bannedAt": null,
      "expiresAt": "2026-10-30T00:00:00.000Z", "isExpired": false,
      "maxDevices": 2, "lastLoginAt": "…", "notes": "",
      "createdAt": "…", "updatedAt": "…"
    }],
    "total": 1, "page": 1, "limit": 25, "totalPages": 1
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### Create an application user

`POST /api/dashboard/applications/{appId}/users`

Issue credentials to an end user.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `name` | body | string | yes | Display name, 1–80 chars. Shown in your user list; the client authenticates with `username` below. |
| `username` | body | string | yes | Up to 254 characters, any characters except control codes, unique within this app. Case-insensitive — an opaque token or an email address is fine. |
| `password` | body | string | yes | Any characters, 1–72 bytes. No character-class rules: end-user credentials are your product's business. |
| `maxDevices` | body | number | no | Device seats, 1–100, or 0 for unlimited. Default 1. |
| `expiresAt` | body | string | null | no | Absolute ISO-8601 expiry, `"lifetime"`, or `null`. Default lifetime. |
| `notes` | body | string | no | Private note, up to 500 chars. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{"name":"Peter Player","username":"player123","password":"Secret123","maxDevices":2,
       "expiresAt":"2026-10-30T00:00:00.000Z"}'
```

**Response**

```json
{ "success": true, "data": { "id": "6abd…", "username": "player123",
              "maxDevices": 2, "expiresAt": "2026-10-30T00:00:00.000Z", "isExpired": false } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Weak password or malformed fields. |
| 409 | `USERNAME_TAKEN` | That username exists in this application. |

### Get an application user

`GET /api/dashboard/applications/{appId}/users/{userId}`

Fetch one end user you own.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications/6abc…/users/6abd… -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "user": { "id": "6abd…", "username": "player123", "maxDevices": 2 } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or the user belongs to another application. |

### Update an application user

`PATCH /api/dashboard/applications/{appId}/users/{userId}`

Change the display name, notes, device limit, expiry, or reset the password.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |
| `name` | body | string | no | New display name, 1–80 chars. |
| `maxDevices` | body | number | no | New seat count, 1–100, or 0 for unlimited. |
| `expiresAt` | body | string | null | no | ISO-8601, `"lifetime"` or `null`. |
| `password` | body | string | no | New password; revokes all sessions. |
| `notes` | body | string | no | Private note. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/dashboard/applications/6abc…/users/6abd… \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{"name":"Peter Player","maxDevices":3,"notes":"VIP"}'
```

**Response**

```json
{ "success": true, "data": { "user": { "id": "6abd…", "maxDevices": 3, "notes": "VIP" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- Sending `password` revokes every live session for that user immediately. Prefer `POST .../reset-password` where you want the server to generate it for you.
- The username is NOT editable — it is the credential the client authenticates with, and changing it would strand every deployed client.

### Delete an application user

`DELETE /api/dashboard/applications/{appId}/users/{userId}`

Remove the user, their devices and sessions. Audit logs are retained.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/dashboard/applications/6abc…/users/6abd… -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### Ban a user

`POST /api/dashboard/applications/{appId}/users/{userId}/ban`

Block sign-in and optionally revoke every live session.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |
| `reason` | body | string | no | Up to 280 chars, stored on the user. |
| `revokeSessions` | body | boolean | no | Default `true`. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users/6abd…/ban \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{"reason":"Chargeback fraud","revokeSessions":true}'
```

**Response**

```json
{ "success": true, "data": { "user": { "isBanned": true, "banReason": "Chargeback fraud" }, "sessionsRevoked": 2 } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- `revokeSessions` defaults to true — a ban that left sessions alive would be trivially bypassed.

### Unban a user

`POST /api/dashboard/applications/{appId}/users/{userId}/unban`

Lift a ban. The body is optional.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |
| `revokeSessions` | body | boolean | no | Also kill sessions issued during the ban. Default `false`. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users/6abd…/unban \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" -d '{}'
```

**Response**

```json
{ "success": true, "data": { "user": { "isBanned": false, "banReason": null } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### Extend an expiry

`POST /api/dashboard/applications/{appId}/users/{userId}/extend`

Add days to a licence, from now or from the previous expiry.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |
| `days` | body | number | "lifetime" | yes | 1–3650 days to add, or `"lifetime"` to remove the expiry (then `from` is ignored). |
| `from` | body | string | no | `"now"` (default) or `"previous"`. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users/6abd…/extend \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{"days":30,"from":"previous"}'
```

**Response**

```json
{ "success": true, "data": { "user": { "expiresAt": "2026-10-30T00:00:00.000Z", "isExpired": false } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- `from: "previous"` continues from the current expiry — this restores an expired licence for its FULL remaining term, not just the days that already elapsed.

### Reset devices

`POST /api/dashboard/applications/{appId}/users/{userId}/reset-devices`

Free every device seat and revoke the sessions bound to them.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users/6abd…/reset-devices -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "devicesRemoved": 2 } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### Revoke all sessions

`POST /api/dashboard/applications/{appId}/users/{userId}/revoke-sessions`

Sign the user out everywhere without touching their devices.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | User ObjectId. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users/6abd…/revoke-sessions -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "revoked": 3 } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### List devices

`GET /api/dashboard/applications/{appId}/devices`

Devices registered by this application's end users, with the owning user on each row.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | query | string | no | Filter to one user. |
| `search` | query | string | no | Substring match on device id, name, platform or IP. |
| `page` | query | number | no | 1-based page. |
| `limit` | query | number | no | 1–100. |

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications/6abc…/devices -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "devices": [{ "id": "6abc…", "deviceId": "device-8f2a91c4", "deviceName": "Alice's PC",
                  "userId": "6abd…", "username": "player123",
                  "firstSeenAt": "…", "lastSeenAt": "…",
                  "lastIp": "203.0.113.9", "platform": "Windows" }],
    "total": 1
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- Every row carries `userId` and `username`, so a cross-user list still says *whose* seat each device is consuming.
- `search` matches the device id, name, platform and last IP.

### Remove a device

`DELETE /api/dashboard/applications/{appId}/devices/{deviceId}`

Free one device seat and stop that device authenticating.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `deviceId` | path | string | yes | Device ObjectId (the `id` from **List devices**), not the client-supplied `deviceId` string. |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/dashboard/applications/6abc…/devices/6abf… -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `deviceId` is not a valid ObjectId. |
| 404 | `NOT_FOUND` | Not yours, or the device does not exist. |

**Notes**

- Sessions bound to the device are revoked as part of the delete, so the device stops authenticating immediately instead of keeping a session until it expires.
- The end user is **not** banned and their other devices keep working. If the removed device logs in again it is re-registered and consumes a seat again — this frees a seat, it does not blacklist the machine.
- To free every seat a user holds at once, use **Reset devices** on the user.

### List sessions

`GET /api/dashboard/applications/{appId}/sessions`

Every session issued to this application's end users.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | query | string | no | Filter to one user. |

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications/6abc…/sessions -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "sessions": [{ "id": "6abc…", "deviceId": "device-8f2a91c4", "createdAt": "…",
                   "expiresAt": "…", "revokedAt": null, "lastUsedAt": "…",
                   "ip": "203.0.113.9", "isActive": true }],
    "total": 1
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### Read the audit log

`GET /api/dashboard/applications/{appId}/logs`

Authentication events, newest first.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `action` | query | string | no | Filter to one action, e.g. `LOGIN_FAILED`. |
| `page` | query | number | no | 1-based page. |
| `limit` | query | number | no | 1–100, default 25. |

**Request**

```bash
curl "https://your-domain.example/api/dashboard/applications/6abc…/logs?action=LOGIN_FAILED" -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "logs": [{ "id": "6abc…", "username": "player123", "action": "LOGIN_FAILED",
               "success": false, "reason": "INVALID_CREDENTIALS",
               "ip": "203.0.113.9", "deviceId": "device-8f2a91c4", "createdAt": "…" }],
    "total": 1, "page": 1, "limit": 25
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- Records identifiers and outcomes only — never passwords, tokens or secrets.

### Application statistics

`GET /api/dashboard/applications/{appId}/stats`

User, device and session counters for one application.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications/6abc…/stats -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "totalUsers": 12, "bannedUsers": 1, "expiredUsers": 2, "activeUsers": 9,
    "devices": 7, "activeSessions": 4,
    "loginsLast7Days": 128, "failuresLast7Days": 6
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

### Update your profile

`PATCH /api/auth/profile`

Change your own display name.

**Auth:** Dashboard session cookie (`fa_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `name` | body | string | yes | Display name, 1–80 characters. Spaces, punctuation and non-Latin scripts are allowed. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/auth/profile \
  -H "Content-Type: application/json" -b cookies.txt \
  -d '{ "name": "Ada Lovelace" }'
```

**Response**

```json
{ "success": true, "data": { "user": { "id": "6abc…", "name": "Ada Lovelace" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The name is empty or longer than 80 characters. |

**Notes**

- Only `name` is editable here. Email and username are identity fields with their own uniqueness rules and recovery flows, and are intentionally not changeable from this route.
- There is no `userId` in the body: the target is always the signed-in account, so this cannot be pointed at someone else.

### Start or stop an application

`PATCH /api/dashboard/applications/{appId}/status`

Switch the whole application between accepting and refusing authentication.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `status` | body | string | yes | `active` to start, `suspended` to stop. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/dashboard/applications/6abc…/status \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{ "status": "suspended" }'
```

**Response**

```json
{ "success": true, "data": { "application": { "id": "6abc…", "status": "suspended" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `status` is neither `active` nor `suspended`. |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- While `suspended`, every `/api/v1` authentication call is refused with `503 APP_SUSPENDED` — **new logins and already-issued sessions alike**. Gating only login would leave every signed-in player still being served.
- 503 rather than 401 on purpose: a client that reads 401 as "bad token" will discard a perfectly good session and lock its own player out of your product. Retry-later is the correct interpretation.
- Nothing is deleted. Users, devices and sessions are kept, so starting again restores service instantly with players still signed in.
- The dashboard stays available while stopped — otherwise there would be no way to press Start.

### Edit a device

`PATCH /api/dashboard/applications/{appId}/devices/{deviceId}`

Change a registered device's display name and/or its device id.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `deviceId` | path | string | yes | The device ROW's ObjectId — not the client-supplied identifier. |
| `deviceName` | body | string | no | Friendly label, 1–80 characters. |
| `deviceId` | body | string | no | Replacement identifier: 8–128 chars of `A–Z a–z 0–9 . _ : -`. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/dashboard/applications/6abc…/devices/6def… \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{ "deviceName": "Work laptop", "deviceId": "device-8f2a91c4" }'
```

**Response**

```json
{ "success": true, "data": { "device": { "id": "6def…", "deviceId": "device-8f2a91c4", "deviceName": "Work laptop", "userId": "6abc…", "username": "player123" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | No fields supplied, or a value breaks the format rules. |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |
| 409 | `DUPLICATE` | That device id is already registered for this user. |

**Notes**

- `deviceName` is cosmetic. **`deviceId` is not**: the client identifies itself by that value at login, so after a change a client still sending the old id registers as a NEW device and consumes another seat from that user's allowance. Current sessions are unaffected.
- Returns `409 DUPLICATE` if the new `deviceId` already belongs to another device of the **same** user — two rows sharing an identifier would collapse into one on the next login.
- The owning user is never read from the request body, so a device cannot be moved between users through this route.

### Reset a user's password

`POST /api/dashboard/applications/{appId}/users/{userId}/reset-password`

Generate a new password server-side and return it once.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `userId` | path | string | yes | Application-user ObjectId. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/users/6def…/reset-password \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" -d '{}'
```

**Response**

```json
{
  "success": true,
  "data": {
    "password": "Kx7#mQ2pLv",
    "sessionsRevoked": 2,
    "user": { "id": "6def…", "username": "player123" }
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not yours, or does not exist. |

**Notes**

- The plaintext is generated on the server and returned **exactly once** — it is hashed immediately and is not recoverable afterwards. Store it in your support system and hand it to the user directly.
- All of that user's live sessions are revoked in the same call, so a stolen session does not outlive the reset.
- Prefer having the end user change it themselves via `POST /api/v1/auth/password` where possible.

### Get your account

`GET /api/dashboard/account`

Read-only: who the key acts as, its plan usage, and how many applications you own and resell. The best first call to check a key works.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

**Request**

```bash
curl https://your-domain.example/api/dashboard/account \
  -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{
  "success": true,
  "data": {
    "user": { "id": "6abc…", "email": "ada@example.com", "username": "ada", "name": "Ada Lovelace" },
    "plan": { "plan": { "id": "starter", "name": "Starter", "appLimit": 10 },
              "used": 3, "limit": 10, "remaining": 7, "overLimit": false, "canCreate": true },
    "applications": { "owned": 3, "shared": 1 }
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_API_KEY` | Missing, unknown, expired or revoked key (and no session cookie). |

### List your API keys

`GET /api/dashboard/api-keys`

Your user API keys with prefix, last four characters, expiry and last use. Plaintext is never returned.

**Auth:** Dashboard session cookie (`fa_session`)

**Request**

```bash
curl https://your-domain.example/api/dashboard/api-keys -b cookies.txt
```

**Response**

```json
{
  "success": true,
  "data": {
    "limit": 10,
    "keys": [{
      "id": "6aaa…", "name": "my-website", "scope": "user",
      "keyPrefix": "fak_AbCdEf", "keyFingerprint": "x9Qz",
      "expiresAt": null, "revokedAt": null, "lastUsedAt": "…", "createdAt": "…"
    }]
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 403 | `SESSION_REQUIRED` | Called with an API key instead of a browser session. |

**Notes**

- **Browser session only.** Called with an API key this returns `403 SESSION_REQUIRED`, so a leaked key can never list, create or revoke keys.
- Create keys in the dashboard under **Settings → API keys**, or with `POST` below from a signed-in session.

### Create an API key

`POST /api/dashboard/api-keys`

Mint a user API key. The plaintext `key` is returned exactly once.

**Auth:** Dashboard session cookie (`fa_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `name` | body | string | yes | Label, 1–64 characters, e.g. the site that uses it. |
| `expiresInDays` | body | integer | null | no | 1–3650 days until it stops working. `null` or omitted = never expires. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/api-keys \
  -H "Content-Type: application/json" -b cookies.txt \
  -d '{ "name": "my-website", "expiresInDays": 90 }'
```

**Response**

```json
{
  "success": true,
  "data": {
    "key": "fak_…shown-once…",
    "apiKey": { "id": "6aaa…", "name": "my-website", "scope": "user", "keyPrefix": "fak_AbCdEf", "keyFingerprint": "x9Qz", "expiresAt": "…" }
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 403 | `API_KEY_LIMIT_REACHED` | Already 10 active keys. |
| 403 | `SESSION_REQUIRED` | Called with an API key instead of a browser session. |
| 400 | `VALIDATION_ERROR` | Missing name or invalid expiry. |

**Notes**

- **Browser session only** — see *List your API keys*.
- At most 10 active keys per account (`403 API_KEY_LIMIT_REACHED`). Revoked and expired keys do not count.
- Store the key in your server's secrets. Never ship it in browser or app code.

### Revoke an API key

`DELETE /api/dashboard/api-keys/{keyId}`

Kill one of your keys immediately. Idempotent.

**Auth:** Dashboard session cookie (`fa_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `keyId` | path | string | yes | The key's `id` from the list (not the key itself). |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/dashboard/api-keys/6aaa… -b cookies.txt
```

**Response**

```json
{ "success": true, "data": { "key": { "id": "6aaa…", "revokedAt": "…" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not your key, or it does not exist. |
| 403 | `SESSION_REQUIRED` | Called with an API key instead of a browser session. |

**Notes**

- **Browser session only.** Another account's key id returns `404`, the same as an unknown id.

### List resellers

`GET /api/dashboard/applications/{appId}/resellers`

Resellers and pending invitations of an application you own.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |

**Request**

```bash
curl https://your-domain.example/api/dashboard/applications/6abc…/resellers \
  -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "resellers": [{
  "id": "6mem…", "applicationId": "6abc…", "email": "sam@example.com", "userId": "6usr…",
  "name": "Sam", "status": "active", "isExpired": false, "usersCreated": 12,
  "expiresAt": "…", "createdAt": "…", "acceptedAt": "…" }] } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Not your application, or it does not exist. |

**Notes**

- Owner only. A reseller, or anyone else, receives `404`.

### Invite a reseller

`POST /api/dashboard/applications/{appId}/resellers`

Invite someone by email to resell your application.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `email` | body | string | yes | The invitee's email address. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/applications/6abc…/resellers \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{ "email": "sam@example.com" }'
```

**Response**

```json
{ "success": true, "data": { "link": "https://your-domain.example/invite/…", "emailSent": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Invalid email. |

**Notes**

- Owner only. The invitee signs in with the same, verified email and accepts.
- The response carries the invitation `link` and whether an email was actually sent (`emailSent` is false when SMTP is not configured).

### Suspend or reinstate a reseller

`PATCH /api/dashboard/applications/{appId}/resellers/{memberId}`

Temporarily block a reseller without removing them.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `memberId` | path | string | yes | The reseller's membership `id`. |
| `suspended` | body | boolean | yes | `true` to suspend, `false` to reinstate. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/dashboard/applications/6abc…/resellers/6mem… \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_USER_KEY" \
  -d '{ "suspended": true }'
```

**Response**

```json
{ "success": true, "data": { "updated": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Unknown application or membership. |

**Notes**

- Owner only.

### Remove a reseller / withdraw an invitation

`DELETE /api/dashboard/applications/{appId}/resellers/{memberId}`

Ends the reseller's access. Their customers are kept and become yours.

**Auth:** Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | path | string | yes | Application ObjectId. |
| `memberId` | path | string | yes | Membership `id`. |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/dashboard/applications/6abc…/resellers/6mem… \
  -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

**Response**

```json
{ "success": true, "data": { "removed": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Unknown application or membership. |

**Notes**

- Owner only.

### List invitations to you

`GET /api/dashboard/invitations`

Reseller invitations waiting for your account (matched on your verified email).

**Auth:** Dashboard session cookie (`fa_session`)

**Request**

```bash
curl https://your-domain.example/api/dashboard/invitations -b cookies.txt
```

**Response**

```json
{ "success": true, "data": { "invitations": [{
  "id": "6mem…", "applicationName": "MyGame", "ownerName": "Ada Lovelace", "expiresAt": "…" }] } }
```

**Notes**

- **Browser session only** — accepting reseller access is an account action, so an API key gets `403 SESSION_REQUIRED`.

### Accept or decline an invitation

`POST /api/dashboard/invitations/{memberId}`

On accept, the application appears in your `shared` applications with reseller access.

**Auth:** Dashboard session cookie (`fa_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `memberId` | path | string | yes | Invitation `id` from the list. |
| `accept` | body | boolean | yes | `true` to accept, `false` to decline. |

**Request**

```bash
curl -X POST https://your-domain.example/api/dashboard/invitations/6mem… \
  -H "Content-Type: application/json" -b cookies.txt \
  -d '{ "accept": true }'
```

**Response**

```json
{ "success": true, "data": { "accepted": true, "applicationId": "6abc…" } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 404 | `NOT_FOUND` | Unknown, expired or already-answered invitation. |

**Notes**

- **Browser session only** — an API key gets `403 SESSION_REQUIRED`.

## End-user portal API

Called by the self-service portal at /app/<appId>/login, where one of YOUR application's end users signs in to see their expiry date, change their password and manage their devices. Not for your backend — that is the v1 API.

| Method | Path | Summary |
| --- | --- | --- |
| `POST` | `/api/portal/auth/login` | Sign in to the portal |
| `GET` | `/api/portal/me` | Your own account |
| `PATCH` | `/api/portal/me` | Update your own details |
| `POST` | `/api/portal/password` | Change your own password |
| `GET` | `/api/portal/devices` | Your own devices |
| `DELETE` | `/api/portal/devices/{deviceId}` | Remove one of your devices |
| `POST` | `/api/portal/auth/logout` | Sign out |

### Sign in to the portal

`POST /api/portal/auth/login`

Sign one of your application's end users in from a browser.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `appId` | body | string | yes | The public application id. |
| `username` | body | string | yes | The end user's username. Any characters except control codes; case-insensitive. |
| `password` | body | string | yes | The end user's password. Any characters, 1–72 bytes. |

**Request**

```bash
curl -X POST https://your-domain.example/api/portal/auth/login -c cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"appId":"fa_AbCdEfGhIjKlMnOp","username":"player1","password":"x"}'
```

**Response**

```json
{ "success": true, "data": {
  "user": { "id": "6abc…", "username": "player1", "name": "Player One" },
  "applicationName": "My Game",
  "expiresAt": "2026-11-30T12:00:00.000Z"
} }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | Wrong username or password. Identical for both, and for an unknown username. |
| 403 | `ACCOUNT_BANNED` | The owner suspended this account. |
| 403 | `ACCOUNT_EXPIRED` | The account's expiry has passed. |
| 403 | `APP_SUSPENDED` | The owner pressed Stop on the whole application. |
| 404 | `INVALID_APPLICATION` | No application with that `appId`. |
| 429 | `RATE_LIMITED` | Too many attempts for this app + IP + username. |

**Notes**

- `appId` is the PUBLIC `fa_…` id and is required. An end-user username is only unique WITHIN an application — `player1` is a different account in every app — so there is nothing to sign in to without saying which application this is.
- **No `appSecret`.** That is your backend's second factor; asking a person for it here would hand the application-wide secret to every end user who signs in.
- Username and password use the permissive end-user rules, not the dashboard policy.
- Issues an httpOnly `fa_app_session` cookie. It does **not** register a device, so visiting the portal never consumes one of your licence seats.
- The page that calls this is `/app/<appId>/login`, and it lands on `/app/<appId>/dashboard`. `appId` is in the URL there, so the sign-in form asks for a username and password alone.
- Refused with the same codes as `POST /api/v1/auth/login` — `ACCOUNT_BANNED`, `ACCOUNT_EXPIRED`, `APP_SUSPENDED` — so a browser is locked out exactly when the game client would be.

### Your own account

`GET /api/portal/me`

Read the signed-in end user's profile, expiry date and seat usage.

**Auth:** End-user portal cookie (`fa_app_session`)

**Request**

```bash
curl https://your-domain.example/api/portal/me -b cookies.txt
```

**Response**

```json
{ "success": true, "data": { "user": {
  "id": "6abc…", "username": "player1", "name": "Player One",
  "applicationId": "6def…", "applicationName": "My Game",
  "expiresAt": "2026-11-30T12:00:00.000Z", "isExpired": false,
  "devicesUsed": 1, "maxDevices": 2,
  "lastLoginAt": "2026-10-30T09:00:00.000Z",
  "createdAt": "2026-01-04T11:20:00.000Z",
  "notes": null
} } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No portal session, or it has expired, been revoked, or the account was banned or expired since. |

**Notes**

- Scoped entirely to the cookie's session. There is no id in the path, so this cannot be pointed at another account.
- `expiresAt` is `null` for a lifetime account. `isExpired` is always `false` for a session that is currently valid — an expired account cannot hold one at all, because the session resolver refuses it.
- `notes` is always `null`. It is your private remark about this customer, and the account holder is not entitled to read it.
- `devicesUsed` counts real client devices only. The portal session itself is not a device and never consumes a seat.

### Update your own details

`PATCH /api/portal/me`

Change the one field an end user owns — their display name.

**Auth:** End-user portal cookie (`fa_app_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `name` | body | string | yes | Display name. 1–80 characters; control characters are stripped. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/portal/me -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"name":"Player One"}'
```

**Response**

```json
{ "success": true, "data": { "user": { "name": "Player One" } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | The name was empty or longer than 80 characters. |
| 401 | `UNAUTHORIZED` | No valid portal session. |

**Notes**

- Accepts `name` and nothing else. `username` is the login handle and is immutable here; ban, expiry, device limit and notes are YOUR controls, and they are absent from the accepted shape rather than merely unchecked.
- No id in the body, so the target is always the session's own account.

### Change your own password

`POST /api/portal/password`

Rotate the end user's password from the portal.

**Auth:** End-user portal cookie (`fa_app_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `currentPassword` | body | string | yes | The password currently in force. |
| `newPassword` | body | string | yes | The replacement. 1–72 bytes, any characters, and different from the current one. |

**Request**

```bash
curl -X POST https://your-domain.example/api/portal/password -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"old-secret","newPassword":"new-secret"}'
```

**Response**

```json
{ "success": true, "data": { "updated": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `PASSWORD_UNCHANGED` | The new password matches the current one. |
| 401 | `CURRENT_PASSWORD_INCORRECT` | `currentPassword` did not match. |
| 401 | `UNAUTHORIZED` | No valid portal session. |

**Notes**

- `currentPassword` is required even though the caller already holds a valid session. That step-up check is the point: without it, a stolen portal cookie would let an attacker rotate the password and lock the real owner out permanently.
- **Every other session is revoked** — their game clients and any other browsers — so a stolen session dies the moment the owner rotates. The session making this request stays valid, so nobody is logged out of the page they are on.
- Uses the permissive end-user password rules, not the dashboard policy.

### Your own devices

`GET /api/portal/devices`

List the signed-in end user's registered devices, most recently active first.

**Auth:** End-user portal cookie (`fa_app_session`)

**Request**

```bash
curl https://your-domain.example/api/portal/devices -b cookies.txt
```

**Response**

```json
{ "success": true, "data": {
  "idleMinutes": 60,
  "devices": [
    { "id": "6aaa…", "deviceId": "hwid-abc-123", "deviceName": "Alice's PC",
      "firstSeenAt": "2026-01-04T11:20:00.000Z",
      "lastSeenAt": "2026-10-29T18:00:00.000Z",
      "lastIp": "203.0.113.7", "platform": "Windows",
      "canDelete": true, "idleMs": 99000000 }
  ]
} }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No valid portal session. |

**Notes**

- Scoped by the session's user AND application. The portal session itself never appears here: it is not a device row, because a browser must never consume a licence seat.
- **`canDelete` is computed server-side**, from the same rule the DELETE endpoint enforces, so the button a person sees and the rule that actually applies cannot disagree. The client is never asked to decide.
- `idleMinutes` is the configured quiet period. Set `PORTAL_DEVICE_IDLE_MINUTES=0` to remove the rule entirely.

### Remove one of your devices

`DELETE /api/portal/devices/{deviceId}`

Free a licence seat by removing a device that has been idle long enough.

**Auth:** End-user portal cookie (`fa_app_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `deviceId` | path | string | yes | The device document id from `GET /api/portal/devices`. |

**Request**

```bash
curl -X DELETE https://your-domain.example/api/portal/devices/6aaa1b2c3d4e5f6a7b8c9d0e -b cookies.txt
```

**Response**

```json
{ "success": true, "data": { "deleted": true } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `deviceId` is not a 24-character object id. |
| 401 | `UNAUTHORIZED` | No valid portal session. |
| 404 | `NOT_FOUND` | No such device belongs to this account. Also the answer for another user's or another tenant's device. |
| 409 | `DEVICE_STILL_ACTIVE` | The device was active within the idle window; try again once it passes. |

**Notes**

- **The idle rule.** A device must have been inactive for `PORTAL_DEVICE_IDLE_MINUTES` (default 60) before it can be removed. Freeing a seat is a privilege, and with no delay an account could churn through seats at will — or delete the device it is currently using and be signed out mid-request. Requiring a quiet period is also exactly when a person wants this: a device abandoned last week, not the one under their hands. Set the variable to `0` to disable the rule.
- Too recent is refused with `409 DEVICE_STILL_ACTIVE` — its own code, because the remedy is TIME rather than permission. A generic 403 would read as "you are not allowed" and send the user to your support for something that resolves itself.
- Sessions issued on that device are revoked with it, so the holder cannot keep authenticating from a device that no longer exists.
- Scoped to the session's own user and application, so another user's or another tenant's device id simply does not match.

### Sign out

`POST /api/portal/auth/logout`

Revoke this browser's portal session and clear the cookie.

**Auth:** End-user portal cookie (`fa_app_session`)

**Request**

```bash
curl -X POST https://your-domain.example/api/portal/auth/logout -b cookies.txt
```

**Response**

```json
{ "success": true, "data": { "signedOut": true } }
```

**Notes**

- Idempotent: signing out twice, or without a session, is a success.
- Only THIS browser is signed out. Their game clients and any other browsers are untouched — that is what the owner's "revoke sessions" control is for.

## Operator API

Platform-operator only. Manage subscription plans and social sign-in providers. Not for customer use.

| Method | Path | Summary |
| --- | --- | --- |
| `POST` | `/api/admin/auth/login` | Operator sign-in |
| `GET` | `/api/admin/auth/me` | Current operator |
| `POST` | `/api/admin/auth/logout` | Operator sign-out |
| `PATCH` | `/api/admin/customers/{userId}/plan` | Assign a subscription plan |
| `GET` | `/api/admin/auth-methods` | Sign-in method configuration |
| `PATCH` | `/api/admin/auth-methods` | Configure a sign-in method |
| `GET` | `/api/admin/oauth/providers` | List social sign-in providers |
| `PATCH` | `/api/admin/oauth/providers` | Configure a social sign-in provider |

### Operator sign-in

`POST /api/admin/auth/login`

Exchange operator credentials for the `fa_admin_session` cookie.

**Auth:** None (public)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `identifier` | body | string | yes | Operator email or username. |
| `password` | body | string | yes | Operator password. |

**Request**

```bash
curl -X POST https://your-domain.example/api/admin/auth/login \
  -H "Content-Type: application/json" -c admin-cookies.txt \
  -d '{"identifier":"root","password":"RootAdmin1"}'
```

**Response**

```json
{ "success": true, "data": { "id": "6abc…", "email": "root@you.com", "username": "root" } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | Wrong identifier or password. |
| 429 | `RATE_LIMITED` | Too many attempts. |

**Notes**

- Rate limited harder than customer login (5 attempts / 15 min by default), because an operator session can read every tenant's data.
- Errors are generic, so the endpoint cannot enumerate operator accounts.

### Current operator

`GET /api/admin/auth/me`

Return the signed-in operator, or 401.

**Auth:** Operator session cookie (`fa_admin_session`)

**Request**

```bash
curl https://your-domain.example/api/admin/auth/me -b admin-cookies.txt
```

**Response**

```json
{ "success": true, "data": { "id": "6abc…", "email": "root@you.com", "username": "root" } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No operator session. |

### Operator sign-out

`POST /api/admin/auth/logout`

Revoke the operator session. Idempotent.

**Auth:** Operator session cookie (`fa_admin_session`)

**Request**

```bash
curl -X POST https://your-domain.example/api/admin/auth/logout -b admin-cookies.txt
```

**Response**

```json
{ "success": true, "data": { "loggedOut": true } }
```

### Assign a subscription plan

`PATCH /api/admin/customers/{userId}/plan`

Move a customer between Free / Starter / Pro / Unlimited.

**Auth:** Operator session cookie (`fa_admin_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `userId` | path | string | yes | Customer ObjectId. |
| `plan` | body | string | yes | `free`, `starter`, `pro` or `unlimited`. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/admin/customers/6abc…/plan \
  -H "Content-Type: application/json" -b admin-cookies.txt -d '{"plan":"pro"}'
```

**Response**

```json
{
  "success": true,
  "data": {
    "result": { "userId": "6abc…", "plan": "pro", "planLabel": "Pro",
                "changed": true, "overLimit": false, "used": 3, "limit": 20 },
    "plans": [ "…" ]
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `INVALID_PLAN` | `plan` is not one of the four tiers. |
| 404 | `NOT_FOUND` | No such customer. |

**Notes**

- A downgrade NEVER deletes anything. The account simply enters an over-limit state: existing applications keep working, but no new one can be created until the owner deletes something.
- There is no customer-facing equivalent — a customer can never raise their own limit.

### Sign-in method configuration

`GET /api/admin/auth-methods`

Email+password: on/off, registration policy, and the SMTP transport it depends on.

**Auth:** Operator session cookie (`fa_admin_session`)

**Request**

```bash
curl https://your-domain.example/api/admin/auth-methods -b admin-cookies.txt
```

**Response**

```json
{
  "success": true,
  "data": { "methods": [{
    "method": "email_password",
    "enabled": true, "allowRegistration": true,
    "smtpHost": "smtp.example.com", "smtpPort": 587,
    "smtpSecure": "starttls", "smtpUser": "apikey",
    "hasSmtpPassword": true,
    "mailFrom": "no-reply@example.com",
    "mailConfigured": true, "updatedAt": "…"
  }] }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No operator session. |

**Notes**

- The SMTP password is **write-only**: it is never returned here or anywhere else, only `hasSmtpPassword`. Send a blank `smtpPassword` to keep the stored one.
- `mailConfigured` is `true` when a host is stored here **or** `SMTP_HOST` is set in the environment — an env-only deployment has nothing to paste into the panel, so it still counts.
- Disabling the method refuses registration, password sign-in, email verification and password claiming. Existing accounts and existing sessions are untouched: switching off a sign-in method must not lock anyone out of work they have already done.
- `allowRegistration` is a separate switch, because "stop taking new signups but do not lock out existing customers" is a real state that one boolean cannot express.

### Configure a sign-in method

`PATCH /api/admin/auth-methods`

Enable/disable email+password, or set the SMTP host, port, encryption and credentials.

**Auth:** Operator session cookie (`fa_admin_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `method` | body | string | no | Which method. Currently only `email_password`. |
| `enabled` | body | boolean | no | Accept password sign-in at all. Requires a transport to turn ON. |
| `allowRegistration` | body | boolean | no | Accept NEW signups. Turn off to keep sign-in working while refusing new accounts. |
| `smtpHost` | body | string | no | Bare host name — no scheme, port or path. |
| `smtpPort` | body | number | no | 1–65535. Default 587. |
| `smtpSecure` | body | string | no | `starttls` (587), `ssl` (465) or `none` (local relay). |
| `smtpUser` | body | string | no | Relay username. Leave null for an open relay. |
| `smtpPassword` | body | string | no | Write-only. Blank keeps the stored password. |
| `mailFrom` | body | string | no | The From address codes are sent from. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/admin/auth-methods \
  -H "Content-Type: application/json" -b admin-cookies.txt \
  -d '{"method":"email_password",
       "smtpHost":"smtp.example.com","smtpPort":587,
       "smtpSecure":"starttls","smtpUser":"apikey",
       "smtpPassword":"relay-secret",
       "mailFrom":"no-reply@example.com",
       "enabled":true}'
```

**Response**

```json
{ "success": true, "data": { "method": {
    "method": "email_password", "enabled": true,
    "smtpHost": "smtp.example.com", "hasSmtpPassword": true,
    "mailConfigured": true, "…": "…"
} } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Enabling with no transport, or a host that is not a bare host name. |
| 401 | `UNAUTHORIZED` | No operator session. |

**Notes**

- **Enabling requires a transport.** `enabled: true` is refused with `400 VALIDATION_ERROR` unless an SMTP host is stored here or `SMTP_HOST` is set in the environment. This method's defining feature is that it PROVES an address, so enabling it without working mail would leave every new account unable to verify — and a platform-created account unable to claim a password.
- `smtpHost` must be a **bare host name**. A value with a scheme, port, path or embedded credentials is rejected: nodemailer would consume it verbatim, and `smtp://user:pass@evil.host` would turn this panel into a credential-forwarding primitive.
- Credentials take effect on the next send — the transport is rebuilt when the host changes, so no restart is needed.
- Blank `smtpPassword` keeps the stored password, so the toggle can be flipped without re-pasting it.

### List social sign-in providers

`GET /api/admin/oauth/providers`

Configuration for Google, GitHub and Microsoft. Secrets are never returned.

**Auth:** Operator session cookie (`fa_admin_session`)

**Request**

```bash
curl https://your-domain.example/api/admin/oauth/providers -b admin-cookies.txt
```

**Response**

```json
{
  "success": true,
  "data": {
    "providers": [{
      "provider": "google", "label": "Google", "enabled": true,
      "clientId": "…apps.googleusercontent.com", "hasSecret": true,
      "allowCustomerLogin": true, "allowAdminLogin": false,
      "settings": {}, "updatedAt": "…"
    }]
  }
}
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | No operator session. |

### Configure a social sign-in provider

`PATCH /api/admin/oauth/providers`

Enable/disable a provider, set credentials, choose which realms may use it.

**Auth:** Operator session cookie (`fa_admin_session`)

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `provider` | body | string | yes | `google`, `github` or `azure`. |
| `enabled` | body | boolean | no | Master switch. |
| `clientId` | body | string | no | OAuth client id. |
| `clientSecret` | body | string | no | OAuth client secret. Write-only. |
| `allowCustomerLogin` | body | boolean | no | Show the button on customer sign-in. |
| `allowAdminLogin` | body | boolean | no | Show the button on operator sign-in. |
| `settings` | body | object | no | Azure only: `{ "tenant": "common" }`. |

**Request**

```bash
curl -X PATCH https://your-domain.example/api/admin/oauth/providers \
  -H "Content-Type: application/json" -b admin-cookies.txt \
  -d '{"provider":"google","clientId":"…","clientSecret":"…",
       "enabled":true,"allowCustomerLogin":true}'
```

**Response**

```json
{ "success": true, "data": { "provider": { "provider": "google", "enabled": true, "hasSecret": true } } }
```

**Errors**

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Unknown provider, or enabling admin sign-in with no stored secret. |
| 401 | `UNAUTHORIZED` | No operator session. |

**Notes**

- `clientSecret` is write-only: encrypted with AES-256-GCM at rest and never returned. Omit it to keep the stored value.
- Enabling `allowAdminLogin` is refused unless a secret is already stored.
- Admin OAuth NEVER auto-provisions an operator — a provider sign-in must match an existing admin account.

## Error codes

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | The request body or query failed validation. |
| `PASSWORD_UNCHANGED` | 400 | A password change supplied the password already in force. |
| `METHOD_NOT_ALLOWED` | 405 | That HTTP method is not supported on this path. |
| `PAYLOAD_TOO_LARGE` | 413 | The request body exceeded the size limit. |
| `UNAUTHORIZED` | 401 | No session, or the session is missing/expired. |
| `API_KEY_LIMIT_REACHED` | 403 | The account already holds the maximum number of active user API keys (10). |
| `BROWSER_ONLY` | 403 | Accounts can only be registered on the website, never through the API. |
| `SESSION_REQUIRED` | 403 | The action is only allowed from a signed-in browser session, never with an API key. |
| `INVALID_CREDENTIALS` | 401 | Email/username or password is wrong. |
| `SESSION_EXPIRED` | 401 | The session token has passed its expiry. |
| `SESSION_REVOKED` | 401 | The session was revoked by the owner or by logout. |
| `INVALID_APP_SECRET` | 401 | The `appSecret` supplied does not match. |
| `CURRENT_PASSWORD_INCORRECT` | 401 | The `currentPassword` on a self-service change did not match. |
| `EMAIL_NOT_VERIFIED` | 403 | Sign in refused: confirm the emailed code first. |
| `NO_PASSWORD_SET` | 409 | This account has no password (operator- or OAuth-created). `details.providers` names the platforms it is linked to. Request a code to set one. |
| `INVALID_VERIFICATION_CODE` | 400 | The 6-digit code is wrong, or none was ever issued. |
| `VERIFICATION_CODE_EXPIRED` | 400 | The code was correct but has passed its expiry. |
| `TOO_MANY_CODE_ATTEMPTS` | 429 | Too many wrong codes; the code was destroyed. Request a new one. |
| `EMAIL_DELIVERY_FAILED` | 503 | The code could not be sent. Retry shortly. |
| `AUTH_METHOD_DISABLED` | 403 | The email+password sign-in method is switched off on this deployment. |
| `INVALID_API_KEY` | 401 | The `X-Api-Key` is missing, unknown, expired or revoked. |
| `API_KEY_SCOPE_DENIED` | 403 | A valid key used where its scope does not reach (a key on another application, or a user key on /api/keys). |
| `DEVICE_STILL_ACTIVE` | 409 | A portal device cannot be removed yet — it was active too recently. Wait for the idle window to pass; this is a timing answer, not a permission one. |
| `FORBIDDEN` | 403 | Authenticated, but not allowed to do this. |
| `ACCOUNT_BANNED` | 403 | The application user is banned. |
| `ACCOUNT_EXPIRED` | 403 | The application user's expiry has passed. |
| `DEVICE_LIMIT_REACHED` | 403 | The user already has `maxDevices` registered. |
| `DEVICE_MISMATCH` | 403 | The token was issued to a different device. |
| `APP_LIMIT_REACHED` | 403 | The account has no application slots left on its plan. |
| `NOT_FOUND` | 404 | No such resource — or it belongs to another account. |
| `INVALID_APPLICATION` | 404 | The `appId` does not exist. |
| `USER_NOT_FOUND` | 404 | No such application user in this application. |
| `EMAIL_TAKEN` | 409 | That email is already registered. |
| `USERNAME_TAKEN` | 409 | That username already exists in this application. |
| `DUPLICATE` | 409 | A unique value collided (rare; safe to retry). |
| `INVALID_PLAN` | 400 | The requested plan id is not one FastAuth offers. |
| `RATE_LIMITED` | 429 | Too many attempts. Wait for the window to reset. |
| `TOO_MANY_SESSIONS` | 429 | The user already holds `MAX_SESSIONS_PER_USER` live sessions. |
| `INTERNAL_ERROR` | 500 | Unexpected server error. Safe to retry. |
| `SERVICE_UNAVAILABLE` | 503 | The database is unavailable. Retry shortly. |
| `APP_SUSPENDED` | 503 | The owner stopped this application. Retry after starting it again. |
