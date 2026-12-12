import type { Evidence, Finding, Statement } from "./api";
import type { Field } from "./fields";
import { parseKey } from "./requirement-key";

export type Value = {
  text?: string;
  note?: string;
  items?: string[];
  shared?: string[];
  page?: number;
};

export type Difference = {
  property: string;
  kind: "presence" | "value" | "codes" | "rules" | "notes";
  left: Value;
  right: Value;
};

type Side = "left" | "right";

type Support = NonNullable<Evidence["supports"]>[number];

type Row = Difference & { support: Support };

function pageOf(evidence: Evidence[], support: Support): number | undefined {
  return (evidence.find(({ supports }) => supports?.includes(support)) ?? evidence[0])?.page;
}

const stated = (text: string) => text !== "not stated";

function usage({ level, label }: Statement): Value {
  if (!level) return {};
  const text = level.replaceAll("_", " ");
  if (!label) return { text };
  return { text: label, note: label.toLowerCase() === text ? undefined : text };
}

export const statementOf = (finding: Finding, side: Side): Statement =>
  side === "left" ? finding.left_value : finding.right_value;

function codes({ codes, all_codes, standard_total, reference, unshared = [] }: Statement): Value {
  const note = reference && `same list as ${reference}`;
  if (codes) {
    return {
      text: codes.length === 1 ? "1 code" : `${codes.length} codes`,
      note,
      items: unshared,
      shared: codes.filter((code) => !unshared.includes(code)),
    };
  }
  if (all_codes) return { text: standard_total ? `all ${standard_total} standard codes` : "all standard codes", note };
  if (reference) return { text: `same list as ${reference}`, note: "which this guide does not list" };
  return {};
}

const LIMITS = [
  { key: "max_use", property: "Max use" },
  { key: "loop_repeat", property: "Loop repeat" },
] as const;

const limit = (value?: number, note?: string): Value => (value ? { text: String(value), note } : {});

function scope(key: string): string {
  const { qualifiers } = parseKey(key);
  return qualifiers.length > 0 ? `for ${qualifiers.join(", ")}` : "for all qualifiers";
}

function repetitions({ verdict, left_key, right_key, left_value: left, right_value: right }: Finding): Row[] {
  const review = verdict === "review";
  const shown = ({ key }: (typeof LIMITS)[number]) => (review ? left[key] || right[key] : left[key] !== right[key]);
  return LIMITS.filter(shown).map(({ key, property }) => ({
    property,
    support: key,
    kind: "value",
    left: limit(left[key], review ? scope(left_key) : undefined),
    right: limit(right[key], review ? scope(right_key) : undefined),
  }));
}

export function ownRules({ detail, verdict, left, right }: Finding, side: Side): string[] {
  const text = side === "left" ? left : right;
  const rules = stated(text) ? text.split(" | ") : [];
  if (verdict !== "different") return rules;
  const unshared = detail?.split(/: | \| |; /) ?? [];
  return rules.filter((rule) => unshared.includes(rule));
}

function notes({ rules }: Statement): Value {
  if (!rules) return {};
  return { text: rules.length === 1 ? "1 note" : `${rules.length} notes`, note: "in free text" };
}

function describe(finding: Finding): Row[] {
  const { category, left, right } = finding;
  const both = (read: (side: Side) => Value) => ({
    left: stated(left) ? read("left") : {},
    right: stated(right) ? read("right") : {},
  });
  switch (category) {
    case "usage":
      return [
        { property: "Usage", kind: "value", support: "usage", left: usage(finding.left_value), right: usage(finding.right_value) },
      ];
    case "codes":
      return [
        { property: "Codes", kind: "codes", support: "codes", left: codes(finding.left_value), right: codes(finding.right_value) },
      ];
    case "repetition":
      return repetitions(finding);
    case "syntax":
      return [
        {
          property: "Syntax",
          kind: "rules",
          support: "conditions",
          ...both((side) => ({ items: ownRules(finding, side) })),
        },
      ];
    case "condition":
      return [
        { property: "Notes", kind: "notes", support: "conditions", left: notes(finding.left_value), right: notes(finding.right_value) },
      ];
  }
}

export function differencesOf(field: Field, elements = 0): Difference[] {
  if (field.findings.length === 0) {
    const text = elements > 0 ? `defined, with ${elements} element${elements === 1 ? "" : "s"}` : "defined";
    const side = (evidence: Evidence[]): Value => (evidence[0] ? { text, page: evidence[0].page } : {});
    return [{ property: "Presence", kind: "presence", left: side(field.left), right: side(field.right) }];
  }
  return field.findings
    .filter(({ verdict }) => verdict !== "same")
    .flatMap((finding) =>
      describe(finding).map(({ support, left, right, ...difference }) => ({
        ...difference,
        left: { ...left, page: pageOf(field.left, support) },
        right: { ...right, page: pageOf(field.right, support) },
      })),
    );
}

export function isEmpty({ text, items }: Value): boolean {
  return !text && !items?.length;
}
