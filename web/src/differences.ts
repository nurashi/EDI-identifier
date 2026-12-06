import type { Evidence, Finding } from "./api";
import type { Field } from "./fields";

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

function usage(text: string): Value {
  const [, level = text, label] = /^(.+?) \("(.+)"\)$/.exec(text) ?? [];
  if (!label) return { text: level };
  return { text: label, note: label.toLowerCase() === level ? undefined : level };
}

function codes(finding: Finding, side: Side): Value {
  const [own, others] =
    side === "left" ? [finding.left_codes, finding.right_codes] : [finding.right_codes, finding.left_codes];
  const [, reference] = /^as (\w+)/.exec(finding[side]) ?? [];
  const note = reference && `same list as ${reference}`;
  if (!own) return { text: finding[side].replace(/^(?:as \w+: )?all standard codes \((\d+)\)$/, "all $1 standard codes"), note };
  return {
    text: own.length === 1 ? "1 code" : `${own.length} codes`,
    note,
    items: own.filter((code) => others && !others.includes(code)),
    shared: own.filter((code) => !others || others.includes(code)),
  };
}

const LIMITS: { text: string; property: string; support: Support }[] = [
  { text: "max use", property: "Max use", support: "max_use" },
  { text: "loop repeat", property: "Loop repeat", support: "loop_repeat" },
];

function repetitions(finding: Finding): Row[] {
  const read = (text: string) => new Map(text.split("; ").map((part) => [part.replace(/ \d+$/, ""), /\d+$/.exec(part)?.[0]]));
  const [left, right] = [read(finding.left), read(finding.right)];
  return LIMITS.filter(({ text }) => left.get(text) !== right.get(text)).map(({ text, property, support }) => ({
    property,
    support,
    kind: "value",
    left: { text: left.get(text) },
    right: { text: right.get(text) },
  }));
}

export function ownRules({ detail, verdict, left, right }: Finding, side: Side): string[] {
  const text = side === "left" ? left : right;
  const rules = stated(text) ? text.split(" | ") : [];
  if (verdict !== "different") return rules;
  const unshared = detail?.split(/: | \| |; /) ?? [];
  return rules.filter((rule) => unshared.includes(rule));
}

function notes(text: string): Value {
  const count = text.split(" | ").length;
  return { text: count === 1 ? "1 note" : `${count} notes`, note: "in free text" };
}

function describe(finding: Finding): Row[] {
  const { category, left, right } = finding;
  const both = (read: (side: Side) => Value) => ({
    left: stated(left) ? read("left") : {},
    right: stated(right) ? read("right") : {},
  });
  switch (category) {
    case "usage":
      return [{ property: "Usage", kind: "value", support: "usage", ...both((side) => usage(finding[side])) }];
    case "codes":
      return [{ property: "Codes", kind: "codes", support: "codes", ...both((side) => codes(finding, side)) }];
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
      return [{ property: "Notes", kind: "notes", support: "conditions", ...both((side) => notes(finding[side])) }];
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
