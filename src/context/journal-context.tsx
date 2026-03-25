"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createJournal as dbCreateJournal,
  deleteJournal as dbDeleteJournal,
  ensureDefaultJournal,
  listJournals,
  renameJournal as dbRenameJournal,
} from "@/lib/tether-db";
import {
  readActiveJournalId,
  writeActiveJournalId,
} from "@/lib/active-journal-storage";
import type { Journal } from "@/types/tether";

type JournalContextValue = {
  ready: boolean;
  journals: Journal[];
  activeJournalId: string | null;
  activeJournal: Journal | null;
  setActiveJournalId: (id: string) => void;
  refreshJournals: () => Promise<Journal[]>;
  createJournal: (name: string) => Promise<Journal>;
  renameJournal: (id: string, name: string) => Promise<void>;
  deleteJournal: (id: string) => Promise<void>;
};

const JournalContext = createContext<JournalContextValue | null>(null);

export function JournalProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [journals, setJournals] = useState<Journal[]>([]);
  const [activeJournalId, setActiveJournalIdState] = useState<string | null>(
    null,
  );

  const refreshJournals = useCallback(async () => {
    await ensureDefaultJournal();
    const list = await listJournals();
    setJournals(list);
    return list;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await refreshJournals();
        if (cancelled) return;
        let active = readActiveJournalId();
        if (!active || !list.some((j) => j.id === active)) {
          active = list[0]?.id ?? null;
          if (active) writeActiveJournalId(active);
        }
        setActiveJournalIdState(active);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshJournals]);

  const setActiveJournalId = useCallback((id: string) => {
    writeActiveJournalId(id);
    setActiveJournalIdState(id);
  }, []);

  const createJournal = useCallback(
    async (name: string) => {
      const j = await dbCreateJournal(name);
      await refreshJournals();
      setActiveJournalId(j.id);
      return j;
    },
    [refreshJournals, setActiveJournalId],
  );

  const renameJournal = useCallback(
    async (id: string, name: string) => {
      await dbRenameJournal(id, name);
      await refreshJournals();
    },
    [refreshJournals],
  );

  const deleteJournal = useCallback(
    async (id: string) => {
      await dbDeleteJournal(id);
      const list = await refreshJournals();
      if (activeJournalId === id) {
        const next = list[0]?.id ?? null;
        if (next) setActiveJournalId(next);
        else setActiveJournalIdState(null);
      }
    },
    [activeJournalId, refreshJournals, setActiveJournalId],
  );

  const activeJournal = useMemo(
    () => journals.find((j) => j.id === activeJournalId) ?? null,
    [journals, activeJournalId],
  );

  const value = useMemo(
    () => ({
      ready,
      journals,
      activeJournalId,
      activeJournal,
      setActiveJournalId,
      refreshJournals,
      createJournal,
      renameJournal,
      deleteJournal,
    }),
    [
      ready,
      journals,
      activeJournalId,
      activeJournal,
      setActiveJournalId,
      refreshJournals,
      createJournal,
      renameJournal,
      deleteJournal,
    ],
  );

  return (
    <JournalContext.Provider value={value}>{children}</JournalContext.Provider>
  );
}

export function useJournal(): JournalContextValue {
  const ctx = useContext(JournalContext);
  if (!ctx) {
    throw new Error("useJournal must be used within JournalProvider");
  }
  return ctx;
}
