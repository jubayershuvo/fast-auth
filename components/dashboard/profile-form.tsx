"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Trash2 } from "lucide-react";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, FieldError, Spinner, type AlertMessage } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { PlatformBadge } from "@/components/ui/platform-icon";
import { useToast } from "@/components/ui/toast";
import {
  CONTACT_LINKS_MAX,
  CONTACT_NOTE_MAX,
  CONTACT_VALUE_MAX,
  PLATFORMS,
  PLATFORM_GROUPS,
  getPlatform,
  type PlatformId,
} from "@/lib/contact-fields";
import type { UserContact } from "@/models/User";

type Row = { key: string; platform: PlatformId; value: string };

let counter = 0;
const nextKey = () => `row-${++counter}`;

/**
 * Display name + the contact card customers see.
 *
 * Instead of a fixed set of fields, the seller taps "+", picks a platform from
 * the catalogue, and types the value. Any platform can be added any number of
 * times (several websites, several WhatsApp numbers). The card is shown on the
 * account page of every customer this account created — as "Your provider" for
 * applications they own, "Your reseller" for ones they resell.
 */
export function ProfileForm({
  initialName,
  initialContact,
}: {
  initialName: string;
  initialContact: UserContact;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState(initialName);
  const [note, setNote] = useState(initialContact.note);
  const [rows, setRows] = useState<Row[]>(() =>
    initialContact.links.map((link) => ({ key: nextKey(), platform: link.platform, value: link.value })),
  );
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [alert, setAlert] = useState<AlertMessage | null>(null);
  const lastInput = useRef<HTMLInputElement | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);

  function addPlatform(platform: PlatformId) {
    const row: Row = { key: nextKey(), platform, value: "" };
    setRows((current) => [...current, row]);
    setFocusKey(row.key);
    setPicking(false);
    setQuery("");
  }

  const q = query.trim().toLowerCase();
  const visible = PLATFORMS.filter((platform) => !q || platform.label.toLowerCase().includes(q));
  const atLimit = rows.length >= CONTACT_LINKS_MAX;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 80) {
      setAlert({ variant: "error", message: "Name must be 1–80 characters." });
      return;
    }
    setPending(true);
    setAlert(null);
    try {
      await apiFetch("/api/auth/profile", {
        method: "PATCH",
        body: {
          name: trimmed,
          note,
          // Empty rows are dropped instead of failing the whole save.
          links: rows
            .map((row) => ({ platform: row.platform, value: row.value.trim() }))
            .filter((row) => row.value.length > 0),
        },
      });
      setRows((current) => current.filter((row) => row.value.trim().length > 0));
      toast({ tone: "success", title: "Profile saved" });
      router.refresh();
    } catch (error) {
      setAlert({
        variant: "error",
        message: error instanceof ApiClientError ? error.message : "Could not save your profile.",
        fields: error instanceof ApiClientError ? error.details : undefined,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {alert ? <Alert {...alert} /> : null}

      <div className="max-w-sm">
        <label htmlFor="profile-name" className="label">Display name</label>
        <input
          id="profile-name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          autoComplete="name"
          disabled={pending}
        />
        <FieldError message={alert?.fields?.name} />
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Contact card</p>
            <p className="mt-1 max-w-xl text-[13px] text-ink-muted">
              How customers can reach you. Shown on the account page of the customers you created: as “Your
              provider” for apps you own, “Your reseller” for apps you resell.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPicking(true)}
            disabled={atLimit || pending}
            className="btn btn-md btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add contact
          </button>
        </div>

        {rows.length === 0 ? (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="mt-4 flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center transition-colors hover:border-brand-500/50 hover:bg-surface-850"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600/15 text-brand-400">
              <Plus className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium text-ink">Add your first contact</span>
            <span className="text-[12px] text-ink-subtle">WhatsApp, Telegram, Facebook, a website… pick any platform.</span>
          </button>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {rows.map((row) => {
              const info = getPlatform(row.platform);
              return (
                <li key={row.key} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-850 p-2.5 pr-3">
                  <PlatformBadge platform={row.platform} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={row.key} className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                      {info.label}
                    </label>
                    <input
                      id={row.key}
                      ref={(element) => {
                        if (element && focusKey === row.key) {
                          element.focus();
                          lastInput.current = element;
                          setFocusKey(null);
                        }
                      }}
                      className="mt-0.5 block h-8 w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
                      placeholder={info.placeholder}
                      value={row.value}
                      maxLength={CONTACT_VALUE_MAX}
                      disabled={pending}
                      onChange={(event) =>
                        setRows((current) =>
                          current.map((item) => (item.key === row.key ? { ...item, value: event.target.value } : item)),
                        )
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                    className="btn btn-sm btn-ghost shrink-0 hover:text-danger-400"
                    aria-label={`Remove ${info.label}`}
                    disabled={pending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {atLimit ? (
          <p className="mt-2 text-[12px] text-ink-subtle">You can add up to {CONTACT_LINKS_MAX} contacts.</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="contact-note" className="label">Note for customers (optional)</label>
        <input
          id="contact-note"
          className="input"
          value={note}
          maxLength={CONTACT_NOTE_MAX}
          placeholder="e.g. Support hours 10am–8pm, replies within a day"
          disabled={pending}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <button type="submit" disabled={pending} className="btn btn-md btn-primary">
        {pending ? <Spinner /> : null} Save profile
      </button>

      <Modal
        open={picking}
        onClose={() => {
          setPicking(false);
          setQuery("");
        }}
        title="Add a contact"
        description="Pick a platform. You can add the same one more than once."
        size="lg"
        footer={null}
      >
        <div className="space-y-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              autoFocus
              type="search"
              className="input pl-9"
              placeholder="Search platforms"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              // Enter inside the picker must not submit the surrounding form.
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
            />
          </div>

          {PLATFORM_GROUPS.map((group) => {
            const items = visible.filter((platform) => platform.group === group);
            if (items.length === 0) return null;
            return (
              <section key={group}>
                <h3 className="eyebrow mb-2">{group}</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {items.map((platform) => (
                    <button
                      key={platform.id}
                      type="button"
                      onClick={() => addPlatform(platform.id)}
                      className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-850 p-2 text-left transition-all hover:-translate-y-px hover:border-brand-500/50 hover:bg-surface-800"
                    >
                      <PlatformBadge platform={platform.id} size="sm" />
                      <span className="min-w-0 truncate text-[13px] font-medium text-ink">{platform.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}

          {visible.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-ink-muted">No platform matches “{query}”.</p>
          ) : null}
        </div>
      </Modal>
    </form>
  );
}
