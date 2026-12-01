# FastAuth

A multi-tenant authentication and licence-management platform. Customers sign in
to a dashboard, create **applications**, and manage each application's end users —
with expirations, bans, device limits, revocable sessions, resellers and a full
audit trail — through the web UI or a REST API.

Built with Next.js 16 (App Router), TypeScript, MongoDB/Mongoose, Tailwind CSS v4
and Lucide icons.

## Documentation

| Document | Audience |
| --- | --- |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Owners, resellers and operators using the web interface |
| [docs/INTEGRATION.md](docs/INTEGRATION.md) | Developers wiring FastAuth into a game or app (curl / JS / Python) |
| [docs/API.md](docs/API.md) | Complete API reference (generated) |
| [docs/openapi.json](docs/openapi.json) | OpenAPI 3.1 spec for Postman, Swagger, codegen (generated) |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | What changed and when |

A live copy of the API reference runs at `/docs` and `/docs/openapi.json` on any deployment.

## Quick start

```bash
npm install
cp .env.example .env.local      # then edit (MONGODB_URI and SESSION_SECRET are required)
npm run dev                     # http://localhost:3000
```

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create your first operator (needed to open `/admin`) in one of two ways:

- set `ADMIN_EMAILS=you@example.com` and sign in with a social provider that verifies that address; or
- run `npm run create-admin` and use the printed password at `/admin/login`.

### Environment variables

See [`.env.example`](.env.example) for the full, commented list. The essentials:

| Variable | Required | Default / notes |
| --- | --- | --- |
| `MONGODB_URI` | yes | Local `mongodb://127.0.0.1:27017/fast-auth` or an Atlas URI |
| `SESSION_SECRET` | yes | 32+ chars; refused in production if weak. Also derives the key that encrypts provider secrets |
| `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_APP_NAME` | no | Public origin and branding |
| `COOKIE_SECURE` | no | `true` in production, `false` locally |
| `DASHBOARD_SESSION_TTL_DAYS` | no | `7` |
| `ADMIN_SESSION_TTL_HOURS` | no | `8` |
| `APP_SESSION_TTL_DAYS` | no | `30` |
| `APP_SESSION_MAX_LIFETIME_DAYS` | no | `90` — ceiling for renewed end-user sessions |
| `MAX_SESSIONS_PER_USER` | no | `20` |
| `LOGIN_RATE_LIMIT_*`, `DASHBOARD_LOGIN_RATE_LIMIT_*`, `ADMIN_LOGIN_RATE_LIMIT_*`, `API_KEY_RATE_LIMIT_*` | no | `…_MAX` and `…_WINDOW_SECONDS` pairs (API keys: failed attempts per IP) |
| `SMTP_*`, `MAIL_FROM` | no | Email codes and invitations; without SMTP codes print to the server console |
| `ADMIN_EMAILS` | no | Comma-separated operator allow-list for social sign-in |
| `INVITE_TTL_DAYS` | no | `7` |
| `PORTAL_DEVICE_IDLE_MINUTES` | no | `60`; `0` disables the idle rule |
| `GOOGLE_*`, `AZURE_*`, `GITHUB_*`, `FACEBOOK_*`, `DISCORD_*` | no | Fallback for provider credentials; the admin panel wins |

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop, production build, serve |
| `npm run lint` | ESLint |
| `npm run docs:generate` | Rebuild `docs/API.md` and `docs/openapi.json` from `lib/api-docs/` |
| `npm run create-admin`, `create-api-key` | Operator tooling (`scripts/`) |
| `npm run verify`, `audit:docs` | End-to-end suite and docs drift check (`scripts/`) |

> `create-admin`, `create-api-key`, `verify` and `audit:docs` live in `scripts/`
> in the full repository; they were not part of the archive this refactor was
> made from, so they were left untouched.

## User API keys

Account holders create keys in **Settings → API keys** (max 10 active, optional
expiry, plaintext shown once, SHA-256 hash stored). A key acts *as the account*:
`requireActor()` / `requireDashboardUser()` accept the session cookie first and
fall back to `X-Api-Key` (`lib/user-api-keys.ts`), so every existing owner /
reseller check applies unchanged and a key never widens access.

- Reaches only `/api/dashboard/*`. `proxy.ts` lets a request carrying `X-Api-Key`
  past the cookie gate for that prefix only; handlers still validate against MongoDB.
- Manages applications and app-users only (owned + reseller). It cannot mint, list or
  revoke keys, edit the profile, change the password or sign-in methods, or answer
  invitations (`requireSessionActor()` — browser session only, `403 SESSION_REQUIRED`).
- **No registration through the API.** `/api/auth/register`, `verify-email` and
  `resend-verification` reject non-browser requests (`403 BROWSER_ONLY`,
  `lib/browser-only.ts`), and `POST /api/keys/customers` was removed.
