import { cn } from "@/lib/cn";

export type SocialProvider = { provider: string; label: string };

/** The provider's own glyph. Exported so other screens can reuse it. */
export function ProviderMark({ provider }: { provider: string }) {
  const common = "h-5 w-5";
  switch (provider) {
    case "google":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
          <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8h-4v3.1A12 12 0 0 0 12 24z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.1 7.1 0 0 1 0-4.6v-3h-4a12 12 0 0 0 0 10.7l4-3.1z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
        </svg>
      );
    case "github":
      return (
        <svg viewBox="0 0 24 24" className={common} fill="currentColor" aria-hidden>
          <path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.2.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.4 4.9 18.4 5.2 18.4 5.2c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" />
        </svg>
      );
    case "azure":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
          <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
          <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
          <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <path
            fill="#1877F2"
            d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"
          />
        </svg>
      );
    case "discord":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <path
            fill="#5865F2"
            d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4c1.8.5 2.6 1.1 3.5 1.9a12.5 12.5 0 0 0-10.4 0c.9-.8 1.9-1.5 3.6-1.9L11.7 3a19.8 19.8 0 0 0-4.9 1.4C3.7 9 2.9 13.5 3.3 18a19.9 19.9 0 0 0 6 3l1-1.7c-.6-.2-1.1-.5-1.6-.8l.4-.3a14.2 14.2 0 0 0 12 0l.4.3c-.5.3-1 .6-1.6.8l1 1.7a19.9 19.9 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.6zM9.5 15.2c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2zm5 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2z"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <circle cx="7.5" cy="15.5" r="4.5" />
          <path d="m10.7 12.3 8.3-8.3M17 6l2 2M14.5 8.5l2 2" />
        </svg>
      );
  }
}

/**
 * Social sign-in buttons — the ONLY way into the dashboard.
 *
 * Plain anchors rather than JS handlers: the browser follows the redirect to
 * the provider directly, which keeps the PKCE state cookie (SameSite=Lax)
 * intact across the top-level navigation.
 */
export function SocialAuthButtons({
  providers,
  realm,
  action = "Continue",
}: {
  providers: SocialProvider[];
  realm: "customer" | "admin";
  action?: string;
}) {
  if (providers.length === 0) return null;

  const base = realm === "admin" ? "/api/admin/oauth" : "/api/auth/oauth";

  return (
    <div className="grid gap-2.5">
      {providers.map((item) => (
        <a
          key={item.provider}
          href={`${base}/${item.provider}/start`}
          className={cn("btn btn-secondary h-11 w-full justify-start gap-3 px-4 text-[14px]")}
        >
          <ProviderMark provider={item.provider} />
          <span className="flex-1 text-left">
            {action} with {item.label}
          </span>
          <span aria-hidden className="text-ink-subtle">→</span>
        </a>
      ))}
    </div>
  );
}
