/**
 * The contact platforms a seller (app owner or reseller) can publish to their
 * customers. ONE catalogue drives the database schema, validation, the picker in
 * Settings and the buyer's contact card.
 *
 * A seller adds any number of entries and may add the same platform several
 * times (two websites, two WhatsApp numbers). Entries are stored as
 * `{ platform, value }` pairs.
 *
 * Isomorphic: no server-only imports and no icon imports (icons live in
 * components/ui/platform-icon.tsx), so validation can use this too.
 *
 * `href` turns what the seller typed (a number, a @handle, a bare URL) into a
 * link, or null when that can't be done safely. Only https:, mailto:, tel: and
 * viber: URLs are ever produced — a `javascript:` value typed by a seller can
 * never become a clickable link.
 */

export const PLATFORM_GROUPS = [
  "Phone & email",
  "Messaging",
  "Social",
  "Video & community",
  "Web & code",
] as const;
export type PlatformGroup = (typeof PLATFORM_GROUPS)[number];

export const PLATFORM_IDS = [
  "phone",
  "email",
  "whatsapp",
  "telegram",
  "messenger",
  "viber",
  "signal",
  "imo",
  "wechat",
  "line",
  "kakaotalk",
  "skype",
  "snapchat",
  "discord",
  "slack",
  "facebook",
  "instagram",
  "x",
  "threads",
  "tiktok",
  "linkedin",
  "pinterest",
  "youtube",
  "twitch",
  "reddit",
  "github",
  "website",
  "other",
] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export type Platform = {
  id: PlatformId;
  label: string;
  group: PlatformGroup;
  placeholder: string;
  /** Brand colour for the icon tile; null = use the theme's ink colour. */
  color: string | null;
  href: (value: string) => string | null;
};

const isUrl = (v: string) => /^https?:\/\//i.test(v.trim());
const digits = (v: string) => v.replace(/\D/g, "");
const handle = (v: string) => v.trim().replace(/^@/, "");

/** `https://host/<handle>` from a URL or from a bare handle. */
function social(base: string) {
  return (value: string): string | null => {
    const v = value.trim();
    if (!v) return null;
    if (isUrl(v)) return v;
    const h = handle(v);
    return /^[\w.\-]+$/.test(h) ? `${base}${h}` : null;
  };
}

function webUrl(value: string): string | null {
  const t = value.trim();
  if (isUrl(t)) return t;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(t) ? `https://${t}` : null;
}

