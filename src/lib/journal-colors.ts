/** Stable hue 0–359 from journal id (distinct colors across journals). */
export function hueFromJournalId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h % 360;
}

export function journalNodeFill(journalId: string, dark: boolean): string {
  const hue = hueFromJournalId(journalId);
  if (dark) return `hsla(${hue}, 52%, 58%, 0.92)`;
  return `hsla(${hue}, 45%, 40%, 0.9)`;
}

export function journalSwatchBackground(
  journalId: string,
  dark: boolean,
): string {
  const hue = hueFromJournalId(journalId);
  if (dark) return `hsla(${hue}, 50%, 55%, 0.85)`;
  return `hsla(${hue}, 42%, 42%, 0.85)`;
}

/** Small inline dot color for list/legend (works in light and dark). */
export function journalDotColor(journalId: string): string {
  const hue = hueFromJournalId(journalId);
  return `hsl(${hue} 48% 52%)`;
}
