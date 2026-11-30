# FastAuth — admin / reseller update

Copy the files in this zip over your project (same paths), then run
`bash delete-removed.sh` from the project root to remove the files that no
longer exist. No new npm packages are required.

## 1. Provider credentials
Manage them in the admin panel as before (**/admin → Sign-in & email**): credentials saved there win.
Environment variables are an optional fallback and the way to bootstrap the FIRST operator sign-in
(there is no password login any more). Only providers with both id and secret appear:

    GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
    AZURE_CLIENT_ID / AZURE_CLIENT_SECRET / AZURE_TENANT_ID   (alias MICROSOFT_*)
    GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET
    FACEBOOK_CLIENT_ID / FACEBOOK_CLIENT_SECRET               (alias FACEBOOK_APP_ID/SECRET)
    DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET
    ADMIN_EMAILS=you@example.com        # who may sign in at /admin (first verified sign-in creates the operator)
    INVITE_TTL_DAYS=7                   # optional

Redirect URIs to register: `<APP_URL>/api/auth/oauth/<provider>/callback` and
`<APP_URL>/api/admin/oauth/<provider>/callback`.
Invitation emails use the existing SMTP_* settings; without SMTP the invite link is shown to copy.

## 2. What changed
* **Roles**: Admin (owns apps, manages ALL users) and Reseller (invited by email; creates and
  manages ONLY the end users they created). Enforced server-side in `lib/access.ts`; every
  user/device route re-checks the scope (`createdById`). Resellers cannot create apps, rotate
  secrets, or see sessions/logs. Operator console gets a Resellers page (+ invite on behalf of an Admin).
* **Buyer portal** moved to `/app/<appId>/login` and `/app/<appId>/dashboard` (`/apps/...` redirects).
  Shows "Your reseller" or, for Admin-created accounts, "Your provider" (contact card edited in Settings).
* **Social-only dashboard/operator sign-in** (Google, Azure, GitHub, Facebook, Discord); email+password,
  register, forgot/set/change password and verification routes, pages and docs entries removed.
* **Copy for sharing**: after create / reset password: copy login link, username, password, or a ready
  message; per-row copy username / link; "Buyer login link" card on each app; "Share access" on each user.
* **`deviceName`** added to the curl examples (dashboard quick start + public docs). The API already accepted it.
* **Redesign**: new design tokens/components (`globals.css`), sidebar shell, landing, sign-in, invite,
  settings, reseller screens, buyer portal.

## 3. Data migration
None. Existing users are Admins; existing end users count as created by the Admin
(`createdById` missing = Admin). Stored password hashes are simply no longer used.

## 4. Notes
* Facebook does not state that an email is verified, so it cannot accept a reseller invitation or
  sign in an operator; it works for normal Admin sign-up.
* Removing a reseller keeps their customers and hands them to the Admin.
* `scripts/` was not in the uploaded zip; `npm run verify` and `create-admin` were not touched, and
  the verify suite will need updating for the removed password endpoints.
