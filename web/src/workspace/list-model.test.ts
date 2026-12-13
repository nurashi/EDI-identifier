import { expect, test } from "vitest";
import type { Finding, Report } from "../api";
import { segmentsOf } from "../fields";
import { listModel } from "./list-model";

const finding = (key: string, verdict: Finding["verdict"]): Finding => ({
  left_key: key,
  right_key: key,
  alignment: "exact",
  category: "usage",
  verdict,
  left: "",
  right: "",
  left_value: { level: "required" },
  right_value: { level: verdict === "same" ? "required" : "optional" },
  left_pages: [1],
  right_pages: [2],
  left_evidence: [{ page: 1, excerpt: "B1002 145 Shipment Identification Number M AN 1/30" }],
  right_evidence: [{ page: 2, excerpt: "B1002 145 Shipment Identification Number M AN 1/30" }],
});

const report: Report = {
  left: "a",
  right: "b",
  findings: [finding("B10@020/B1002", "different"), finding("B10@020/B1001", "same"), finding("SE@610/SE01", "same")],
  left_only: [],
  right_only: [],
};

test("differences come first and the same rules stay folded until opened", () => {
  const segments = segmentsOf(report);
  const folded = listModel(segments, "", new Set());
  expect(folded.blocks.map((block) => block.kind)).toEqual(["segment", "same"]);
  expect(folded.order.map((field) => field.key.name)).toEqual(["B1002"]);
  const opened = listModel(segments, "", new Set([segments[0]!.id, "same"]));
  expect(opened.order.map((field) => field.key.name)).toEqual(["B1002", "B1001", "SE01"]);
});

test("the search matches element IDs, names and segments", () => {
  const segments = segmentsOf(report);
  expect(listModel(segments, "shipment identification", new Set()).order.map((field) => field.key.name)).toEqual([
    "B1002",
  ]);
  expect(listModel(segments, "trailer", new Set(["same"])).blocks.map((block) => block.kind)).toEqual(["same"]);
  expect(listModel(segments, "nothing", new Set()).blocks).toEqual([]);
});
