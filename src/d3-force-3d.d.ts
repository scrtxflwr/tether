declare module "d3-force-3d" {
  export interface ForceCollide<NodeDatum = unknown> {
    (alpha: number): void;
    radius(
      radius: number | ((node: NodeDatum, i: number, nodes: NodeDatum[]) => number),
    ): this;
    iterations(iterations: number): this;
  }

  export function forceCollide<NodeDatum = unknown>(): ForceCollide<NodeDatum>;
}
