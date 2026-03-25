import type { Thought, ThoughtLink } from "@/types/tether";
import type { GraphLink, GraphNode } from "@/components/web/force-graph-canvas";

export function buildGraphData(
  thoughts: Thought[],
  manualLinks: ThoughtLink[],
  timeThread: boolean,
  journalNameById: Map<string, string>,
): { nodes: GraphNode[]; links: GraphLink[] } {
  const nodes: GraphNode[] = thoughts.map((t) => ({
    id: t.id,
    journalId: t.journalId,
    journalName: journalNameById.get(t.journalId) ?? "Unravel",
    label: (t.title ? `${t.title} — ${t.preview}` : t.preview).slice(0, 88),
    createdAt: t.createdAt,
  }));

  const links: GraphLink[] = manualLinks.map((l) => ({
    source: l.fromThoughtId,
    target: l.toThoughtId,
    kind: "manual",
  }));

  if (timeThread) {
    const byJournal = new Map<string, Thought[]>();
    for (const t of thoughts) {
      const list = byJournal.get(t.journalId) ?? [];
      list.push(t);
      byJournal.set(t.journalId, list);
    }
    for (const group of byJournal.values()) {
      if (group.length < 2) continue;
      const sorted = [...group].sort((a, b) => a.createdAt - b.createdAt);
      for (let i = 0; i < sorted.length - 1; i++) {
        links.push({
          source: sorted[i].id,
          target: sorted[i + 1].id,
          kind: "time",
        });
      }
    }
  }

  return { nodes, links };
}
