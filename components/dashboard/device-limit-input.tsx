"use client";

import { Infinity as InfinityIcon, Minus, Plus } from "lucide-react";

import { MAX_DEVICE_LIMIT, MIN_DEVICE_LIMIT, UNLIMITED_DEVICES, isUnlimited } from "@/lib/device-limit";

const PRESETS = [1, 2, 3, 5, 10];

/**
 * Device-limit control: a stepper with quick picks and an "Unlimited" option.
 * `value` is the stored form: 1–100, or 0 for unlimited (lib/device-limit.ts).
 * NaN means "the box is empty / being typed".
 */
export function DeviceLimitInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  const unlimited = isUnlimited(value);
  const clamp = (n: number) =>
    Math.min(MAX_DEVICE_LIMIT, Math.max(MIN_DEVICE_LIMIT, Number.isFinite(n) ? Math.round(n) : MIN_DEVICE_LIMIT));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onChange(clamp((unlimited ? MIN_DEVICE_LIMIT + 1 : value) - 1))}
          disabled={unlimited || value <= MIN_DEVICE_LIMIT}
          className="btn btn-md btn-secondary h-11 w-11 px-0"
          aria-label="Decrease"
        >
          <Minus className="h-4 w-4" />
        </button>
        {unlimited ? (
          <div className="flex h-11 w-24 items-center justify-center rounded-xl border border-brand-500/40 bg-brand-600/10 text-brand-300">
            <InfinityIcon className="h-5 w-5" aria-label="Unlimited" />
          </div>
        ) : (
          <input
            type="number"
            inputMode="numeric"
            min={MIN_DEVICE_LIMIT}
            max={MAX_DEVICE_LIMIT}
            value={Number.isNaN(value) ? "" : value}
            onChange={(event) => onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))}
            className="input tnum h-11 w-24 text-center text-lg font-semibold"
            aria-label="Device limit"
          />
        )}
        <button
          type="button"
          onClick={() => onChange(clamp((unlimited ? MIN_DEVICE_LIMIT - 1 : value) + 1))}
          disabled={unlimited || value >= MAX_DEVICE_LIMIT}
          className="btn btn-md btn-secondary h-11 w-11 px-0"
          aria-label="Increase"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            className={`btn btn-sm ${value === preset ? "btn-primary" : "btn-secondary"}`}
          >
            {preset}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(UNLIMITED_DEVICES)}
          className={`btn btn-sm ${unlimited ? "btn-primary" : "btn-secondary"}`}
        >
          <InfinityIcon className="h-3.5 w-3.5" />
          Unlimited
        </button>
      </div>
    </div>
  );
}
