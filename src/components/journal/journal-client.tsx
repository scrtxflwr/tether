"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  addLink,
  deleteLink,
  deleteThought,
  getThought,
  listLinksForJournal,
  listThoughts,
  moveThoughtToJournal,
  updateThought,
} from "@/lib/tether-db";
import type { Thought, ThoughtLink } from "@/types/tether";
import { useJournal } from "@/context/journal-context";
import { JournalDataFooter } from "@/components/journal/journal-data-footer";
import {
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "@/lib/datetime-local";
import { formatThoughtWhen } from "@/lib/format-when";

export function JournalClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("id");
  const { ready, activeJournalId, activeJournal } = useJournal();
  const prevJournalRef = useRef<string | null>(null);

  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [links, setLinks] = useState<ThoughtLink[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!activeJournalId) return;
    const [t, l] = await Promise.all([
      listThoughts(activeJournalId),
      listLinksForJournal(activeJournalId),
    ]);
    setThoughts(t);
    setLinks(l);
  }, [activeJournalId]);

  useEffect(() => {
    if (!ready || !activeJournalId) return;
    if (prevJournalRef.current === null) {
      prevJournalRef.current = activeJournalId;
      return;
    }
    if (prevJournalRef.current !== activeJournalId) {
      prevJournalRef.current = activeJournalId;
      if (!selectedId) return;
      void (async () => {
        const t = await getThought(selectedId);
        if (!t || t.journalId !== activeJournalId) {
          router.replace("/unravel");
        }
      })();
    }
  }, [ready, activeJournalId, selectedId, router]);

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

  const select = useCallback(
    (id: string | null) => {
      if (id) router.push(`/unravel?id=${encodeURIComponent(id)}`);
      else router.push("/unravel");
    },
    [router],
  );

  if (!ready || !activeJournalId) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <p className="text-xs text-muted">Preparing your unravel…</p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <p className="text-xs text-muted">Opening your unravel…</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col px-6 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-10 sm:pt-8">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
        <header className="mb-8">
          <h1 className="font-serif text-xl font-normal text-foreground sm:text-2xl">
            Unravel
          </h1>
          <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-muted">
            in{" "}
            <span className="text-foreground/80">
              {activeJournal?.name ?? "…"}
            </span>
          </p>
        </header>

        {thoughts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-foreground/15 bg-foreground/[0.02] px-6 py-12 text-center">
            <p className="font-sans text-base text-foreground/90">
              This unravel is empty.
            </p>
            <p className="mt-3 text-xs text-muted">
              When you save a thought in this unravel, it will appear in this
              river of time.
            </p>
          </div>
        ) : selectedId ? (
          <ThoughtDetail
            key={selectedId}
            thoughtId={selectedId}
            thoughts={thoughts}
            links={links}
            onBack={() => select(null)}
            onRefresh={refresh}
            onDeleted={() => {
              void refresh();
              select(null);
            }}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {thoughts.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => select(t.id)}
                  className="w-full rounded-xl border border-foreground/10 bg-foreground/[0.02] px-4 py-4 text-left transition-[border-color,background-color] duration-[var(--transition-base)] hover:border-foreground/18 hover:bg-foreground/[0.04]"
                >
                  <span className="block font-sans text-[0.65rem] uppercase tracking-[0.2em] text-muted">
                    {formatThoughtWhen(t.createdAt)}
                  </span>
                  {t.title ? (
                    <span className="mt-1 block font-sans text-xs font-medium text-foreground">
                      {t.title}
                    </span>
                  ) : null}
                  <span className="mt-1 block font-sans text-xs leading-relaxed text-foreground/85 line-clamp-3">
                    {t.preview}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <JournalDataFooter onImported={() => void refresh()} />
      </div>
    </main>
  );
}

