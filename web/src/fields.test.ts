import { expect, test } from "vitest";
import type { Finding, Report } from "./api";
import { fieldsOf, segmentsOf } from "./fields";

const key = "0200:AT8@200";

function finding(values: Partial<Finding>): Finding {
  return {
    left_key: key,
    right_key: key,
    alignment: "exact",
    category: "usage",
    verdict: "one_side",
    left: "not stated",
    right: "not stated",
    left_value: {},
    right_value: {},
    left_pages: [3],
    right_pages: [4],
    left_evidence: [{ page: 3, excerpt: "AT8" }],
    right_evidence: [{ page: 4, excerpt: "AT8" }],
    ...values,
  };
}

function statusOf(findings: Finding[]) {
  const report: Report = { left: "kbx-v1", right: "kbx-v12", findings, left_only: [], right_only: [] };
  return segmentsOf(report)[0]?.field?.status;
}

test("a one-sided field belongs to the guide the report names", () => {
  const usage = finding({ left_value: { level: "required" }, stated_by: "left", detail: "not stated in kbx-v12" });
  expect(statusOf([usage])).toBe("left");
});

test("a field with rules from each side differs", () => {
  const usage = finding({ stated_by: "left" });
  const codes = finding({ category: "codes", stated_by: "right" });
  expect(statusOf([usage, codes])).toBe("differ");
  expect(statusOf([finding({ category: "repetition", stated_by: "both" })])).toBe("differ");
});

test("a segment that only one guide has counts as one row with its elements", () => {
  const absent = (key: string) => ({ key, pages: [5], evidence: [{ page: 5, excerpt: key }] });
  const report: Report = {
    left: "kbx",
    right: "domtar",
    findings: [],
    left_only: [absent("0200:K1@170"), absent("0200:K1@170/K101"), absent("0200:K1@170/K102")],
    right_only: [],
  };
  expect(fieldsOf(segmentsOf(report)).map(({ key }) => key.name)).toEqual(["K1"]);
});
