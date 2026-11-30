"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Alert, FieldError, Spinner, type AlertMessage } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";
import type { UserContact } from "@/models/User";
import { CONTACT_FIELDS } from "@/lib/contact-fields";

/**
 * Display name + the contact card customers see.
 *
 * The contact card is shown on the account page of every customer this
 * account sold to — as "Your reseller" for a reseller, or "Your provider" for
 * an Admin.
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
  const [contact, setContact] = useState<UserContact>(initialContact);
  const [pending, setPending] = useState(false);
  const [alert, setAlert] = useState<AlertMessage | null>(null);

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
      await apiFetch("/api/auth/profile", { method: "PATCH", body: { name: trimmed, contact } });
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
    <form onSubmit={onSubmit} noValidate className="space-y-5">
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
        <p className="eyebrow">Contact card</p>
        <p className="mb-3 mt-1 text-[13px] text-ink-muted">
          Shown on the account page of the customers you created: as “Your provider” for applications you
          own, and as “Your reseller” for applications you resell. Fill in only what you want them to see.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {CONTACT_FIELDS.map((field) => (
            <div key={field.key}>
              <label htmlFor={`contact-${field.key}`} className="label">{field.label}</label>
              <input
                id={`contact-${field.key}`}
                className="input"
                value={contact[field.key]}
                maxLength={field.max}
                placeholder={field.placeholder}
                disabled={pending}
                onChange={(event) => setContact({ ...contact, [field.key]: event.target.value })}
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <label htmlFor="contact-note" className="label">Note</label>
            <input
              id="contact-note"
              className="input"
              value={contact.note}
              maxLength={280}
              placeholder="e.g. Support hours 10am–8pm, replies within a day"
              disabled={pending}
              onChange={(event) => setContact({ ...contact, note: event.target.value })}
            />
          </div>
        </div>
      </div>

      <button type="submit" disabled={pending} className="btn btn-md btn-primary">
        {pending ? <Spinner /> : null} Save profile
      </button>
    </form>
  );
}
