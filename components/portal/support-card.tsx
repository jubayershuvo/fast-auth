import { AtSign, Globe, Mail, MessageCircle, Phone, UserRound } from "lucide-react";

import { CopyButton } from "@/components/ui/copy-button";
import { CONTACT_FIELDS, type ContactKey } from "@/lib/contact-fields";
import type { SupportContact } from "@/lib/resellers";

const ICONS: Partial<Record<ContactKey, typeof Mail>> = {
  email: Mail,
  phone: Phone,
  website: Globe,
  whatsapp: MessageCircle,
  messenger: MessageCircle,
  telegram: MessageCircle,
  viber: MessageCircle,
  signal: MessageCircle,
  imo: MessageCircle,
};

function Line({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  href: string | null;
}) {
  if (!value) return null;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-800 text-ink-subtle">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wide text-ink-subtle">{label}</p>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener" className="break-anywhere text-[14px] text-ink hover:text-brand-400">
            {value}
          </a>
        ) : (
          <p className="break-anywhere text-[14px] text-ink">{value}</p>
        )}
      </div>
      <CopyButton value={value} label={`Copy ${label.toLowerCase()}`} iconOnly />
    </li>
  );
}

/**
 * "Your reseller" / "Your provider" — who to contact for help with this
 * account. The Admin's card is shown when the Admin created the account.
 */
export function SupportCard({ support }: { support: SupportContact | null }) {
  if (!support) return null;
  const title = support.kind === "reseller" ? "Your reseller" : "Your provider";

  return (
    <section className="card p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white">
          <UserRound className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="eyebrow">{title}</p>
          <p className="break-anywhere text-[16px] font-semibold tracking-tight">{support.name}</p>
        </div>
      </div>

      {support.note ? <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">{support.note}</p> : null}

      <ul className="mt-3 divide-y divide-line border-t border-line">
        {CONTACT_FIELDS.map((field) => {
          const value = (support[field.key] ?? "").trim();
          return (
            <Line
              key={field.key}
              icon={ICONS[field.key] ?? AtSign}
              label={field.label}
              value={value}
              href={value ? field.href(value) : null}
            />
          );
        })}
      </ul>
    </section>
  );
}
