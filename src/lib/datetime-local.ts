/** `datetime-local` value in the user's local timezone (no seconds). */
export function toDatetimeLocalValue(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Parse `datetime-local` value (local date/time). Adds seconds when missing
 * so Safari and older engines parse reliably.
 */
export function fromDatetimeLocalValue(value: string): number {
  const v = value.trim();
  if (!v) {
    throw new Error("Invalid date");
  }
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00` : v;
  const t = new Date(normalized).getTime();
  if (!Number.isFinite(t)) {
    throw new Error("Invalid date");
  }
  return t;
}
