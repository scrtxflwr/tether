"use client";

import { useMemo } from "react";
import type { Thought, ThoughtLink } from "@/types/tether";
import { formatDateDDMMYY, formatThoughtWhen } from "@/lib/format-when";
import { journalDotColor } from "@/lib/journal-colors";

type ConstellationListFallbackProps = {
  thoughts: Thought[];
  links: ThoughtLink[];
  timeThread: boolean;
  journalNameById: Map<string, string>;
  /** Select an entry to show full text in the panel above (same as tapping a star in graph mode). */
  onSelectThought: (thoughtId: string) => void;
};

export function ConstellationListFallback({
  thoughts,
  links,
  timeThread,
  journalNameById,
  onSelectThought,
}: ConstellationListFallbackProps) {
  const timeSections = useMemo(() => {
    if (!timeThread) return [];
    const byJournal = new Map<string, Thought[]>();
    for (const t of thoughts) {
      const list = byJournal.get(t.journalId) ?? [];
      list.push(t);
      byJournal.set(t.journalId, list);
    }
    const out: { journalId: string; journalName: string; ordered: Thought[] }[] =
      [];
    for (const [journalId, group] of byJournal) {
      if (group.length < 2) continue;
      const ordered = [...group].sort((a, b) => a.createdAt - b.createdAt);
      out.push({
        journalId,
        journalName: journalNameById.get(journalId) ?? "Unravel",
        ordered,
      });
    }
    return out.sort((a, b) =>
      a.journalName.localeCompare(b.journalName, undefined, {
        sensitivity: "base",
      }),
    );
  }, [thoughts, timeThread, journalNameById]);

  return (
    <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.02] px-4 py-6">
      <ul className="space-y-3" aria-label="Thoughts">
        {thoughts.map((t) => {
          const jname = journalNameById.get(t.journalId) ?? "Unravel";
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onSelectThought(t.id)}
                className="block w-full rounded-lg border border-foreground/10 bg-background/80 px-3 py-3 text-left"
              >
                <span className="flex flex-wrap items-center gap-2 text-[0.65rem] uppercase tracking-[0.15em] text-muted">
                  <span className="inline-flex items-center gap-1.5 normal-case tracking-normal">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: journalDotColor(t.journalId) }}
                      aria-hidden
                    />
                    <span className="text-foreground/75">{jname}</span>
                  </span>
                  <span className="text-muted">·</span>
                  <span className="font-mono text-[0.62rem] text-foreground/70">
                    {formatDateDDMMYY(t.createdAt)}
                  </span>
                  <span className="text-muted">·</span>
                  <span>{formatThoughtWhen(t.createdAt)}</span>
                </span>
                <span className="mt-1 block font-serif text-xs text-foreground">
                  {t.title ? (
                    <>
                      <span className="font-medium">{t.title}</span>
                      <span className="text-foreground/80"> — {t.preview}</span>
                    </>
                  ) : (
                    t.preview
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {links.length > 0 ? (
        <div className="mt-8">
          <h3 className="text-[0.65rem] uppercase tracking-[0.25em] text-muted">
            Your links
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-muted">
            {links.map((l) => {
              const from = thoughts.find((x) => x.id === l.fromThoughtId);
              const to = thoughts.find((x) => x.id === l.toThoughtId);
              return (
                <li key={l.id}>
                  {(from?.preview || "?").slice(0, 40)}
                  … → …
                  {(to?.preview || "?").slice(0, 40)}
                  …
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {timeSections.length > 0 ? (
        <div className="mt-8 space-y-6">
          <h3 className="text-[0.65rem] uppercase tracking-[0.25em] text-muted">
            Thread of time (per unravel, oldest → newest)
          </h3>
          {timeSections.map(({ journalId, journalName, ordered }) => (
            <div key={journalId}>
              <p className="mb-2 flex items-center gap-2 text-xs text-foreground/80">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: journalDotColor(journalId) }}
                  aria-hidden
                />
                {journalName}
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
                {ordered.map((t) => (
                  <li key={t.id} className="marker:text-muted">
                    <button
                      type="button"
                      onClick={() => onSelectThought(t.id)}
                      className="text-left text-foreground/85 underline-offset-2"
                    >
                      {(t.title || t.preview).slice(0, 64)}
                      {(t.title || t.preview).length > 64 ? "…" : ""}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
