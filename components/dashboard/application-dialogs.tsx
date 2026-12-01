"use client";

import { useState, type FormEvent } from "react";

import { Modal } from "@/components/ui/modal";
import { Alert, type AlertMessage } from "@/components/ui/alert";
import { CopyableField } from "@/components/ui/copyable-field";
import type { PublicApplication } from "@/models/Application";

/** Shared create/edit form fields. */
function AppFields({
  name,
  description,
  onName,
  onDescription,
}: {
  name: string;
  description: string;
  onName: (value: string) => void;
  onDescription: (value: string) => void;
}) {
  return (
    <>
      <div>
        <label className="label" htmlFor="app-name">Name</label>
        <input
          id="app-name"
          required
          maxLength={64}
          value={name}
          onChange={(e) => onName(e.target.value)}
          className="input"
          placeholder="MyGame"
        />
      </div>
      <div>
        <label className="label" htmlFor="app-description">Description (optional)</label>
        <textarea
          id="app-description"
          rows={3}
          maxLength={280}
          value={description}
          onChange={(e) => onDescription(e.target.value)}
          className="input h-auto py-2"
          placeholder="What this application is for"
        />
      </div>
    </>
  );
}

export function CreateApplicationModal({
  open,
  onClose,
  onSubmit,
  footer,
  alert,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; description: string }) => void;
  footer: React.ReactNode;
  alert: AlertMessage | null;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ name, description });
  }

  function handleClose() {
    setName("");
    setDescription("");
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="New application"
      description="We generate a public app id and a secret key for you."
      footer={footer}
    >
      <form id="create-app" onSubmit={handleSubmit} className="space-y-4">
        {alert ? <Alert {...alert} /> : null}
        <AppFields
          name={name}
          description={description}
          onName={setName}
          onDescription={setDescription}
        />
      </form>
    </Modal>
  );
}

export function EditApplicationModal({
  application,
  onClose,
  onSubmit,
  footer,
  alert,
}: {
  application: PublicApplication | null;
  onClose: () => void;
  onSubmit: (values: { name: string; description: string }) => void;
  footer: React.ReactNode;
  alert: AlertMessage | null;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [seededFor, setSeededFor] = useState<string | null>(null);

  // Re-seed fields when a different application is opened for editing.
  if (application && seededFor !== application.id) {
    setSeededFor(application.id);
    setName(application.name);
    setDescription(application.description);
  }

  return (
    <Modal
      open={application !== null}
      onClose={onClose}
      title="Edit application"
      footer={footer}
    >
      <form
        id="edit-app"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({ name, description });
        }}
        className="space-y-4"
      >
        {alert ? <Alert {...alert} /> : null}
        <AppFields
          name={name}
          description={description}
          onName={setName}
          onDescription={setDescription}
        />
      </form>
    </Modal>
  );
}

/** Confirmation dialog for the two irreversible actions. */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  children,
  footer,
  alert,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  alert: AlertMessage | null;
}) {
  // Expose onConfirm to keyboard activation (Enter on the dialog) so the
  // destructive path is reachable without a pointer.
  return (
    <div
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === "Enter") onConfirm();
      }}
    >
      <Modal open={open} onClose={onClose} title={title} size="sm" footer={footer}>
        <div className="space-y-3">
          {alert ? <Alert {...alert} /> : null}
          {children}
        </div>
      </Modal>
    </div>
  );
}

type RevealedApplication = PublicApplication & { appSecret: string };

/**
 * Fields shown in the reveal modal, in display order.
 * This is an allowlist on purpose: looping over every key would also expose
 * internal fields (ids, hashes, timestamps) in a "copy this" UI.
 */
const REVEAL_FIELDS: {
  key: "appId" | "appSecret";
  label: string;
  tone?: "warning";
  hint?: string;
}[] = [
  { key: "appId", label: "Application ID" },
  {
    key: "appSecret",
    label: "Application secret",
    tone: "warning",
    hint: "Send this as `appSecret` in login requests for extra security.",
  },
];

/** Save the credentials as a .json file in the browser (nothing is sent anywhere). */
function downloadCredentialsJson(app: RevealedApplication) {
  const payload = {
    name: app.name,
    appId: app.appId,
    appSecret: app.appSecret,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeName = app.name.trim().replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "application";
  link.href = url;
  link.download = `${safeName}-credentials.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * One-time secret reveal — the only time the plaintext is ever shown.
 *
 * The modal cannot be dismissed (Esc, backdrop, X, or the "I have saved it"
 * button) until the user has EITHER copied the secret OR downloaded the JSON.
 */
export function SecretRevealModal({
  application,
  onClose,
}: {
  // Accepts the flat object or the raw API response `{ application: {...} }`.
  application:
    | RevealedApplication
    | { application: RevealedApplication }
    | null;
  onClose: () => void;
}) {
  const app: RevealedApplication | null =
    application && "application" in application
      ? application.application
      : (application as RevealedApplication | null);

  // Keyed by appId so a new reveal starts locked again without an effect.
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const [downloadedFor, setDownloadedFor] = useState<string | null>(null);

  const copied = app !== null && copiedFor === app.appId;
  const downloaded = app !== null && downloadedFor === app.appId;
  const canClose = copied || downloaded;

  function markCopied() {
    if (app) setCopiedFor(app.appId);
  }

  function handleClose() {
    if (canClose) onClose();
  }

  return (
    <Modal
      open={app !== null}
      onClose={handleClose}
      title="Save your secret now"
      size="lg"
      footer={
        <div className="flex w-full flex-col items-end gap-2">
          <button
            type="button"
            className="btn"
            disabled={!canClose}
            onClick={handleClose}
          >
            I have saved it
          </button>
          {!canClose ? (
            <p className="text-sm opacity-70">
              Copy the secret or download the JSON file to continue.
            </p>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4">
        <Alert variant="warning">
          This secret is shown <strong>once</strong> and is not recoverable. Copy it or
          download the JSON file before closing. Store it in your server-side
          configuration, never in client-side code.
        </Alert>

        {app
          ? REVEAL_FIELDS.map(({ key, label, tone, hint }) =>
              app[key] ? (
                // Only the secret's copy button (or a manual text copy of it)
                // counts toward "copied".
                <div
                  key={key}
                  onCopy={key === "appSecret" ? markCopied : undefined}
                  onClickCapture={
                    key === "appSecret"
                      ? (event) => {
                          if ((event.target as HTMLElement).closest("button")) markCopied();
                        }
                      : undefined
                  }
                >
                  <CopyableField
                    label={label}
                    value={String(app[key])}
                    tone={tone}
                    hint={hint}
                  />
                </div>
              ) : null,
            )
          : null}

        {app ? (
          <button
            type="button"
            onClick={() => {
              downloadCredentialsJson(app);
              setDownloadedFor(app.appId);
            }}
            className="btn"
          >
            {downloaded ? "Downloaded ✓ (download again)" : "Download as JSON"}
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
