import { UserRound } from "lucide-react";

import { ContactRow } from "@/components/portal/contact-row";
import type { SupportContact } from "@/lib/resellers";

/**
 * "Your reseller" / "Your provider" — who to contact for help with this
 * account, with every channel they published. Every entry is a button that opens
 * the platform (see ContactRow).
 */
export function SupportCard({ support }: { support: SupportContact | null }) {
  if (!support) return null;
  const title = support.kind === "reseller" ? "Your reseller" : "Your provider";

  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line bg-gradient-to-br from-brand-600/10 to-transparent p-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-sm shadow-brand-700/40">
          <UserRound className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="eyebrow">{title}</p>
          <p className="break-anywhere text-[17px] font-semibold tracking-tight">{support.name}</p>
          {support.note ? <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{support.note}</p> : null}
        </div>
      </div>

      <ul className="grid gap-2 p-3 sm:grid-cols-2">
        {support.links.map((link, index) => (
          <li key={`${link.platform}-${index}`}>
            <ContactRow platform={link.platform} value={link.value} />
          </li>
        ))}
      </ul>
    </section>
  );
}