export const PLATFORMS: Platform[] = [
  { id: "phone", label: "Phone", group: "Phone & email", placeholder: "+880 1XXX-XXXXXX", color: "#22C55E", href: (v) => (digits(v) ? `tel:${v.replace(/[^\d+]/g, "")}` : null) },
  { id: "email", label: "Email", group: "Phone & email", placeholder: "support@example.com", color: "#F59E0B", href: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? `mailto:${v.trim()}` : null) },

  { id: "whatsapp", label: "WhatsApp", group: "Messaging", placeholder: "+880 1XXX-XXXXXX or wa.me link", color: "#25D366", href: (v) => (isUrl(v) ? v.trim() : digits(v) ? `https://wa.me/${digits(v)}` : null) },
  { id: "telegram", label: "Telegram", group: "Messaging", placeholder: "@username or t.me link", color: "#26A5E4", href: social("https://t.me/") },
  { id: "messenger", label: "Messenger", group: "Messaging", placeholder: "m.me link or Facebook username", color: "#0A7CFF", href: social("https://m.me/") },
  { id: "viber", label: "Viber", group: "Messaging", placeholder: "+880 1XXX-XXXXXX", color: "#7360F2", href: (v) => (digits(v) ? `viber://chat?number=%2B${digits(v)}` : null) },
  { id: "signal", label: "Signal", group: "Messaging", placeholder: "+880 1XXX-XXXXXX or signal.me link", color: "#3A76F0", href: (v) => (isUrl(v) ? v.trim() : digits(v) ? `https://signal.me/#p/+${digits(v)}` : null) },
  { id: "imo", label: "IMO", group: "Messaging", placeholder: "Number or ID", color: "#0F8CFF", href: (v) => (isUrl(v) ? v.trim() : v.trim() ? "https://imo.im/" : null) },
  { id: "wechat", label: "WeChat", group: "Messaging", placeholder: "WeChat ID", color: "#07C160", href: (v) => (isUrl(v) ? v.trim() : v.trim() ? "https://www.wechat.com/" : null) },
  { id: "line", label: "LINE", group: "Messaging", placeholder: "LINE ID or line.me link", color: "#06C755", href: (v) => (isUrl(v) ? v.trim() : /^@?[\w.\-]+$/.test(v.trim()) ? `https://line.me/ti/p/~${handle(v)}` : null) },
  { id: "kakaotalk", label: "KakaoTalk", group: "Messaging", placeholder: "Open-chat link or ID", color: "#FFCD00", href: (v) => (isUrl(v) ? v.trim() : v.trim() ? "https://www.kakaocorp.com/page/service/service/KakaoTalk" : null) },
  { id: "skype", label: "Skype", group: "Messaging", placeholder: "Skype name", color: "#00AFF0", href: (v) => (isUrl(v) ? v.trim() : /^[\w.:\-]+$/.test(v.trim()) ? `skype:${v.trim()}?chat` : null) },
  { id: "snapchat", label: "Snapchat", group: "Messaging", placeholder: "@username", color: "#FFC700", href: social("https://snapchat.com/add/") },
  { id: "discord", label: "Discord", group: "Messaging", placeholder: "Invite link, user ID or username", color: "#5865F2", href: (v) => (isUrl(v) ? v.trim() : /^\d{15,22}$/.test(v.trim()) ? `https://discord.com/users/${v.trim()}` : v.trim() ? "https://discord.com/app" : null) },
  { id: "slack", label: "Slack", group: "Messaging", placeholder: "Workspace / invite link", color: "#E01E5A", href: (v) => (isUrl(v) ? v.trim() : v.trim() ? "https://slack.com/signin" : null) },

  { id: "facebook", label: "Facebook", group: "Social", placeholder: "Page / profile link or username", color: "#1877F2", href: social("https://facebook.com/") },
  { id: "instagram", label: "Instagram", group: "Social", placeholder: "@username", color: "#E4405F", href: social("https://instagram.com/") },
  { id: "x", label: "X (Twitter)", group: "Social", placeholder: "@username", color: null, href: social("https://x.com/") },
  { id: "threads", label: "Threads", group: "Social", placeholder: "@username", color: null, href: social("https://threads.net/@") },
  { id: "tiktok", label: "TikTok", group: "Social", placeholder: "@username", color: "#FF2D55", href: social("https://tiktok.com/@") },
  { id: "linkedin", label: "LinkedIn", group: "Social", placeholder: "Profile / company link", color: "#0A66C2", href: social("https://linkedin.com/in/") },
  { id: "pinterest", label: "Pinterest", group: "Social", placeholder: "@username", color: "#E60023", href: social("https://pinterest.com/") },

  { id: "youtube", label: "YouTube", group: "Video & community", placeholder: "Channel link or @handle", color: "#FF0000", href: social("https://youtube.com/@") },
  { id: "twitch", label: "Twitch", group: "Video & community", placeholder: "Channel name", color: "#9146FF", href: social("https://twitch.tv/") },
  {
    id: "reddit",
    label: "Reddit",
    group: "Video & community",
    placeholder: "u/username, r/community or link",
    color: "#FF4500",
    href: (v) => {
      const t = v.trim();
      if (isUrl(t)) return t;
      const m = /^\/?([ur])\/([\w\-]+)$/i.exec(t);
      return m ? `https://reddit.com/${m[1].toLowerCase() === "u" ? "user" : "r"}/${m[2]}` : null;
    },
  },

  { id: "github", label: "GitHub", group: "Web & code", placeholder: "username", color: null, href: social("https://github.com/") },
  { id: "website", label: "Website", group: "Web & code", placeholder: "https://example.com", color: "#14B8A6", href: webUrl },
  { id: "other", label: "Other link", group: "Web & code", placeholder: "https://…", color: "#94A3B8", href: webUrl },
];

const BY_ID = new Map(PLATFORMS.map((platform) => [platform.id, platform]));

export function getPlatform(id: string): Platform {
  return BY_ID.get(id as PlatformId) ?? (BY_ID.get("other") as Platform);
}

export type ContactLink = { platform: PlatformId; value: string };

export const CONTACT_VALUE_MAX = 200;
export const CONTACT_NOTE_MAX = 280;
export const CONTACT_LINKS_MAX = 20;
