import type { IconType } from "react-icons";
import {
  FaDiscord,
  FaEnvelope,
  FaFacebook,
  FaFacebookMessenger,
  FaGithub,
  FaGlobe,
  FaInstagram,
  FaLine,
  FaLink,
  FaLinkedin,
  FaPhone,
  FaPinterest,
  FaReddit,
  FaSignalMessenger,
  FaSkype,
  FaSlack,
  FaSnapchat,
  FaTelegram,
  FaThreads,
  FaTiktok,
  FaTwitch,
  FaViber,
  FaWeixin,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
  FaCommentDots,
  FaComment,
} from "react-icons/fa6";

import { cn } from "@/lib/cn";
import { getPlatform, type PlatformId } from "@/lib/contact-fields";

const ICONS: Record<PlatformId, IconType> = {
  phone: FaPhone,
  email: FaEnvelope,
  whatsapp: FaWhatsapp,
  telegram: FaTelegram,
  messenger: FaFacebookMessenger,
  viber: FaViber,
  signal: FaSignalMessenger,
  imo: FaCommentDots,
  wechat: FaWeixin,
  line: FaLine,
  kakaotalk: FaComment,
  skype: FaSkype,
  snapchat: FaSnapchat,
  discord: FaDiscord,
  slack: FaSlack,
  facebook: FaFacebook,
  instagram: FaInstagram,
  x: FaXTwitter,
  threads: FaThreads,
  tiktok: FaTiktok,
  linkedin: FaLinkedin,
  pinterest: FaPinterest,
  youtube: FaYoutube,
  twitch: FaTwitch,
  reddit: FaReddit,
  github: FaGithub,
  website: FaGlobe,
  other: FaLink,
};

/**
 * A platform's logo on a soft tile tinted with its brand colour. Platforms
 * whose brand colour is black/white (X, Threads, GitHub) follow the theme.
 */
export function PlatformBadge({
  platform,
  size = "md",
  className,
}: {
  platform: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const info = getPlatform(platform);
  const Icon = ICONS[info.id];
  const dims = size === "lg" ? "h-11 w-11 text-[20px]" : size === "sm" ? "h-8 w-8 text-[14px]" : "h-10 w-10 text-[18px]";

  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-xl", dims, info.color === null && "bg-surface-800 text-ink", className)}
      style={
        info.color
          ? { backgroundColor: `${info.color}22`, color: info.color, boxShadow: `inset 0 0 0 1px ${info.color}33` }
          : undefined
      }
    >
      <Icon />
    </span>
  );
}
