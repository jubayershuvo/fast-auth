"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * Copy `value` to the clipboard, with a brief "copied" confirmation.
 *
 * Falls back to a hidden textarea + `execCommand` when the async Clipboard API
 * is unavailable (plain-http origins, some embedded browsers) so the button
 * never silently does nothing.
 */
export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({
  value,
  label,
  children,
  className,
  iconOnly = false,
  variant = "ghost",
}: {
  value: string;
  /** Accessible name, e.g. "Copy username". */
  label: string;
  children?: ReactNode;
  className?: string;
  iconOnly?: boolean;
  variant?: "ghost" | "secondary" | "primary";
}) {
  const [copied, setCopied] = useState(false);

  async function onClick() {
    if (await copyText(value)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "btn btn-sm",
        variant === "primary" ? "btn-primary" : variant === "secondary" ? "btn-secondary" : "btn-ghost",
        className,
      )}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-success-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {iconOnly ? null : copied ? "Copied" : (children ?? "Copy")}
    </button>
  );
}
