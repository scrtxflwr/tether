"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { useJournal } from "@/context/journal-context";
import type { Journal } from "@/types/tether";

export function JournalSwitcher({ disabled }: { disabled?: boolean }) {
  const {
    ready,
    journals,
    activeJournalId,
    setActiveJournalId,
    createJournal,
    renameJournal,
    deleteJournal,
  } = useJournal();

  const selectId = useId();
  const [manageOpen, setManageOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onSelectChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const id = e.target.value;
      if (id) setActiveJournalId(id);
    },
    [setActiveJournalId],
  );

  const onCreate = useCallback(async () => {
    setError(null);
    try {
      await createJournal(newName || "Untitled");
      setNewName("");
      setManageOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create");
    }
  }, [createJournal, newName]);

  useEffect(() => {
    if (!manageOpen) setError(null);
  }, [manageOpen]);

  if (!ready || disabled) return null;

  return (
    <div className="border-b border-foreground/10 bg-background/60 px-4 py-3 backdrop-blur-sm sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <label
            htmlFor={selectId}
            className="shrink-0 font-sans text-[0.65rem] uppercase tracking-[0.25em] text-muted"
          >
            Unravel
          </label>
          <select
            id={selectId}
            value={activeJournalId ?? ""}
            onChange={onSelectChange}
            className="w-full min-w-0 rounded-lg border border-foreground/10 bg-background px-3 py-2 font-serif text-sm text-foreground sm:max-w-xs"
          >
            {journals.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setManageOpen((o) => !o)}
          className="shrink-0 self-start rounded-full border border-foreground/12 px-4 py-2 font-sans text-xs font-medium uppercase tracking-[0.15em] text-muted transition-colors hover:border-foreground/20 hover:text-foreground sm:self-auto"
        >
          {manageOpen ? "Close" : "Manage unravels"}
        </button>
      </div>

      {manageOpen ? (
        <div
          className="mx-auto mt-4 max-w-5xl rounded-xl border border-foreground/10 bg-foreground/[0.03] p-4"
          role="region"
          aria-label="Manage unravels"
        >
          <ul className="space-y-4">
            {journals.map((j) => (
              <ManageJournalRow
                key={j.id}
                journal={j}
                canDelete={journals.length > 1}
                onRename={(name) => renameJournal(j.id, name)}
                onDelete={() => deleteJournal(j.id)}
              />
            ))}
          </ul>
          <div className="mt-6 border-t border-foreground/10 pt-4">
            <p className="font-sans text-[0.65rem] uppercase tracking-[0.2em] text-muted">
              New unravel
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name (e.g. Work, Health, Dreams)"
                className="w-full flex-1 rounded-lg border border-foreground/10 bg-background px-3 py-2 text-sm text-foreground"
              />
              <button
                type="button"
                onClick={() => void onCreate()}
                className="rounded-full border border-foreground/15 bg-foreground/[0.06] px-4 py-2 text-xs font-medium uppercase tracking-wider text-foreground"
              >
                Create & switch
              </button>
            </div>
          </div>
          {error ? (
            <p className="mt-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ManageJournalRow({
  journal,
  canDelete,
  onRename,
  onDelete,
}: {
  journal: Journal;
  canDelete: boolean;
  onRename: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(journal.name);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setName(journal.name);
  }, [journal.name]);

  const save = async () => {
    if (name.trim() === journal.name) return;
    setSaving(true);
    try {
      await onRename(name);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-foreground/8 bg-background/50 p-3 sm:flex-row sm:items-center sm:gap-3">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="min-w-0 flex-1 rounded-md border border-foreground/10 bg-background px-2 py-1.5 text-sm"
        aria-label={`Rename ${journal.name}`}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving || !name.trim() || name.trim() === journal.name}
          onClick={() => void save()}
          className="rounded-full border border-foreground/12 px-3 py-1 text-xs uppercase tracking-wider text-foreground disabled:opacity-40"
        >
          Rename
        </button>
        {canDelete ? (
          <>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-full border border-red-900/25 px-3 py-1 text-xs uppercase tracking-wider text-red-800 dark:text-red-300"
              >
                Delete
              </button>
            ) : (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted">Erase all entries?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    setDeleting(true);
                    void onDelete().finally(() => {
                      setDeleting(false);
                      setConfirmDelete(false);
                    });
                  }}
                  className="rounded-full bg-red-900/90 px-3 py-1 text-xs text-white"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-muted underline"
                >
                  Cancel
                </button>
              </span>
            )}
          </>
        ) : null}
      </div>
    </li>
  );
}
