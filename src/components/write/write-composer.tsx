"use client";

import { useCallback, useState } from "react";
import { createThought, getJournal } from "@/lib/tether-db";
import { useJournal } from "@/context/journal-context";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

export function WriteComposer() {
  const reducedMotion = usePrefersReducedMotion();
  const {
    ready,
    activeJournalId,
    activeJournal,
    setActiveJournalId,
    refreshJournals,
  } = useJournal();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async () => {
    setError(null);
    const trimmedBody = body.trim();
    if (!trimmedBody) {
      setError("Write something first.");
      return;
    }
    let journalId = activeJournalId;
    if (!journalId) {
      setError("No unravel selected.");
      return;
    }
    setSaving(true);
    try {
      let journal = await getJournal(journalId);
      if (!journal) {
        const list = await refreshJournals();
        const next = list[0];
        if (!next) throw new Error("No unravel available");
        journalId = next.id;
        setActiveJournalId(journalId);
      }
      await createThought(
        journalId,
        trimmedBody,
        title.trim() || undefined,
      );
      setTitle("");
      setBody("");
      window.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }, [
    activeJournalId,
    body,
    title,
    refreshJournals,
    reducedMotion,
    setActiveJournalId,
  ]);

  if (!ready || !activeJournalId) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <p className="text-xs text-muted">Preparing your unravel…</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col px-6 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-10 sm:pt-8">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
        <header className="mb-8">
          <h1 className="font-serif text-xl font-normal text-foreground sm:text-2xl">
            Cast
          </h1>
          <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-muted">
            in{" "}
            <span className="text-foreground/80">
              {activeJournal?.name ?? "…"}
            </span>
          </p>
        </header>

        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border-b border-transparent bg-transparent font-sans text-base text-foreground outline-none placeholder:text-muted/50 focus:border-foreground/15"
            aria-label="Title"
          />

          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What wants to be said?"
            className="min-h-[14rem] w-full resize-y rounded-xl border border-foreground/10 bg-foreground/[0.03] px-4 py-4 font-sans text-sm leading-relaxed text-foreground outline-none placeholder:text-muted/45 focus:border-foreground/20 focus:ring-1 focus:ring-accent/25"
            aria-label="Thought body"
          />

          {error ? (
            <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
          ) : null}

          <button
            type="submit"
            disabled={saving || !body.trim()}
            className="self-start rounded-full border border-foreground/15 bg-foreground/[0.08] px-5 py-2.5 text-xs font-medium text-foreground disabled:opacity-40"
          >
            {saving
              ? "Saving…"
              : `Save to ${activeJournal?.name ?? "unravel"}`}
          </button>
        </form>
      </div>
    </main>
  );
}
