# FastAuth Integration Guide (developers)

A practical walkthrough for adding FastAuth to your game, desktop app or
backend. The full endpoint list is in [API.md](API.md); an OpenAPI 3.1 file is in
[openapi.json](openapi.json) (also served live at `/docs/openapi.json`).

## What you need

| Item | Where to get it | Secret? |
| --- | --- | --- |
| **Base URL** | Your deployment, e.g. `https://auth.example.com` | no |
| **Application ID** `fa_…` | Dashboard → application → Overview | no (safe in client code) |
| **Application secret** `fas_…` | Shown once when the application is created or rotated | **yes** |
| **User API key** `fak_…` | Settings → API keys in the dashboard | **yes** — server only |

## The login flow

```
client ──login(username, password, deviceId)──▶ FastAuth
client ◀── sessionToken + expiresAt ───────────
client ──validate / refresh (Bearer token)────▶ FastAuth   (during use)
client ──logout──────────────────────────────▶ FastAuth
```

1. Generate a **stable device id** once per installation (8–128 characters from
   `A–Z a–z 0–9 . _ : -`) and store it. The same machine must always send the same id.
2. `POST /api/v1/auth/login` with header `X-App-Id` and a JSON body.
3. Keep the returned `sessionToken` (it is shown **only once**) and its `expiresAt`.
4. Send `Authorization: Bearer <sessionToken>` and `X-App-Id` on later calls.
5. Call `refresh` shortly before `expiresAt`; call `logout` when finished.

### curl

```bash
curl -X POST "$BASE/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -H "X-App-Id: $APP_ID" \
  -d '{"username":"player123","password":"Secret123","deviceId":"device-8f2a91c4","deviceName":"Alice PC"}'
```

### JavaScript / TypeScript

```ts
const BASE = "https://auth.example.com";
const APP_ID = "fa_AbCdEfGhIjKlMnOp";

type Envelope<T> =
  | { success: true; data: T }
  | { success: false; error: string; message: string };

async function call<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-App-Id": APP_ID,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = (await res.json()) as Envelope<T>;
  if (!body.success) throw Object.assign(new Error(body.message), { code: body.error, status: res.status });
  return body.data;
}

export async function login(username: string, password: string, deviceId: string) {
  return call<{ sessionToken: string; expiresAt: string }>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password, deviceId }),
  });
}

export const validate = (token: string, deviceId: string) =>
  call(`/api/v1/auth/validate?deviceId=${encodeURIComponent(deviceId)}`, {}, token);
```

### Python

```python
import requests

BASE, APP_ID = "https://auth.example.com", "fa_AbCdEfGhIjKlMnOp"

def login(username, password, device_id):
    r = requests.post(f"{BASE}/api/v1/auth/login",
                      headers={"X-App-Id": APP_ID},
                      json={"username": username, "password": password, "deviceId": device_id},
                      timeout=10)
    body = r.json()
    if not body["success"]:
        raise RuntimeError(f'{body["error"]}: {body["message"]}')
    return body["data"]["sessionToken"]

def validate(token, device_id):
    r = requests.get(f"{BASE}/api/v1/auth/validate",
                     params={"deviceId": device_id},
                     headers={"X-App-Id": APP_ID, "Authorization": f"Bearer {token}"},
                     timeout=10)
    return r.ok
```

## Handling errors

Every failure is `{ "success": false, "error": CODE, "message": "…" }`. Branch on
`error`, never on `message`. The ones a client must handle:

| Code | HTTP | What to do |
| --- | --- | --- |
| `INVALID_CREDENTIALS` | 401 | Show “wrong username or password”. |
| `ACCOUNT_EXPIRED` | 403 | Tell the user to renew. |
| `ACCOUNT_BANNED` | 403 | Block access. |
| `DEVICE_LIMIT_REACHED` | 403 | Ask the user to free a device in the buyer portal. |
| `SESSION_EXPIRED` / `SESSION_REVOKED` | 401 | Discard the token and sign in again. |
| `DEVICE_MISMATCH` | 403 | The token belongs to another machine; sign in again. |
| `RATE_LIMITED` | 429 | Back off (default window 5 minutes). |
| `TOO_MANY_SESSIONS` | 429 | Call `sessions/revoke-others`, or sign out elsewhere. |
| `APP_SUSPENDED` / `SERVICE_UNAVAILABLE` / `INTERNAL_ERROR` | 5xx | Retry with backoff. |

