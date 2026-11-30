/**
 * The contact channels a seller (app owner or reseller) can publish to their
 * customers. ONE list drives the database schema, validation, the settings form
 * and the buyer's contact card, so a channel is added in exactly one place.
 *
 * Isomorphic: no server-only imports (used by client components too).
 *
 * `href` turns what the seller typed (a number, a @handle, a bare URL) into a
 * link, or null when it can't be done safely. Only https:, mailto: and tel:
 * URLs are ever produced: a `javascript:` value typed by a seller can never
 * become a clickable link.
 */

export type ContactKey =
  | "email"
  | "phone"
  | "whatsapp"
  | "telegram"
  | "messenger"
  | "facebook"
  | "instagram"
  | "discord"
  | "imo"
  | "viber"
  | "signal"
  | "x"
  | "youtube"
  | "website";

export type ContactField = {
  key: ContactKey;
  label: string;
  placeholder: string;
  max: number;
  href: (value: string) => string | null;
};

const isUrl = (v: string) => /^https?:\/\//i.test(v);
const digits = (v: string) => v.replace(/\D/g, "");
const handle = (v: string) => v.replace(/^@/, "").trim();

/** `https://host/path` from a URL or from a bare handle. */
function social(base: string) {
  return (value: string): string | null => {
    const v = value.trim();
    if (!v) return null;
    if (isUrl(v)) return v;
    const h = handle(v);
    return /^[\w.\-]+$/.test(h) ? `${base}${h}` : null;
  };
}

export const CONTACT_FIELDS: ContactField[] = [
  {
    key: "email",
    label: "Contact email",
    placeholder: "support@example.com (defaults to your sign-in email)",
    max: 120,
    href: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? `mailto:${v.trim()}` : null),
  },
  {
    key: "phone",
    label: "Phone",
    placeholder: "+880 1XXX-XXXXXX",
    max: 40,
    href: (v) => (digits(v) ? `tel:${v.replace(/[^\d+]/g, "")}` : null),
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    placeholder: "+880 1XXX-XXXXXX or wa.me link",
    max: 80,
    href: (v) => (isUrl(v.trim()) ? v.trim() : digits(v) ? `https://wa.me/${digits(v)}` : null),
  },
  { key: "telegram", label: "Telegram", placeholder: "@username or t.me link", max: 80, href: social("https://t.me/") },
  { key: "messenger", label: "Messenger", placeholder: "m.me link or Facebook username", max: 120, href: social("https://m.me/") },
  { key: "facebook", label: "Facebook", placeholder: "Page / profile link or username", max: 160, href: social("https://facebook.com/") },
  { key: "instagram", label: "Instagram", placeholder: "@username", max: 80, href: social("https://instagram.com/") },
  {
    key: "discord",
    label: "Discord",
    placeholder: "Invite link or username",
    max: 120,
    // A Discord username is not linkable; only an invite URL becomes a link.
    href: (v) => (isUrl(v.trim()) ? v.trim() : null),
  },
  {
    key: "imo",
    label: "IMO",
    placeholder: "Number or ID",
    max: 60,
    href: (v) => (isUrl(v.trim()) ? v.trim() : null),
  },
  {
    key: "viber",
    label: "Viber",
    placeholder: "+880 1XXX-XXXXXX",
    max: 60,
    href: (v) => (digits(v) ? `viber://chat?number=%2B${digits(v)}` : null),
  },
  {
    key: "signal",
    label: "Signal",
    placeholder: "Number or signal.me link",
    max: 80,
    href: (v) => (isUrl(v.trim()) ? v.trim() : null),
  },
  { key: "x", label: "X (Twitter)", placeholder: "@username", max: 80, href: social("https://x.com/") },
  { key: "youtube", label: "YouTube", placeholder: "Channel link or @handle", max: 160, href: social("https://youtube.com/@") },
  {
    key: "website",
    label: "Website",
    placeholder: "https://…",
    max: 200,
    href: (v) => {
      const t = v.trim();
      if (isUrl(t)) return t;
      return /^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(t) ? `https://${t}` : null;
    },
  },
];

export const CONTACT_KEYS = CONTACT_FIELDS.map((field) => field.key);
export const CONTACT_NOTE_MAX = 280;
