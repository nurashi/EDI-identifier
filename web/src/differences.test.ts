import { expect, test } from "vitest";
import type { Finding } from "./api";
import { differencesOf } from "./differences";
import type { Field } from "./fields";
import { parseKey } from "./requirement-key";

function field(finding: Partial<Finding>): Field {
  const key = "0200/0205:AT7@140";
  const left = [{ page: 3, excerpt: "overview" }, { page: 21, excerpt: "AT7", supports: ["usage" as const] }];
  return {
    id: key,
    key: parseKey(key),
    name: "",
    status: "differ",
    findings: [{ left_key: key, right_key: key, verdict: "different", ...finding } as Finding],
    left,
    right: [{ page: 18, excerpt: "AT7" }],
  };
}

test("usage keeps the label of each guide and cites the page that states it", () => {
  const usage = field({
    category: "usage",
    left_value: { level: "required", label: "Must use" },
    right_value: { level: "conditional", label: "X" },
  });
  expect(differencesOf(usage)).toEqual([
    {
      property: "Usage",
      kind: "value",
      left: { text: "Must use", note: "required", page: 21 },
      right: { text: "X", note: "conditional", page: 18 },
    },
  ]);
});

test("repetition shows only the limit that differs", () => {
  const repetition = field({
    category: "repetition",
    left_value: { max_use: 1, loop_repeat: 1 },
    right_value: { max_use: 1, loop_repeat: 10 },
  });
  expect(differencesOf(repetition).map(({ property, left, right }) => [property, left.text, right.text])).toEqual([
    ["Loop repeat", "1", "10"],
  ]);
});

test("repetition under review shows the qualifiers each guide covers", () => {
  const repetition = field({
    category: "repetition",
    verdict: "review",
    left_key: "0200:L11@150[QN]",
    right_key: "0200:L11@150",
    left_value: { max_use: 1 },
    right_value: { max_use: 1 },
  });
  expect(differencesOf(repetition).map(({ property, left, right }) => [property, left, right])).toEqual([
    ["Max use", { text: "1", note: "for QN", page: 3 }, { text: "1", note: "for all qualifiers", page: 18 }],
  ]);
});

test("syntax shows only the rules the other guide does not have", () => {
  const syntax = field({
    category: "syntax",
    left_value: {
      rules: ["If AT706 is present, then AT705 is required", "If AT707 is present, then AT706 is required"],
      unshared: ["If AT707 is present, then AT706 is required"],
    },
    right_value: { rules: ["AT705 is required"], unshared: ["AT705 is required"] },
  });
  const [difference] = differencesOf(syntax);
  expect(difference?.left.items).toEqual(["If AT707 is present, then AT706 is required"]);
  expect(difference?.right.items).toEqual(["AT705 is required"]);
});

test("rules that the other guide implies are counted, not called missing", () => {
  const syntax = field({
    category: "syntax",
    left_value: { rules: ["AT705 is required"] },
    right_value: {
      rules: ["AT705 is required", "If AT707 is present, then AT706 is required"],
      unshared: ["If AT707 is present, then AT706 is required"],
    },
  });
  const [difference] = differencesOf(syntax);
  expect(difference?.left).toMatchObject({ text: "1 rule", note: "implied by the other guide" });
  expect(difference?.right.items).toEqual(["If AT707 is present, then AT706 is required"]);
});

test("codes lists those the other guide does not allow", () => {
  const codes = field({
    category: "codes",
    left_value: { codes: ["AA", "AB"], unshared: ["AA"] },
    right_value: { codes: ["AB", "EP"], reference: "AT702", unshared: ["EP"] },
  });
  const [difference] = differencesOf(codes);
  expect(difference?.left).toMatchObject({ text: "2 codes", items: ["AA"], shared: ["AB"] });
  expect(difference?.right).toMatchObject({ text: "2 codes", note: "same list as AT702", items: ["EP"] });
});

test("a reference to a list the guide does not give is named once", () => {
  const codes = field({
    category: "codes",
    verdict: "one_side",
    left_value: { reference: "AT702" },
    right_value: { all_codes: true, standard_total: 51 },
  });
  const [difference] = differencesOf(codes);
  expect(difference?.left).toEqual({ text: "same list as AT702", note: "which this guide does not list", page: 3 });
  expect(difference?.right).toMatchObject({ text: "all 51 standard codes" });
});
