"use client";

import dynamic from "next/dynamic";
import { forceX, forceY } from "d3-force-3d";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import type { ForceGraphMethods } from "react-force-graph-2d";
import { journalNodeFill } from "@/lib/journal-colors";

const ForceGraph2D = dynamic(
  () => import("react-force-graph-2d").then((m) => m.default),
  { ssr: false, loading: () => null },
);

/** Same coordinate system as d3 link distance (~30 default); keep moderate so zoom-to-fit stays readable. */
const LINK_DIST_TIME = 48;
const LINK_DIST_MANUAL = 30;
/** No global many-body tug between separate constellations. */
const CHARGE_STRENGTH = 0;
/** Must match `nodeRelSize` on ForceGraph2D — used in `nodeVal` so bbox includes labels below the dot. */
const NODE_REL_SIZE = 4;
const ZOOM_TO_FIT_PADDING = 44;
const ZOOM_TO_FIT_MS = 480;
const FIT_DEBOUNCE_MS = 140;
const ORDER_X_STRENGTH = 0.12;
const ORDER_Y_STRENGTH = 0.08;

export type GraphNode = {
  id: string;
  journalId: string;
  journalName: string;
  label: string;
  createdAt: number;
};

export type GraphLink = {
  source: string;
  target: string;
  kind: "manual" | "time";
};

type ForceGraphCanvasProps = {
  nodes: GraphNode[];
  links: GraphLink[];
  onNodeClick: (id: string) => void;
};

