import Dexie, { type EntityTable } from "dexie";
import type {
  Journal,
  Thought,
  ThoughtLink,
  TetherExportFile,
  TetherExportV1,
  TetherExportV2,
} from "@/types/tether";
import { makePreview } from "@/lib/tether-preview";

class TetherDexie extends Dexie {
  journals!: EntityTable<Journal, "id">;
  thoughts!: EntityTable<Thought, "id">;
  links!: EntityTable<ThoughtLink, "id">;

  constructor() {
    super("TetherDB");

    this.version(1).stores({
      thoughts: "id, createdAt",
      links: "id, fromThoughtId, toThoughtId",
    });

    this.version(2)
      .stores({
        journals: "id, createdAt",
        thoughts: "id, journalId, createdAt, [journalId+createdAt]",
        links: "id, fromThoughtId, toThoughtId",
      })
      .upgrade(async (tx) => {
        const jid = crypto.randomUUID();
        const now = Date.now();
        await tx.table("journals").add({
          id: jid,
          name: "Main",
          createdAt: now,
          updatedAt: now,
        });
        await tx
          .table("thoughts")
          .toCollection()
          .modify((t: Record<string, unknown>) => {
            t.journalId = jid;
          });
      });
  }
}

const db = new TetherDexie();

export function getDb(): TetherDexie {
  return db;
}

/** Ensures at least one journal exists (fresh DB at v2 skips Dexie upgrade). */
export async function ensureDefaultJournal(): Promise<Journal> {
  const n = await db.journals.count();
  if (n > 0) {
    const first = await db.journals.orderBy("createdAt").first();
    if (first) return first;
  }
  const now = Date.now();
  const j: Journal = {
    id: crypto.randomUUID(),
    name: "Main",
    createdAt: now,
    updatedAt: now,
  };
  await db.journals.add(j);
  return j;
}

export async function listJournals(): Promise<Journal[]> {
  return db.journals.orderBy("createdAt").toArray();
}

export async function getJournal(id: string): Promise<Journal | undefined> {
  return db.journals.get(id);
}

export async function createJournal(name: string): Promise<Journal> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Unravel name cannot be empty");
  const now = Date.now();
  const j: Journal = {
    id: crypto.randomUUID(),
    name: trimmed,
    createdAt: now,
    updatedAt: now,
  };
  await db.journals.add(j);
  return j;
}

export async function renameJournal(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Unravel name cannot be empty");
  const j = await db.journals.get(id);
  if (!j) throw new Error("Unravel not found");
  await db.journals.update(id, { name: trimmed, updatedAt: Date.now() });
}

export async function deleteJournal(journalId: string): Promise<void> {
  if ((await db.journals.count()) <= 1) {
    throw new Error("Cannot delete the last unravel");
  }
  await db.transaction("rw", db.thoughts, db.links, db.journals, async () => {
    const thoughtIds = await db.thoughts
      .where("journalId")
      .equals(journalId)
      .primaryKeys();
    for (const tid of thoughtIds) {
      await db.links.where("fromThoughtId").equals(tid).delete();
      await db.links.where("toThoughtId").equals(tid).delete();
      await db.thoughts.delete(tid);
    }
    await db.journals.delete(journalId);
  });
}

