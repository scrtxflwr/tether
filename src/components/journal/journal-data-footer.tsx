"use client";

import { useCallback, useRef, useState } from "react";
import { exportAll, importData } from "@/lib/tether-db";
import { useJournal } from "@/context/journal-context";
import type { TetherExportFile } from "@/types/tether";

type JournalDataFooterProps = {
  onImported: () => void;
};

export function JournalDataFooter({ onImported }: JournalDataFooterProps) {
  const { refreshJournals } = useJournal();
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const download = useCallback(async () => {
    setMessage(null);
    try {
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tether-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage("Export downloaded.");
    } catch {
      setMessage("Could not export.");
    }
  }, []);

  const onFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      setMessage(null);
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as TetherExportFile;
        await importData(parsed);
        await refreshJournals();
        onImported();
        setMessage("Import merged into your unravels.");
      } catch {
        setMessage("That file is not a valid Tether export.");
      }
    },
    [onImported, refreshJournals],
  );

  return (
    <footer className="mt-16 border-t border-foreground/10 pt-8 pb-2">
      <h2 className="font-sans text-[0.65rem] uppercase tracking-[0.25em] text-muted">
        Your data
      </h2>
      <p className="mt-2 max-w-md text-xs text-muted">
        Everything lives in your browser. Export occasionally so you always
        have a copy.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void download()}
          className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-medium uppercase tracking-wider text-foreground hover:bg-foreground/[0.05]"
        >
          Export JSON
        </button>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-medium uppercase tracking-wider text-foreground hover:bg-foreground/[0.05]"
        >
          Import JSON
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => void onFile(e)}
        />
      </div>
      {message ? (
        <p className="mt-3 text-xs text-muted" role="status">
          {message}
        </p>
      ) : null}
    </footer>
  );
}