export function ForceGraphCanvas({
  nodes,
  links,
  onNodeClick,
}: ForceGraphCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
  const shouldZoomToFitRef = useRef(true);
  const fitDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graphOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragTranslateRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const [dims, setDims] = useState({ w: 320, h: 400 });
  const [dark, setDark] = useState(false);

  useEffect(() => {
    shouldZoomToFitRef.current = true;
  }, [nodes, links, dims.w, dims.h]);

  useEffect(() => {
    return () => {
      if (fitDebounceRef.current) clearTimeout(fitDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setDark(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const sync = () => {
      const { clientWidth, clientHeight } = el;
      if (clientWidth > 0 && clientHeight > 0) {
        setDims({ w: clientWidth, h: clientHeight });
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let attempts = 0;
    const maxAttempts = 24;

    const applyForces = () => {
      if (cancelled) return;
      const fg = fgRef.current;
      if (!fg) {
        attempts += 1;
        if (attempts < maxAttempts) {
          raf = requestAnimationFrame(applyForces);
        }
        return;
      }

      const linkForce = fg.d3Force("link");
      if (linkForce && typeof linkForce.distance === "function") {
        linkForce.distance((link: object) => {
          const l = link as GraphLink;
          return l.kind === "time" ? LINK_DIST_TIME : LINK_DIST_MANUAL;
        });
      }

      const charge = fg.d3Force("charge");
      if (charge && typeof charge.strength === "function") {
        charge.strength(CHARGE_STRENGTH);
      }
      fg.d3Force("center", null);

      const createdMin = Math.min(...nodes.map((n) => n.createdAt));
      const createdMax = Math.max(...nodes.map((n) => n.createdAt));
      const toOrderedX = (createdAt: number) => {
        if (createdMax === createdMin) return 0;
        const ratio = (createdAt - createdMin) / (createdMax - createdMin);
        const span = Math.max(140, nodes.length * 22);
        const half = span / 2;
        return -half + ratio * span;
      };
      fg.d3Force(
        "x-order",
        forceX<GraphNode>((n) => toOrderedX(n.createdAt) + graphOffsetRef.current.x).strength(
          ORDER_X_STRENGTH,
        ),
      );
      fg.d3Force(
        "y-order",
        forceY<GraphNode>(() => graphOffsetRef.current.y).strength(ORDER_Y_STRENGTH),
      );

      fg.d3Force(
        "collide",
        createSameJournalCollideForce((n) => nodeCollideRadius(n), 0.8),
      );

      fg.d3ReheatSimulation();
    };

    raf = requestAnimationFrame(applyForces);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [nodes, links, dims.w, dims.h]);

  const handleClick = useCallback(
    (node: object) => {
      const n = node as GraphNode;
      if (n?.id) onNodeClick(n.id);
    },
    [onNodeClick],
  );

  const handleNodeDrag = useCallback(
    (node: object, translate: { x?: number; y?: number }) => {
      const dragged = node as SimNode;
      if (!dragged.id || !dragged.journalId) return;
      const cur = { x: translate.x ?? 0, y: translate.y ?? 0 };
      const prev = dragTranslateRef.current.get(dragged.id) ?? { x: 0, y: 0 };
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      dragTranslateRef.current.set(dragged.id, cur);
      if (dx === 0 && dy === 0) return;
      graphOffsetRef.current = {
        x: graphOffsetRef.current.x + dx,
        y: graphOffsetRef.current.y + dy,
      };
      const simNodes = nodes as SimNode[];
      for (const n of simNodes) {
        if (typeof n.x === "number") n.x += dx;
        if (typeof n.y === "number") n.y += dy;
        n.vx = 0;
        n.vy = 0;
      }
      fgRef.current?.d3ReheatSimulation();
    },
    [nodes],
  );

  const handleNodeDragEnd = useCallback((node: object) => {
    const dragged = node as GraphNode;
    if (!dragged.id) return;
    dragTranslateRef.current.delete(dragged.id);
  }, []);

  const onEngineStop = useCallback(() => {
    if (!shouldZoomToFitRef.current) return;
    if (nodes.length === 0) {
      shouldZoomToFitRef.current = false;
      return;
    }
    if (fitDebounceRef.current) clearTimeout(fitDebounceRef.current);
    fitDebounceRef.current = setTimeout(() => {
      fitDebounceRef.current = null;
      const fg = fgRef.current;
      if (!fg || !shouldZoomToFitRef.current) return;
      shouldZoomToFitRef.current = false;
      fg.zoomToFit(ZOOM_TO_FIT_MS, ZOOM_TO_FIT_PADDING);
    }, FIT_DEBOUNCE_MS);
  }, [nodes.length]);

  const fgData = { nodes, links };

  return (
    <div
      ref={wrapRef}
      className="relative h-[min(70vh,36rem)] min-h-[22rem] w-full flex-1"
    >
      {dims.w > 0 && dims.h > 0 ? (
        <ForceGraph2D
          ref={fgRef as MutableRefObject<ForceGraphMethods | undefined>}
          width={dims.w}
          height={dims.h}
          graphData={fgData}
          onEngineStop={onEngineStop}
          nodeRelSize={NODE_REL_SIZE}
          nodeVal={(node) => nodeBBoxVal(node as GraphNode)}
          nodeId="id"
          linkSource="source"
          linkTarget="target"
          nodeLabel={() => ""}
          onNodeClick={handleClick}
          onNodeDrag={handleNodeDrag}
          onNodeDragEnd={handleNodeDragEnd}
          backgroundColor="transparent"
          linkColor={(link) =>
            (link as GraphLink).kind === "time"
              ? dark
                ? "rgba(180,175,168,0.2)"
                : "rgba(110,105,98,0.22)"
              : dark
                ? "rgba(180,170,155,0.45)"
                : "rgba(125,117,104,0.5)"
          }
          linkWidth={(link) => ((link as GraphLink).kind === "time" ? 1 : 1.5)}
          nodeCanvasObject={(node, ctx, globalScale) => {
            const n = node as GraphNode & { x?: number; y?: number };
            const r = 5 / globalScale;
            ctx.beginPath();
            ctx.arc(n.x ?? 0, n.y ?? 0, r, 0, 2 * Math.PI);
            ctx.fillStyle = journalNodeFill(n.journalId, dark);
            ctx.fill();
            const dotDateSize = 6 / globalScale;
            ctx.font = `${dotDateSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillStyle = dark
              ? "rgba(235,230,222,0.78)"
              : "rgba(42,38,34,0.76)";
            ctx.fillText(formatDotDate(n.createdAt), n.x ?? 0, (n.y ?? 0) - r - 1.5);
            const fontSize = 9 / globalScale;
            ctx.font = `${fontSize}px system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillStyle = dark
              ? "rgba(235,230,222,0.88)"
              : "rgba(42,38,34,0.82)";
            const lines = wrapLabel(n.label, 28);
            lines.forEach((line, i) => {
              ctx.fillText(
                line,
                n.x ?? 0,
                (n.y ?? 0) + r + 2 + i * fontSize * 1.2,
              );
            });
          }}
          nodePointerAreaPaint={(node, color, ctx) => {
            const n = node as GraphNode & { x?: number; y?: number };
            ctx.fillStyle = color;
            const r = 12;
            ctx.beginPath();
            ctx.arc(n.x ?? 0, n.y ?? 0, r, 0, 2 * Math.PI);
            ctx.fill();
          }}
        />
      ) : null}
    </div>
  );
}

function wrapLabel(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

/**
 * Collision in graph space must stay on the same scale as link distance (~30–60).
 * The previous formula used screen-like units and blew up the bbox (tiny zoom, “outside the box”).
 */
function nodeCollideRadius(n: GraphNode): number {
  const lines = wrapLabel(n.label, 28);
  const maxLen = Math.max(8, ...lines.map((l) => l.length));
  return Math.min(34, 5.8 + maxLen * 0.46 + lines.length * 4);
}

/**
 * `getGraphBbox` / `zoomToFit` only see node centers + sqrt(nodeVal)*nodeRelSize.
 * Labels are drawn below the dot, so we inflate val so the fitted view keeps text on-canvas.
 */
function nodeBBoxVal(n: GraphNode): number {
  const lines = wrapLabel(n.label, 28);
  const maxLen = Math.max(8, ...lines.map((l) => l.length));
  const approxR =
    15 +
    lines.length * 13 +
    Math.min(maxLen, 28) * 0.32;
  return Math.max(9, (approxR / NODE_REL_SIZE) ** 2);
}

type SimNode = GraphNode & {
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
};

function createSameJournalCollideForce(
  radiusFor: (n: GraphNode) => number,
  strength = 1,
): {
  (alpha: number): void;
  initialize(nodes: object[]): void;
} {
  let nodes: SimNode[] = [];
  const force = (alpha: number) => {
    if (nodes.length < 2) return;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const ax = a.x ?? 0;
      const ay = a.y ?? 0;
      const ar = radiusFor(a);
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (a.journalId !== b.journalId) continue;
        const bx = b.x ?? 0;
        const by = b.y ?? 0;
        const br = radiusFor(b);
        let dx = bx - ax;
        let dy = by - ay;
        let dist = Math.hypot(dx, dy);
        const minDist = ar + br;
        if (dist >= minDist || dist === 0) {
          if (dist !== 0) continue;
          dx = 0.01;
          dy = 0;
          dist = 0.01;
        }
        const overlap = (minDist - dist) / dist;
        const pushX = dx * overlap * 0.5 * strength * alpha;
        const pushY = dy * overlap * 0.5 * strength * alpha;
        a.vx = (a.vx ?? 0) - pushX;
        a.vy = (a.vy ?? 0) - pushY;
        b.vx = (b.vx ?? 0) + pushX;
        b.vy = (b.vy ?? 0) + pushY;
      }
    }
  };
  force.initialize = (nextNodes: object[]) => {
    nodes = nextNodes as SimNode[];
  };
  return force;
}

function formatDotDate(ts: number): string {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear() % 100).padStart(2, "0");
  return `${dd}${mm}${yy}`;
}
