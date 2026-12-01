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
| **API key** `fak_…` | Issued by the server operator (`npm run create-api-key`) | **yes** — backend only |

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

## Managing users from your own backend (API keys)

For automatic licence creation after a purchase, use the **API keys** group with
`X-Api-Key: fak_…`. **Never ship an API key inside a client app.**

```bash
curl -X POST "$BASE/api/keys/applications/$APP_OBJECT_ID/users" \
  -H "Content-Type: application/json" -H "X-Api-Key: $FASTAUTH_API_KEY" \
  -d '{"username":"player123","name":"Player One","password":"Secret123","maxDevices":2,"expiresAt":"lifetime"}'
```

Other operations — ban, extend, reset password, reset devices, revoke sessions,
list devices/sessions/logs, statistics — are listed under *API keys* in
[API.md](API.md). Keys are rate limited (60 requests per 5 minutes by default,
`API_KEY_RATE_LIMIT_*`).

## Regenerating these docs

The endpoint catalogue in `lib/api-docs/` is the single source of truth. After
changing it run:

```bash
npm run docs:generate                              # placeholder base URL
BASE_URL=https://auth.example.com npm run docs:generate
```

This rewrites `docs/API.md` and `docs/openapi.json`.
