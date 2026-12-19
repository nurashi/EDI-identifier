import { expect, test } from "vitest";
import type { Finding, Report } from "../api";
import { fieldsOf, segmentsOf } from "../fields";
import { listModel, propertyCounts } from "./list-model";
import type { Filter, Property, Result } from "./list-model";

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

const wide: Report = {
  ...report,
  findings: [
    ...report.findings,
    finding("B10@020/B1004", "review"),
    { ...finding("AT7@140/AT707", "different"), category: "codes", left_value: { codes: ["LT"] }, right_value: { codes: ["CT"] } },
  ],
  left_only: [{ key: "K1@170", pages: [5], evidence: [{ page: 5, excerpt: "K1 Remarks" }] }],
};

const filter = (results: Result[], properties: Property[] = []): Filter => ({
  results: new Set(results),
  properties: new Set(properties),
});

test("the filters keep the elements with a chosen result and a chosen property", () => {
  const segments = segmentsOf(wide);
  const names = (chosen: Filter, query = "") =>
    listModel(segments, query, new Set(["same"]), chosen).order.map((field) => field.key.name);
  expect(names(filter([]))).toEqual(["B1002", "B1004", "AT707", "K1", "SE01"]);
  expect(names(filter(["differ"]))).toEqual(["B1002", "AT707"]);
  expect(names(filter(["review", "left"]))).toEqual(["B1004", "K1"]);
  expect(names(filter([], ["Usage"]))).toEqual(["B1002", "B1004"]);
  expect(names(filter([], ["Codes", "Presence"]))).toEqual(["AT707", "K1"]);
  expect(names(filter(["differ"], ["Usage"]))).toEqual(["B1002"]);
  expect(names(filter(["differ"]), "time")).toEqual([]);
  expect(names(filter(["differ"]), "AT707")).toEqual(["AT707"]);
});

test("a filter hides the rows with the same rules and keeps the total", () => {
  const segments = segmentsOf(wide);
  const model = listModel(segments, "", new Set(), filter(["differ"]));
  expect(model.blocks.map((block) => block.kind)).toEqual(["segment", "segment"]);
  expect([model.shown, model.total]).toEqual([2, 6]);
  expect(listModel(segments, "", new Set(), filter(["review"], ["Codes"])).blocks).toEqual([]);
});

test("each property counts the elements that differ in it", () => {
  expect(propertyCounts(fieldsOf(segmentsOf(wide)))).toEqual([
    { property: "Usage", count: 2 },
    { property: "Codes", count: 1 },
    { property: "Presence", count: 1 },
  ]);
});
