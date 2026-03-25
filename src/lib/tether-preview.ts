const DEFAULT_MAX = 80;

export function makePreview(body: string, max = DEFAULT_MAX): string {
  const t = body.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}