type ThoughtDetailProps = {
  thoughtId: string;
  thoughts: Thought[];
  links: ThoughtLink[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onDeleted: () => void;
};

function ThoughtDetail({
  thoughtId,
  thoughts,
  links,
  onBack,
  onRefresh,
  onDeleted,
}: ThoughtDetailProps) {
  const thought = thoughts.find((t) => t.id === thoughtId);
  const saveConfirmDialogRef = useRef<HTMLDialogElement>(null);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [entryDateLocal, setEntryDateLocal] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [linkTarget, setLinkTarget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [moveTargetJournalId, setMoveTargetJournalId] = useState("");
  const [moveBusy, setMoveBusy] = useState(false);
  const [moveConfirmOpen, setMoveConfirmOpen] = useState(false);
  const { journals, setActiveJournalId } = useJournal();

  /** Sync form from IndexedDB-backed list only when opening an entry or after a successful save (updatedAt). Avoids a second async fetch racing user edits. */
  useLayoutEffect(() => {
    if (!thought) return;
    setBody(thought.body);
    setTitle(thought.title ?? "");
    setEntryDateLocal(toDatetimeLocalValue(thought.createdAt));
  }, [thoughtId, thought?.updatedAt]);

  useEffect(() => {
    setMoveTargetJournalId("");
    setMoveConfirmOpen(false);
  }, [thoughtId]);

  if (!thought) {
    return (
      <div className="rounded-2xl border border-foreground/10 px-4 py-8 text-center">
        <p className="text-xs text-muted">This thought is not here anymore.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 text-xs text-accent underline-offset-4 hover:underline"
        >
          Back to unravel
        </button>
      </div>
    );
  }

  const outgoing = links.filter((l) => l.fromThoughtId === thoughtId);
  const incoming = links.filter((l) => l.toThoughtId === thoughtId);
  const others = thoughts.filter((t) => t.id !== thoughtId);

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      let createdAt = thought.createdAt;
      if (entryDateLocal.trim()) {
        try {
          createdAt = fromDatetimeLocalValue(entryDateLocal);
        } catch {
          setError("That date and time could not be read. Check the field or clear it to keep the previous date.");
          return;
        }
      }
      await updateThought(thoughtId, {
        body,
        title: title || null,
        createdAt,
      });
      await onRefresh();
      saveConfirmDialogRef.current?.showModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    await deleteThought(thoughtId);
    onDeleted();
  };

  const addConnection = async () => {
    if (!linkTarget) return;
    setError(null);
    try {
      await addLink(thoughtId, linkTarget);
      setLinkTarget("");
      await onRefresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add link");
    }
  };

  const removeLink = async (linkId: string) => {
    await deleteLink(linkId);
    await onRefresh();
  };

  const otherJournals = journals
    .filter((j) => j.id !== thought.journalId)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const linkCountForMove = outgoing.length + incoming.length;

  const runMove = async (targetJournalId: string) => {
    setError(null);
    setMoveBusy(true);
    try {
      await moveThoughtToJournal(thoughtId, targetJournalId);
      setMoveConfirmOpen(false);
      setMoveTargetJournalId("");
      setActiveJournalId(targetJournalId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not move entry");
    } finally {
      setMoveBusy(false);
    }
  };

  const requestMove = () => {
    if (!moveTargetJournalId) return;
    if (linkCountForMove > 0) setMoveConfirmOpen(true);
    else void runMove(moveTargetJournalId);
  };

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="self-start font-sans text-xs uppercase tracking-[0.2em] text-muted transition-colors hover:text-foreground"
      >
        ← All entries
      </button>

      <div>
        <label
          htmlFor="entry-datetime"
          className="block font-sans text-[0.65rem] uppercase tracking-[0.2em] text-muted"
        >
          Entry date
        </label>
        <input
          id="entry-datetime"
          type="datetime-local"
          value={entryDateLocal}
          onChange={(e) => setEntryDateLocal(e.target.value)}
          className="mt-2 w-full max-w-xs rounded-lg border border-foreground/10 bg-foreground/[0.03] px-3 py-2 font-sans text-xs text-foreground outline-none focus:border-foreground/20 focus:ring-1 focus:ring-accent/25"
        />
        <p className="mt-1.5 text-[0.6875rem] text-muted">
          {formatThoughtWhen(
            (() => {
              try {
                return fromDatetimeLocalValue(entryDateLocal);
              } catch {
                return thought.createdAt;
              }
            })(),
          )}
          {" · "}
          Adjust if you wrote this earlier or want it to sit differently in
          time.
        </p>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="mt-6 w-full border-b border-transparent bg-transparent font-sans text-base text-foreground outline-none placeholder:text-muted/50 focus:border-foreground/15"
          aria-label="Title"
        />
      </div>

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="min-h-[14rem] w-full resize-y rounded-xl border border-foreground/10 bg-foreground/[0.03] px-4 py-4 font-sans text-sm leading-relaxed text-foreground outline-none focus:border-foreground/20 focus:ring-1 focus:ring-accent/25"
      />

      {error ? (
        <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !body.trim()}
          className="rounded-full border border-foreground/15 bg-foreground/[0.08] px-5 py-2.5 text-xs font-medium text-foreground disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => setDeleteConfirm(true)}
          className="rounded-full border border-red-800/20 px-5 py-2.5 text-xs text-red-800 dark:text-red-300"
        >
          Delete
        </button>
      </div>

      <dialog
        ref={saveConfirmDialogRef}
        className="max-w-sm rounded-2xl border border-foreground/15 bg-background p-6 text-foreground shadow-[0_24px_60px_-12px_rgba(0,0,0,0.35)] backdrop:bg-black/25 backdrop:backdrop-blur-sm"
        aria-labelledby="save-confirm-title"
        aria-describedby="save-confirm-desc"
      >
        <h2
          id="save-confirm-title"
          className="font-sans text-base font-medium text-foreground"
        >
          Saved
        </h2>
        <p id="save-confirm-desc" className="mt-3 text-xs leading-relaxed text-muted">
          Your changes are stored on this device. You can keep editing or go
          back to the list whenever you like.
        </p>
        <form method="dialog" className="mt-6">
          <button
            type="submit"
            className="w-full rounded-full border border-foreground/15 bg-foreground/[0.08] py-3 font-sans text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.11]"
          >
            OK
          </button>
        </form>
      </dialog>

      {deleteConfirm ? (
        <div
          className="rounded-xl border border-foreground/15 bg-foreground/[0.04] p-4"
          role="alertdialog"
          aria-labelledby="delete-question"
        >
          <p id="delete-question" className="text-xs text-foreground">
            Remove this thought and its connections? This cannot be undone.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void remove()}
              className="rounded-full bg-red-900/90 px-4 py-2 text-xs font-medium uppercase tracking-wider text-white dark:bg-red-800"
            >
              Yes, delete
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirm(false)}
              className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-medium uppercase tracking-wider"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {otherJournals.length > 0 ? (
        <section
          className="border-t border-foreground/10 pt-6"
          aria-labelledby="move-journal-heading"
        >
          <h2
            id="move-journal-heading"
            className="font-sans text-[0.65rem] uppercase tracking-[0.25em] text-muted"
          >
            Move to another unravel
          </h2>
          <p className="mt-2 text-xs text-muted">
            This entry will leave{" "}
            <span className="text-foreground/85">
              {journals.find((j) => j.id === thought.journalId)?.name ?? "this unravel"}
            </span>
            .
            {linkCountForMove > 0
              ? " Links only exist between entries in the same unravel, so all connections to this entry will be removed."
              : null}
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="move-journal-pick" className="sr-only">
                Move to unravel
              </label>
              <select
                id="move-journal-pick"
                value={moveTargetJournalId}
                onChange={(e) => {
                  setMoveTargetJournalId(e.target.value);
                  setMoveConfirmOpen(false);
                }}
                className="w-full rounded-xl border border-foreground/10 bg-background px-3 py-2.5 font-sans text-xs text-foreground"
              >
                <option value="">Choose an unravel…</option>
                {otherJournals.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => requestMove()}
              disabled={!moveTargetJournalId || moveBusy}
              className="rounded-full border border-foreground/15 px-5 py-2.5 text-xs font-medium disabled:opacity-40"
            >
              {moveBusy ? "Moving…" : "Move here"}
            </button>
          </div>
          {moveConfirmOpen ? (
            <div
              className="mt-4 rounded-xl border border-foreground/15 bg-foreground/[0.04] p-4"
              role="alertdialog"
              aria-labelledby="move-confirm-q"
            >
              <p id="move-confirm-q" className="text-xs text-foreground">
                Remove {linkCountForMove}{" "}
                {linkCountForMove === 1 ? "connection" : "connections"} and move
                this entry?
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void runMove(moveTargetJournalId)}
                  disabled={moveBusy}
                  className="rounded-full border border-foreground/15 bg-foreground/[0.08] px-4 py-2 text-xs font-medium uppercase tracking-wider"
                >
                  Yes, move
                </button>
                <button
                  type="button"
                  onClick={() => setMoveConfirmOpen(false)}
                  className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-medium uppercase tracking-wider"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="border-t border-foreground/10 pt-6" aria-labelledby="links-heading">
        <h2 id="links-heading" className="font-sans text-[0.65rem] uppercase tracking-[0.25em] text-muted">
          Connections
        </h2>
        <p className="mt-2 text-xs text-muted">
          Link to another thought to weave your tether by meaning—not by
          algorithm.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="link-pick" className="sr-only">
              Connect to thought
            </label>
            <select
              id="link-pick"
              value={linkTarget}
              onChange={(e) => setLinkTarget(e.target.value)}
              className="w-full rounded-xl border border-foreground/10 bg-background px-3 py-2.5 font-sans text-xs text-foreground"
            >
              <option value="">Choose a thought…</option>
              {others.map((t) => (
                <option key={t.id} value={t.id}>
                  {(t.title || t.preview).slice(0, 72)}
                  {(t.title || t.preview).length > 72 ? "…" : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void addConnection()}
            disabled={!linkTarget}
            className="rounded-full border border-foreground/15 px-5 py-2.5 text-xs font-medium disabled:opacity-40"
          >
            Link
          </button>
        </div>

        {(outgoing.length > 0 || incoming.length > 0) && (
          <ul className="mt-6 space-y-2 text-xs">
            {outgoing.map((l) => {
              const target = thoughts.find((x) => x.id === l.toThoughtId);
              return (
                <li
                  key={l.id}
                  className="flex items-start justify-between gap-2 rounded-lg bg-foreground/[0.03] px-3 py-2"
                >
                  <span className="text-muted">
                    →{" "}
                    <span className="text-foreground/90">
                      {target?.title || target?.preview || "Unknown"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeLink(l.id)}
                    className="shrink-0 text-xs uppercase tracking-wider text-muted hover:text-foreground"
                  >
                    Remove
                  </button>
                </li>
              );
            })}
            {incoming.map((l) => {
              const source = thoughts.find((x) => x.id === l.fromThoughtId);
              return (
                <li
                  key={l.id}
                  className="flex items-start justify-between gap-2 rounded-lg bg-foreground/[0.03] px-3 py-2"
                >
                  <span className="text-muted">
                    ←{" "}
                    <span className="text-foreground/90">
                      {source?.title || source?.preview || "Unknown"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeLink(l.id)}
                    className="shrink-0 text-xs uppercase tracking-wider text-muted hover:text-foreground"
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
