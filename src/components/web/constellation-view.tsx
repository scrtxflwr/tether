"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { buildGraphData } from "@/lib/build-graph";
import { formatDateDDMMYY, formatThoughtWhen } from "@/lib/format-when";
import { journalDotColor } from "@/lib/journal-colors";
import { listLinksForJournal, listThoughts } from "@/lib/tether-db";
import { useJournal } from "@/context/journal-context";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import type { Thought, ThoughtLink } from "@/types/tether";
import { ConstellationListFallback } from "@/components/web/constellation-list-fallback";
import { ForceGraphCanvas } from "@/components/web/force-graph-canvas";
import { TetherTitleBar } from "@/components/web/tether-title-bar";

const WHISPERS = [
  "Some threads loosen with time; that is not failure.",
  "What felt urgent once may become a gentle echo.",
  "The web is not a verdict—it is a map you drew while becoming.",
  "Fleeting is still true in the moment it lived.",
];

export function ConstellationView() {
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const { ready, journals, activeJournalId, activeJournal, setActiveJournalId } =
    useJournal();
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [manualLinks, setManualLinks] = useState<ThoughtLink[]>([]);
  const timeThread = true;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [whisperIx, setWhisperIx] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!activeJournalId) {
      setThoughts([]);
      setManualLinks([]);
      return;
    }
    const [t, rawLinks] = await Promise.all([
      listThoughts(activeJournalId),
      listLinksForJournal(activeJournalId),
    ]);
    const orderedThoughts = [...t].sort((a, b) => a.createdAt - b.createdAt);
    setThoughts(orderedThoughts);
    setManualLinks(rawLinks);
  }, [activeJournalId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!ready || !activeJournalId) {
        if (!cancelled) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        await refresh();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh, ready, activeJournalId]);

  useEffect(() => {
    if (reducedMotion) return;
    const t = window.setInterval(() => {
      setWhisperIx((i) => (i + 1) % WHISPERS.length);
    }, 10000);
    return () => window.clearInterval(t);
  }, [reducedMotion]);

  const journalNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const j of journals) m.set(j.id, j.name);
    return m;
  }, [journals]);

  const graph = useMemo(
    () => buildGraphData(thoughts, manualLinks, timeThread, journalNameById),
    [thoughts, manualLinks, timeThread, journalNameById],
  );

  const selected = selectedId
    ? thoughts.find((x) => x.id === selectedId)
    : null;

  const selectedJournalName = selected
    ? journalNameById.get(selected.journalId) ?? "Unravel"
    : null;

  const journalsInGraph = useMemo(() => {
    if (!activeJournalId) return [];
    return journals.filter((j) => j.id === activeJournalId);
  }, [journals, activeJournalId]);

  const openInJournal = useCallback(
    (thoughtId: string, journalId: string) => {
      setActiveJournalId(journalId);
      router.push(`/unravel?id=${encodeURIComponent(thoughtId)}`);
    },
    [router, setActiveJournalId],
  );

  const handleSelectThought = useCallback((thoughtId: string) => {
    setSelectedId((current) => (current === thoughtId ? null : thoughtId));
  }, []);

  useEffect(() => {
    setSelectedId((current) =>
      current && thoughts.some((t) => t.id === current) ? current : null,
    );
  }, [thoughts]);

  if (!ready) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <p className="text-xs text-muted">Preparing your unravel…</p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <p className="text-xs text-muted">Gathering your tether…</p>
      </main>
    );
  }

  if (thoughts.length === 0) {
    return (
      <main className="flex flex-1 flex-col px-6 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-10 sm:pt-8">
        <div className="mx-auto max-w-md flex-1 py-16 text-center">
          <h1 className="font-serif text-2xl text-foreground">An empty sky</h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            There are no thoughts in{" "}
            <span className="text-foreground/85">
              {activeJournal?.name ?? "this unravel"}
            </span>{" "}
            yet. When you save and link entries, stars appear here.
          </p>
          <Link
            href="/cast"
            className="mt-8 inline-block rounded-full border border-foreground/15 bg-foreground/[0.06] px-6 py-3 text-xs font-medium text-foreground"
          >
            Cast a thought
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col px-6 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-10 sm:pt-8">
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
        <TetherTitleBar
          journalsInGraph={journalsInGraph}
          whisperText={reducedMotion ? null : WHISPERS[whisperIx]}
          listMode={reducedMotion}
        />

        <div className="relative flex min-h-0 min-h-[min(70vh,36rem)] flex-1 flex-col">
          {selected ? (
            <article
              className="absolute left-0 top-2 z-20 w-[min(22rem,calc(100%-1rem))] max-h-[min(52vh,18rem)] overflow-y-auto rounded-xl bg-background/90 p-3 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.35)] backdrop-blur-sm relative [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              aria-labelledby="tether-entry-heading"
              aria-live="polite"
            >
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.65rem] uppercase tracking-[0.2em] text-muted">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: journalDotColor(selected.journalId),
                  }}
                  aria-hidden
                />
                <span className="normal-case tracking-normal text-foreground/75">
                  {selectedJournalName}
                </span>
                <span className="text-muted">·</span>
                <span className="font-mono text-[0.62rem] text-foreground/70">
                  {formatDateDDMMYY(selected.createdAt)}
                </span>
                <span className="text-muted">·</span>
                <span>{formatThoughtWhen(selected.createdAt)}</span>
              </p>
              {selected.title ? (
                <h2
                  id="tether-entry-heading"
                  className="mt-2 font-sans text-sm font-medium text-foreground"
                >
                  {selected.title}
                </h2>
              ) : (
                <h2 id="tether-entry-heading" className="sr-only">
                  Entry
                </h2>
              )}
              <div className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground/85">
                {selected.body}
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-sm leading-none text-muted transition-colors hover:bg-foreground/[0.08] hover:text-foreground"
                aria-label="Close entry preview"
              >
                ×
              </button>
            </article>
          ) : null}

          <div className="flex min-h-0 min-h-[12rem] flex-1 flex-col">
            {reducedMotion ? (
              <ConstellationListFallback
                thoughts={thoughts}
                links={manualLinks}
                timeThread={timeThread}
                journalNameById={journalNameById}
                onSelectThought={handleSelectThought}
              />
            ) : (
              <ForceGraphCanvas
                nodes={graph.nodes}
                links={graph.links}
                onNodeClick={handleSelectThought}
              />
            )}
          </div>

        </div>
      </div>
    </main>
  );
}
