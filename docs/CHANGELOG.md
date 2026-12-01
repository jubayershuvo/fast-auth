# Changelog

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
