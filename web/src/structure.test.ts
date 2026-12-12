import { expect, test } from "vitest";
import type { Report } from "./api";
import { segmentsOf } from "./fields";
import { structureOf } from "./structure";
import type { Node } from "./structure";

const absent = (key: string) => ({ key, pages: [1], evidence: [{ page: 1, excerpt: key }] });

function outline(nodes: Node[]): unknown[] {
  return nodes.map((node) =>
    node.kind === "loop" ? { [node.id]: outline(node.nodes) } : `${node.segment.key.segment}:${node.mark}`,
  );
}

test("segments are nested in their loops in message order", () => {
  const report: Report = {
    left: "a",
    right: "b",
    findings: [],
    left_only: [absent("ST@010"), absent("0100:N1@050"), absent("0200/0205:AT7@140"), absent("0200:K1@170")],
    right_only: [absent("0200/0205:MS1@143"), absent("SE@610")],
  };
  expect(outline(structureOf(segmentsOf(report)))).toEqual([
    "ST:left",
    { "0100": ["N1:left"] },
    { "0200": [{ "0205": ["AT7:left", "MS1:right"] }, "K1:left"] },
    "SE:right",
  ]);
});
