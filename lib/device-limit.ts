/**
 * Device limit helpers. Isomorphic (used by server code and client components).
 *
 * An end user's `maxDevices` is a whole number from 1 to 100, or
 * `UNLIMITED_DEVICES` (0) meaning no cap at all — the device-side counterpart of
 * a lifetime expiry. 0 is used instead of null/Infinity so the value is a plain
 * JSON number everywhere (database, API responses, SDK clients).
 */
export const UNLIMITED_DEVICES = 0;
export const MIN_DEVICE_LIMIT = 1;
export const MAX_DEVICE_LIMIT = 100;

export function isUnlimited(maxDevices: number): boolean {
  return maxDevices === UNLIMITED_DEVICES;
}

/** "Unlimited" or the number, for display. */
export function formatDeviceLimit(maxDevices: number): string {
  return isUnlimited(maxDevices) ? "Unlimited" : String(maxDevices);
}

/** "2 of 5", "2 of Unlimited" → "2 · Unlimited" reads better in tight spaces. */
export function formatDeviceUsage(used: number, maxDevices: number): string {
  return isUnlimited(maxDevices) ? `${used} · Unlimited` : `${used} of ${maxDevices}`;
}

/** Would one more NEW device be refused? */
export function isDeviceLimitReached(used: number, maxDevices: number): boolean {
  return !isUnlimited(maxDevices) && used >= maxDevices;
}