The complete table is at the end of [API.md](API.md#error-codes).

## Best practices

- **Validate on the server side of your product** wherever you can; a client-only
  check can be patched out of a desktop binary.
- Send `appSecret` from builds you control as a second factor, and **rotate** it if
  it leaks (the old one stops working instantly).
- Never log or persist passwords. Store the session token in the OS keychain.
- Always send `deviceId` to `validate` so a copied token fails on another machine.
- Treat `success: false` as authoritative — failures are never `200`.

## Manage your whole account from your website (user API keys)

A **user API key** lets your own server manage your **applications** and their
**end users** — both the applications you own and the ones you resell — with exactly
the permissions you have in the dashboard.

> **Accounts are never registered through the API.** Signing up, editing your profile,
> changing your password, accepting reseller invitations and creating or revoking API
> keys all happen on the website (`403 BROWSER_ONLY` / `403 SESSION_REQUIRED` if tried
> from a script). The API manages apps and app-users only.

### 1. Create a key

Sign in → **Settings → API keys → New API key**. Name it after where it is used,
optionally set an expiry, and copy the key straight away: it is shown **once**.
You can hold up to 10 active keys and revoke any of them instantly.

> Keep the key on your **server** (environment variable or secrets manager).
> Anyone who has it can act as you. Never put it in browser JavaScript, a mobile
> app or a game client — those should use the end-user flow above.

### 2. Make your first call

```bash
export BASE=https://auth.example.com
export FASTAUTH_USER_KEY=fak_xxxxxxxx

curl "$BASE/api/dashboard/account" -H "X-Api-Key: $FASTAUTH_USER_KEY"
```

You get who the key acts as, your plan usage and how many applications you own and resell (read-only).
`401 INVALID_API_KEY` means the key is wrong, expired or revoked.

### 3. What a key can reach

| Your role in the application | What the key may do there |
| --- | --- |
| **Owner** | Everything: edit, stop/start, rotate the secret, delete, manage resellers, all end users, devices, sessions, logs |
| **Reseller** (invited by an owner) | Read the application, create end users, and manage **only the users you created** |
| Neither | `404` — the application looks like it does not exist |

It works on `/api/dashboard/*` only. It is refused on `/api/keys/*` and
`/api/admin/*`, and it can **not** create or revoke keys, edit your profile, change
your password or sign-in methods, or accept invitations (those need a signed-in
browser: `403 SESSION_REQUIRED`).

### 4. Typical workflow

```text
GET    /api/dashboard/applications                              list what you own and resell
POST   /api/dashboard/applications                              create an application (returns appSecret once)
POST   /api/dashboard/applications/{appId}/users                create an end user (a licence)
POST   /api/dashboard/applications/{appId}/users/{userId}/extend      add time
POST   /api/dashboard/applications/{appId}/users/{userId}/ban         block
POST   /api/dashboard/applications/{appId}/users/{userId}/reset-devices
GET    /api/dashboard/applications/{appId}/users?search=ada     find users
```

Note `{appId}` here is the application's **ObjectId** (the `id` field), not the
public `fa_…` value.

### JavaScript (Node 18+ / any server runtime)

```ts
const BASE = process.env.FASTAUTH_URL!;      // https://auth.example.com
const KEY = process.env.FASTAUTH_USER_KEY!;  // fak_…  — server side only

async function fa<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Api-Key": KEY, ...init.headers },
  });
  const body = await res.json();
  if (!body.success) throw Object.assign(new Error(body.message), { code: body.error, status: res.status });
  return body.data as T;
}

// Sell a 30-day licence after a payment webhook:
const app = (await fa<{ applications: { id: string; name: string }[] }>("/api/dashboard/applications"))
  .applications.find((a) => a.name === "MyGame")!;

const user = await fa<{ id: string }>(`/api/dashboard/applications/${app.id}/users`, {
  method: "POST",
  body: JSON.stringify({
    name: "Player One", username: "player123", password: "S3cret-pass",
    maxDevices: 2, expiresAt: new Date(Date.now() + 30 * 864e5).toISOString(),
  }),
});

// Renewal later:
await fa(`/api/dashboard/applications/${app.id}/users/${user.id}/extend`, {
  method: "POST", body: JSON.stringify({ days: 30, from: "previous" }),
});
```

### Python

```python
import os, requests

BASE = os.environ["FASTAUTH_URL"]
HEADERS = {"X-Api-Key": os.environ["FASTAUTH_USER_KEY"]}

def fa(method, path, **kw):
    r = requests.request(method, BASE + path, headers=HEADERS, timeout=15, **kw)
    body = r.json()
    if not body["success"]:
        raise RuntimeError(f'{body["error"]}: {body["message"]}')
    return body["data"]

apps = fa("GET", "/api/dashboard/applications")
print([a["name"] for a in apps["applications"]], "| resold:", [a["name"] for a in apps["shared"]])
```

Check the exact request fields (`extend`, `users`, filters, paging) in the
[Account API](API.md#account-api) reference — the examples above show the shape,
the reference is authoritative.

### Errors specific to keys

| Code | HTTP | Meaning |
| --- | --- | --- |
| `INVALID_API_KEY` | 401 | Missing, unknown, expired or revoked key |
| `NOT_FOUND` | 404 | Not your application/user, or it does not exist (also what a reseller gets for owner-only resources) |
| `API_KEY_SCOPE_DENIED` | 403 | A user key used on `/api/keys/*` |
| `SESSION_REQUIRED` | 403 | Key used on an action that needs a browser session |
| `BROWSER_ONLY` | 403 | Tried to register an account from a script — sign-up is website-only |
| `API_KEY_LIMIT_REACHED` | 403 | 10 active keys already (browser only) |
| `APP_LIMIT_REACHED` | 403 | Your plan has no free application slot |
| `RATE_LIMITED` | 429 | Too many *invalid* key attempts from one IP (60 per 5 minutes by default) |

### Operator-issued keys (`/api/keys/*`)

Separate from user keys: platform and app-scoped keys are minted on the server
with `npm run create-api-key` and let a platform operator manage applications
*across* customers (they cannot create accounts either). Most websites want a **user key** above instead.

## Regenerating these docs

The endpoint catalogue in `lib/api-docs/` is the single source of truth. After
changing it run:

```bash
npm run docs:generate                              # placeholder base URL
BASE_URL=https://auth.example.com npm run docs:generate
```

This rewrites `docs/API.md` and `docs/openapi.json`.
