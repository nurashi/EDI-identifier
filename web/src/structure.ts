import { isInOneGuide } from "./fields";
import type { Field, Segment, Status } from "./fields";

export type Mark = "differ" | "review" | "left" | "right" | "both" | "agree";

export type Node =
  | { kind: "segment"; segment: Segment; mark: Mark; counts: Record<Status, number> }
  | { kind: "loop"; id: string; nodes: Node[] };

export const partsOf = ({ field, elements }: Segment): Field[] => (field ? [field, ...elements] : elements);

export function countsOf(segment: Segment): Record<Status, number> {
  const counts = { differ: 0, review: 0, left: 0, right: 0, agree: 0 };
  for (const { status } of isInOneGuide(segment) ? [segment.field!] : partsOf(segment)) counts[status]++;
  return counts;
}

export function markOf(counts: Record<Status, number>): Mark {
  if (counts.differ > 0) return "differ";
  if (counts.review > 0) return "review";
  if (counts.left > 0 && counts.right > 0) return "both";
  if (counts.left > 0) return "left";
  if (counts.right > 0) return "right";
  return "agree";
}

const startsWith = (loops: string[], prefix: string[]) => prefix.every((loop, i) => loops[i] === loop);

export function structureOf(segments: Segment[]): Node[] {
  const root: Node[] = [];
  const open: { loops: string[]; nodes: Node[] }[] = [{ loops: [], nodes: root }];
  for (const segment of segments) {
    const { loops } = segment.key;
    while (open.length > 1 && !startsWith(loops, open.at(-1)!.loops)) open.pop();
    for (let depth = open.at(-1)!.loops.length; depth < loops.length; depth++) {
      const loop: Node = { kind: "loop", id: loops[depth]!, nodes: [] };
      open.at(-1)!.nodes.push(loop);
      open.push({ loops: loops.slice(0, depth + 1), nodes: loop.nodes });
    }
    const counts = countsOf(segment);
    open.at(-1)!.nodes.push({ kind: "segment", segment, counts, mark: markOf(counts) });
  }
  return root;
}
