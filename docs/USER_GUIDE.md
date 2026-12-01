# FastAuth User Guide

FastAuth lets you sell or hand out access to your software — a game, a desktop
tool, a script — and control **who** can use it, **for how long**, and **on how
many devices**. This guide is for people *using* FastAuth. If you are writing
code that talks to it, read [API.md](API.md) and [INTEGRATION.md](INTEGRATION.md).

- [1. Key ideas in two minutes](#1-key-ideas-in-two-minutes)
- [2. Getting started in five steps](#2-getting-started-in-five-steps)
- [3. Managing your applications](#3-managing-your-applications)
- [4. Managing users (licences)](#4-managing-users-licences)
- [5. Devices and sessions](#5-devices-and-sessions)
- [6. Resellers](#6-resellers)
- [7. What your customers see: the buyer portal](#7-what-your-customers-see-the-buyer-portal)
- [8. Settings and your account](#8-settings-and-your-account)
  - [API keys: connect your own website](#api-keys-connect-your-own-website)
- [9. For platform operators](#9-for-platform-operators)
- [10. Troubleshooting](#10-troubleshooting)
- [11. Glossary](#11-glossary)

---

## 1. Key ideas in two minutes

| Word | Meaning |
| --- | --- |
| **You** | The account holder who signs in to the dashboard. |
| **Application** | One product you protect, e.g. "MyGame". It has its own users, secret and sign-in link. |
| **User** (licence) | One of *your customers* — a username and password that can open your application. |
| **Device** | A computer or phone a user signed in from. Each user has a limit. |
| **Session** | A signed-in period on a device. You can end sessions at any time. |
| **Reseller** | Someone you invite to sell access for you. They only see the users they created. |

There are **two separate worlds**: your dashboard account (you), and the users
inside each application (your customers). They never share passwords or sign-ins.

## 2. Getting started in five steps

1. **Sign in.** Open the site and choose your sign-in method — a social provider
   (Google, Microsoft, GitHub, Facebook, Discord) or email and password, depending
   on what the platform operator enabled. New email accounts must confirm a
   6-digit code sent to their inbox before first use.
2. **Create an application.** Go to **Applications → New application**, give it a
   name (up to 64 characters) and an optional description.
3. **Save your secret.** A dialog titled **“Save your secret now”** shows the
   application secret *once*. Copy it into a password manager. If you lose it you
   can rotate it (see [3.3](#33-rotating-the-secret)), but you cannot read it again.
4. **Add a user.** Open the application → **Users → New application user**. Fill in
   name, username, password, maximum devices and an expiry (see
   [section 4](#4-managing-users-licences)).
5. **Share access.** Right after creating a user (or resetting a password) a sharing panel lets you copy the login link, the username, the password, or **Copy message for buyer** — a ready-made message to send to your customer.

Your plan limits how many applications you may own (Free: 2, Starter: 10,
Pro: 20, Unlimited: no limit). Your plan banner on the Overview page shows how
many you have left.

## 3. Managing your applications

Open **Applications** in the left menu, then pick one. Each application has tabs:
**Overview, Resellers, Users, Devices, Sessions, Logs.**

### 3.1 Overview

Shows live numbers (users, active sessions, bans, recent sign-ins), a
**Buyer login link** you can give customers, and a copy-ready API example.
Your **Application ID** is public and safe to put inside your software. Your
**secret** is private — keep it on your server or inside a build you control.

### 3.2 Stop and start

**Stop application** immediately blocks every sign-in and session refresh for
that application — useful during an incident or an update. **Start application**
turns it back on. Customers see a “suspended” message while it is stopped.

### 3.3 Rotating the secret

Rotate if the secret leaks or an employee leaves. The old secret stops working
at once, so update your software with the new one straight away.

### 3.4 Editing and deleting

Rename or re-describe an application at any time. **Deleting** an application
permanently removes its users, devices, sessions and logs — it cannot be undone.

## 4. Managing users (licences)

### 4.1 Creating a user

| Field | What to enter |
| --- | --- |
| **Full name** | Display name for *your* list (up to 80 characters). |
| **Username** | What the customer types to sign in. Unique inside this application. |
| **Password** | Shown while you type so you can check it. It is stored hashed and is **never shown again** — copy it now. |
| **Maximum devices** | How many devices may be active at once. Choose *Unlimited* for no cap. |
| **Expiration** | A date and time, or *Lifetime*. The account is refused once the date passes. |
| **Notes** | Private remark, up to 500 characters (order number, Discord name…). |

### 4.2 Actions on a user

Open a user to find these buttons.

| Action | What it does |
| --- | --- |
| **Extend** | Adds days (1–3650) either from *now* or from the *previous* expiry, or sets *Lifetime*. |
| **Ban / Unban** | Ban blocks sign-in and, by default, ends current sessions. |
| **Reset password** | Generates a new password shown once (“New password — copy it now”). Existing sessions are ended. |
| **Reset devices** | Forgets all registered devices so the customer can use fresh ones. |
| **Revoke sessions** | Signs the user out everywhere without changing anything else. |
| **Change device limit** | Raise or lower how many devices the user may use. |
| **Share access** | After create or reset: copy login link, username, password, or a ready-made message. |
| **Delete** | Removes the user and their devices and sessions. |

### 4.3 Finding users

Use the search box on the **Users** tab. Lists are paged 25 at a time.

## 5. Devices and sessions

- **First sign-in on a device** registers it and uses one seat.
- **Signing in again on the same device** does not use another seat.
- When every seat is used, a new device is refused with *device limit reached*.
  Free a seat by removing a device on the **Devices** tab or the user's device
  page, or by using **Reset devices**.
- You may rename a device (for example “Work laptop”) to recognise it.
- The **Sessions** tab lists who is signed in right now (read-only). To end someone's sessions, open the user and use **Revoke sessions**.
- The **Logs** tab is an audit trail of sign-ins, failures, bans, extensions and
  more. Failed attempts are recorded too.

## 6. Resellers

A reseller can create and manage **only the users they created**. They cannot
see your other users, create applications, read the secret, or view sessions
and logs.

**Invite one:** application → **Resellers → Invite a reseller**, enter their
email. If the platform has email set up they receive a link; otherwise the
dialog shows **“Invitation created”** with a link to copy (**Copy invitation
link**). Invitations expire after 7 days by default.

**Manage them:** you can **suspend** (and **reinstate**) or **remove** a reseller,
or withdraw a pending invitation. Removing a reseller keeps their customers and
hands them to you.

**If you are the reseller:** accept the invite link while signed in with the
invited email address, then open the shared application from **Dashboard →
Shared with you**.

> Facebook does not confirm email ownership, so it cannot be used to accept an
> invitation. Use Google, Microsoft, GitHub or Discord for that.

## 7. What your customers see: the buyer portal

Each application has its own link: **`/app/<applicationId>/login`**. Your
customer needs only the username and password you gave them — never the secret.

After signing in they can:

- see **when their access expires**;
- change their **display name** and **password**;
- see their **devices** and remove one that has been idle long enough
  (60 minutes by default, set by the operator);
- find **your contact details** (you edit these in **Settings**), or their
  reseller's details if a reseller created the account.

Signing in to the portal does not use a device seat.

## 8. Settings and your account

**Settings** lets you:

- edit your **name** and the **contact links** customers see when they need help;
- create and revoke **API keys** (below);
- see how you **sign in** and your **active sessions**;
- change your password (email accounts only).

Forgot your password? Use **Forgot password** on the sign-in page. A 6-digit
code is emailed to you; entering it lets you choose a new password and signs
out your other sessions. If you registered with a social provider and never set
a password, use **Set password** to add one.

### API keys: connect your own website

An **API key** lets your own website or server manage your **applications and their
users** — create applications, add and extend users, ban them, invite resellers —
without anyone clicking. It works for the applications you own and the ones you resell. For example: a customer pays on your shop, your site calls the
API, and their licence is created automatically.

**Create one:** **Settings → API keys → New API key.** Give it a name (for example
“my-website”), choose an expiry or *Never expires*, then **Create key**. The key
appears **once** in a dialog titled **“Save your API key now”** — copy it into your
server's secrets. You can hold up to 10 active keys.

**What it can do:** exactly what you can do. In applications you **own** it has full
control; in applications you **resell** it can only create users and manage the
users you created. It can *not* register accounts, edit your profile, create or
revoke keys, change your password or sign-in method, or accept invitations —
those always happen here on the website.

**Stay safe:**

- Keep the key on a **server**. Never paste it into website JavaScript, an app or a game — anyone could copy it.
- Use one key per website or service, so you can revoke one without breaking the rest.
- Lost it, or think it leaked? **Revoke** it in the same list — it stops working immediately — and create a new one.
- The list shows when each key was last used; revoke any you do not recognise.

Developers: see [INTEGRATION.md](INTEGRATION.md) for code and [API.md](API.md) for every endpoint.

## 9. For platform operators

The operator console lives at **/admin** and is separate from customer
dashboards.

- **Customers, Applications, App users, Devices, Sessions, Logs** — platform-wide
  views for support and abuse handling.
- **Plans** — change a customer's plan from the Customers page.
- **Sign-in & email** (`/admin/settings/auth-methods`) — switch email+password
  and registration on or off, configure SMTP, and set up each social provider
  (client id and secret). Values saved here win over environment variables and
  are encrypted at rest.
- **First sign-in:** either list your address in `ADMIN_EMAILS` (the first verified
  social sign-in with that address creates the operator account), or run
  `npm run create-admin` on the server and sign in at `/admin/login` with the
  printed password.

## 10. Troubleshooting

| What you see | Likely cause and fix |
| --- | --- |
| Customer: *Account expired* | Use **Extend** on the user. |
| Customer: *Device limit reached* | Remove an old device, **Reset devices**, or raise the limit. |
| Customer: *Account banned* | **Unban** the user. |
| Customer: *Too many sessions* | They hold 20 live sessions; **Revoke sessions**. |
| Customer: *Too many attempts* | Rate limit; wait about 5 minutes. |
| Everyone is refused with “suspended” | The application is stopped — **Start application**. |
| API call returns `INVALID_API_KEY` | The key is wrong, expired or revoked. Create a new one in **Settings → API keys**. |
| API call returns `404` for an application you can see | A reseller key cannot reach owner-only things; use the owner's key. |
| “Invalid app secret” | The secret in your software is old; rotate and update, or paste the current one. |
| No sign-in code email | Ask for a new code; check spam; confirm SMTP in **/admin → Sign-in & email**. |
| Reseller cannot accept invitation | Sign in with the *same email* the invite was sent to, using a provider other than Facebook. |
| “Application limit reached” | Delete an unused application or ask the operator for a bigger plan. |

## 11. Glossary

- **Application ID** — public identifier, looks like `fa_AbCdEfGhIjKlMnOp`.
- **Application secret** — private value starting with `fas_`; optional second factor in the API.
- **API key** — `fak_…` credential that lets your own website or server act as your account (see [API keys](#api-keys-connect-your-own-website)). Created in Settings, shown once.
- **Operator-issued key** — a separate platform- or application-scoped key made by the server operator with `npm run create-api-key`; most customers never need one.
- **Session token** — what your software receives after a successful sign-in.
- **HWID / device id** — a stable identifier your software generates per installation.