- Refused on `/api/keys/*` and `/api/admin/*` (`API_KEY_SCOPE_DENIED`).
- Rate limit: failed lookups per IP (`API_KEY_RATE_LIMIT_*`); valid keys are not throttled by it.

See [docs/INTEGRATION.md](docs/INTEGRATION.md#manage-your-whole-account-from-your-website-user-api-keys).

## Architecture

Five credentials in four identity spaces, never mixed:

| Realm | Model | Authenticates with | Sees |
| --- | --- | --- | --- |
| Dashboard account | `User` | httpOnly `fa_session` cookie (social sign-in, or email + password if the operator leaves it on) | Applications they own, or share as a reseller |
| End user (buyer) | `AppUser` | `Authorization: Bearer <token>` (API) or `fa_app_session` cookie (portal) | Their own licence |
| Operator | `AdminUser` | `fa_admin_session` cookie | Every tenant |
| Your website / server | `ApiKey` (scope `user`) | `X-Api-Key: fak_…` on `/api/dashboard/*` | Exactly what the account behind the key can see and do |
| Operator automation | `ApiKey` (scope `platform` / `app`) | `X-Api-Key: fak_…` on `/api/keys/*` | All applications, or one |

```
User (owner) ─1:N─> Application ─1:N─> AppUser ─1:N─> Device
                         ├─1:N─> Session
                         ├─1:N─> AuthLog
                         └─1:N─> AppMember (resellers)
```

### The authorisation invariant

```
signed-in account  (lib/session.ts → cookie → database row)
  → owns the application, or holds an active reseller membership   (lib/access.ts)
    → appUser.applicationId === application._id
       [reseller: and appUser.createdById === that reseller]
```

Ids in URLs or bodies are only used to *look up* rows; identity always comes from
the server-side session. A missing and a forbidden resource are both `404`, so ids
cannot be probed.

### Two layers of protection

- **`proxy.ts`** (Next.js 16's replacement for `middleware.ts`) — optimistic: only
  checks that a cookie exists, never touches the database.
- **Data-access layer** — authoritative: every page and route re-verifies the
  cookie against MongoDB.

### Cryptography

| Secret | Storage |
| --- | --- |
| Passwords (dashboard and end users) | bcrypt, cost 12 |
| Session tokens, application secrets, API keys | SHA-256 salted with `SESSION_SECRET` (256-bit random inputs) |
| OAuth client secrets | AES-256-GCM, key derived from `SESSION_SECRET` |

### Social sign-in

Google, Microsoft (Azure), GitHub, Facebook and Discord, configured in
`/admin/settings/auth-methods`. PKCE (S256), single-use sealed `state`, provider
endpoints hard-coded (no SSRF), and accounts are auto-linked by email only when the
provider asserts the address is verified. Redirect URIs to register:

```
<APP_URL>/api/auth/oauth/<provider>/callback     # customers
<APP_URL>/api/admin/oauth/<provider>/callback    # operators
```

### Behaviour worth knowing

- **Expiry** is an absolute `Date` (`null` = never). *Extend* anchors either on
  *now* or on the *previous* expiry.
- **Device limits** are seat control, not tamper-proof DRM: `deviceId` is supplied
  by the client. A unique index on `{applicationId, userId, deviceId}` prevents two
  concurrent logins from overshooting the limit.
- **End-user credentials** are unconstrained apart from non-empty and bcrypt's
  72-byte limit; dashboard accounts keep the strict password policy.
- **Plans** cap applications per account (Free 2 · Starter 10 · Pro 20 · Unlimited),
  enforced server-side; downgrades never delete data.
- **Audit logs** keep identifiers and outcomes, never passwords or tokens, and
  survive deletion of the user.
- **MongoDB**: indexes are created from the schemas. A replica set is optional;
  cascade deletes use a transaction when available.

## Project layout

```
app/
  (auth)/            sign-in, register, forgot/set password
  dashboard/         owner & reseller UI (applications, users, devices, sessions, logs, settings)
  admin/             operator console (login + (panel)/…)
  app/[appId]/       buyer portal: /app/<appId>/login and /dashboard
  invite/[token]/    reseller invitation landing
  docs/              live API reference + openapi.json
  api/
    v1/auth/         public end-user API (bearer)
    keys/            operator-issued key API (X-Api-Key, platform/app scope)
    dashboard/       Account API: cookie session OR a user API key
    portal/          buyer-portal API
    auth/ admin/     dashboard sign-in, OAuth, operator API
models/              Mongoose schemas
lib/                 all business logic and authorisation (routes stay thin)
  api-docs/          typed endpoint catalogue → /docs, openapi.json, docs/API.md
components/          ui · auth · admin · dashboard · portal · docs · landing
docs/                user guide, integration guide, generated API reference
scripts/             generate-api-docs.mjs (+ operator/verify scripts in the full repo)
proxy.ts             optimistic auth gate for every cookie namespace
```

Route handlers validate, call a service in `lib/`, and return the envelope
`{ success, data }` / `{ success: false, error, message }`.
