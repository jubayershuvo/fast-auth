# Changelog

## User API keys

### Added
- **User API keys** (`scope: "user"`): create in **Settings → API keys**, use as
  `X-Api-Key` on `/api/dashboard/*` to manage the whole account from your own
  website — profile, owned and reseller applications, end users, devices, sessions,
  logs, resellers and invitations — with exactly the account's permissions.
- `GET /api/dashboard/account` (read-only), `GET/POST /api/dashboard/api-keys`,
  `DELETE /api/dashboard/api-keys/{keyId}`; reseller and invitation endpoints documented.
- Error codes `API_KEY_LIMIT_REACHED`, `SESSION_REQUIRED` and `BROWSER_ONLY`.
- Docs: Account API section in `/docs`, `docs/API.md`, `docs/openapi.json`
  (`userKeyAuth`), `docs/INTEGRATION.md`, `docs/USER_GUIDE.md`.

### Security notes
- Key management and password change are **browser-session only**, so a leaked key
  cannot mint a replacement or take over the account.
- User keys are refused on `/api/keys/*` (previously an unpinned key would have been
  treated like a platform key — `requireKeyedApplication` now rejects the `user` scope).
- Creating user keys over HTTP intentionally departs from "operator keys are CLI-only":
  that rule still holds for platform and app keys.

### Changed
- **Account API scope narrowed to apps + app-users** (owned and reseller). No profile
  editing (`PATCH /api/dashboard/account` removed; `GET` stays as a read-only probe),
  and reseller invitations are browser-only.
- **No registration through the API:** sign-up endpoints return `403 BROWSER_ONLY` to
  scripts and API clients; the operator endpoint `POST /api/keys/customers` and its
  helper/schema were removed; registration endpoints are no longer documented.
- API-key rate limiting now counts **failed** lookups only (as its comment always
  intended); a busy valid integration no longer exhausts it.
- `/api/auth/change-password` is explicitly session-only.
- The reseller-invite route uses the key-aware guard instead of reading the cookie directly.
- "Dashboard API" is now "Account API" (anchor `#account-api`).

## Documentation and cleanup release

### Added
- `docs/USER_GUIDE.md` — task-oriented guide for owners, resellers, buyers and operators.
- `docs/INTEGRATION.md` — developer walkthrough with curl, JavaScript and Python.
- `docs/API.md` and `docs/openapi.json` — generated from `lib/api-docs/`
  (`npm run docs:generate`, script in `scripts/generate-api-docs.mjs`).
- `.editorconfig` and `.gitattributes` to keep line endings LF.

### Changed
- README rewritten: it still described the removed all-password model, a truncated
  bcrypt note and conflicting operator-creation instructions. It now matches the code.
- All text sources normalised from mixed CRLF/LF to LF.
- `.env.example`: removed a duplicated "Sessions" block and documented
  `APP_SESSION_MAX_LIFETIME_DAYS`, `MAX_SESSIONS_PER_USER` and `API_KEY_RATE_LIMIT_*`.
- API reference text now points the buyer portal at `/app/<appId>/login` (it said `/portal` and `/apps/…`).

### Removed (dead code, no references)
- `app/apps/**` — stale duplicate of `app/app/**`; `next.config.ts` already redirects `/apps/*`.
- `components/dashboard/profile-name-form.tsx` — unused.
- `lib/models.ts` — unused barrel file.
- `models/ResellerInvite.ts` — superseded by `AppMember`, unused.
- `CHANGES.md` — folded into this file (its content is below).

## Earlier: admin / reseller update
- **Roles:** application owners and resellers (invited by email; manage only users they created), enforced in `lib/access.ts`.
- **Buyer portal** moved to `/app/<appId>/…`; shows "Your reseller" or "Your provider".
- **Social sign-in** (Google, Azure, GitHub, Facebook, Discord) alongside optional email + password.
- **Sharing:** copy login link, username, password or a ready message after create / reset.
- `deviceName` added to curl examples.
- Redesigned UI tokens, shell, landing, sign-in, invite and settings.
- No data migration: existing end users count as created by the owner (`createdById` missing).
- Facebook cannot accept reseller invitations or operator sign-in (no verified-email claim).
- Removing a reseller hands their customers to the owner.
