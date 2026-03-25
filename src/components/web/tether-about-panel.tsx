import { journalDotColor } from "@/lib/journal-colors";
import type { Journal } from "@/types/tether";

export const TETHER_LINE_LEGEND =
  "Manual links — stronger line. Time thread — faint line.";

type TetherAboutPanelProps = {
  journalsInGraph: Journal[];
  whisperText: string | null;
  /** Shown when reduced-motion list view is active */
  listModeNote?: string;
};

export function TetherAboutPanel({
  journalsInGraph,
  whisperText,
  listModeNote,
}: TetherAboutPanelProps) {
  return (
    <div className="space-y-4 text-xs leading-relaxed text-muted">
      {listModeNote ? <p>{listModeNote}</p> : null}
      <p>
        Every unravel you keep appears here together. Each color is an unravel;
        lines you drew connect meaning, and the pale thread follows time within
        each unravel—not across them.
      </p>
      {journalsInGraph.length > 1 ? (
        <ul
          className="flex flex-wrap gap-x-4 gap-y-2 text-[0.6875rem] text-muted"
          aria-label="Unravels in this view"
        >
          {journalsInGraph.map((j) => (
            <li key={j.id} className="flex items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: journalDotColor(j.id) }}
                aria-hidden
              />
              <span className="text-foreground/80">{j.name}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {whisperText ? (
        <p className="max-w-xl italic leading-relaxed text-muted">{whisperText}</p>
      ) : null}
      <p className="text-[0.6875rem] text-muted">{TETHER_LINE_LEGEND}</p>
    </div>
  );
}