export async function createThought(
  journalId: string,
  body: string,
  title?: string,
): Promise<Thought> {
  const j = await db.journals.get(journalId);
  if (!j) throw new Error("Unravel not found");
  const trimmed = body.trim();
  if (!trimmed) {
    throw new Error("Thought cannot be empty");
  }
  const now = Date.now();
  const thought: Thought = {
    id: crypto.randomUUID(),
    journalId,
    body: trimmed,
    preview: makePreview(trimmed),
    title: title?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  await db.thoughts.add(thought);
  return thought;
}

export async function listThoughts(journalId: string): Promise<Thought[]> {
  const rows = await db.thoughts.where("journalId").equals(journalId).toArray();
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

/** All thoughts across every journal (e.g. combined constellation). */
export async function listAllThoughts(): Promise<Thought[]> {
  const rows = await db.thoughts.toArray();
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getThought(id: string): Promise<Thought | undefined> {
  return db.thoughts.get(id);
}

export async function updateThought(
  id: string,
  patch: {
    body?: string;
    title?: string | null;
    createdAt?: number;
  },
): Promise<void> {
  const existing = await db.thoughts.get(id);
  if (!existing) throw new Error("Thought not found");
  const now = Date.now();
  const body =
    patch.body !== undefined ? patch.body.trim() : existing.body;
  if (!body) throw new Error("Thought cannot be empty");
  const title =
    patch.title === null
      ? undefined
      : patch.title !== undefined
        ? patch.title.trim() || undefined
        : existing.title;
  let createdAt = existing.createdAt;
  if (patch.createdAt !== undefined) {
    if (
      typeof patch.createdAt !== "number" ||
      !Number.isFinite(patch.createdAt)
    ) {
      throw new Error("Invalid date");
    }
    createdAt = patch.createdAt;
  }
  await db.thoughts.update(id, {
    body,
    preview: makePreview(body),
    title,
    createdAt,
    updatedAt: now,
  });
}

/**
 * Assigns the thought to another journal. Removes all links touching this
 * thought (links cannot span journals).
 */
export async function moveThoughtToJournal(
  thoughtId: string,
  targetJournalId: string,
): Promise<void> {
  await db.transaction("rw", db.thoughts, db.journals, db.links, async () => {
    const thought = await db.thoughts.get(thoughtId);
    if (!thought) throw new Error("Thought not found");
    const target = await db.journals.get(targetJournalId);
    if (!target) throw new Error("Unravel not found");
    if (thought.journalId === targetJournalId) return;
    await db.links.where("fromThoughtId").equals(thoughtId).delete();
    await db.links.where("toThoughtId").equals(thoughtId).delete();
    await db.thoughts.update(thoughtId, {
      journalId: targetJournalId,
      updatedAt: Date.now(),
    });
  });
}

export async function deleteThought(id: string): Promise<void> {
  await db.transaction("rw", db.thoughts, db.links, async () => {
    await db.links.where("fromThoughtId").equals(id).delete();
    await db.links.where("toThoughtId").equals(id).delete();
    await db.thoughts.delete(id);
  });
}

export async function listLinksForJournal(
  journalId: string,
): Promise<ThoughtLink[]> {
  const thoughtIds = new Set(
    await db.thoughts.where("journalId").equals(journalId).primaryKeys(),
  );
  const all = await db.links.toArray();
  return all.filter(
    (l) =>
      thoughtIds.has(l.fromThoughtId) && thoughtIds.has(l.toThoughtId),
  );
}

/** @deprecated use listLinksForJournal */
export async function listLinks(): Promise<ThoughtLink[]> {
  return db.links.toArray();
}

export async function addLink(
  fromThoughtId: string,
  toThoughtId: string,
  note?: string,
): Promise<ThoughtLink> {
  if (fromThoughtId === toThoughtId) {
    throw new Error("Cannot link a thought to itself");
  }
  const [a, b] = await Promise.all([
    db.thoughts.get(fromThoughtId),
    db.thoughts.get(toThoughtId),
  ]);
  if (!a || !b) throw new Error("One or both thoughts are missing");
  if (a.journalId !== b.journalId) {
    throw new Error("Thoughts must be in the same unravel to link");
  }
  const dup = await db.links
    .filter(
      (l) =>
        l.fromThoughtId === fromThoughtId && l.toThoughtId === toThoughtId,
    )
    .first();
  if (dup) return dup;
  const link: ThoughtLink = {
    id: crypto.randomUUID(),
    fromThoughtId,
    toThoughtId,
    createdAt: Date.now(),
    note: note?.trim() || undefined,
  };
  await db.links.add(link);
  return link;
}

export async function deleteLink(id: string): Promise<void> {
  await db.links.delete(id);
}

export async function exportAll(): Promise<TetherExportV2> {
  const [journals, thoughts, links] = await Promise.all([
    db.journals.toArray(),
    db.thoughts.toArray(),
    db.links.toArray(),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    journals,
    thoughts,
    links,
  };
}

export async function importData(data: TetherExportFile): Promise<void> {
  if (data.version === 2) {
    await importV2(data);
    return;
  }
  if (data.version === 1) {
    await importV1(data);
    return;
  }
  throw new Error("Invalid Tether export file");
}

async function importV2(data: TetherExportV2): Promise<void> {
  if (
    !Array.isArray(data.journals) ||
    !Array.isArray(data.thoughts) ||
    !Array.isArray(data.links)
  ) {
    throw new Error("Invalid Tether export file");
  }
  await db.transaction("rw", db.journals, db.thoughts, db.links, async () => {
    for (const j of data.journals) {
      await db.journals.put(j);
    }
    for (const t of data.thoughts) {
      await db.thoughts.put(t);
    }
    for (const l of data.links) {
      await db.links.put(l);
    }
  });
}

async function importV1(data: TetherExportV1): Promise<void> {
  if (!Array.isArray(data.thoughts) || !Array.isArray(data.links)) {
    throw new Error("Invalid Tether export file");
  }
  const now = Date.now();
  const jid = crypto.randomUUID();
  const journal: Journal = {
    id: jid,
    name: "Imported",
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction("rw", db.journals, db.thoughts, db.links, async () => {
    await db.journals.add(journal);
    for (const t of data.thoughts) {
      const thought: Thought = {
        ...t,
        journalId: jid,
      };
      await db.thoughts.put(thought);
    }
    for (const l of data.links) {
      await db.links.put(l);
    }
  });
}

export async function clearAllData(): Promise<void> {
  await db.transaction("rw", db.thoughts, db.links, db.journals, async () => {
    await db.links.clear();
    await db.thoughts.clear();
    await db.journals.clear();
  });
}
