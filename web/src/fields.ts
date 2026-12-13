import type { Absent, Evidence, Finding, Report, Side } from "./api";
import { parseKey, segmentKey } from "./requirement-key";
import type { RequirementKey } from "./requirement-key";

export type Status = "differ" | "review" | Side | "agree";

export type Field = {
  id: string;
  key: RequirementKey;
  name: string;
  status: Status;
  findings: Finding[];
  left: Evidence[];
  right: Evidence[];
};

export type Segment = {
  id: string;
  key: RequirementKey;
  field?: Field;
  elements: Field[];
};

type Row = Segment & { left?: string; right?: string };

const ELEMENT_NAME = /^(?:M )?[A-Z][A-Z0-9]{1,2}\d{2} \d+ (.+?) (?:[MOX] )?(?:AN|ID|DT|TM|N\d?|R\d?|B) \d+\/\d+/;

function elementName(evidence: Evidence[]): string {
  const names = evidence.flatMap(({ excerpt }) =>
    excerpt.split(" / ").map((line) => ELEMENT_NAME.exec(line)?.[1] ?? ""),
  );
  return names.reduce((longest, name) => (name.length > longest.length ? name : longest), "");
}

function statusOf(findings: Finding[]): Status {
  const having = (verdict: Finding["verdict"]) => findings.some((f) => f.verdict === verdict);
  if (having("different")) return "differ";
  if (having("review")) return "review";
  const sides = new Set(findings.flatMap(({ stated_by }) => (stated_by ? [stated_by] : [])));
  if (sides.size === 0) return "agree";
  if (sides.size > 1 || sides.has("both")) return "differ";
  return sides.has("left") ? "left" : "right";
}

function comparedField(findings: Finding[]): Field {
  const { left_key, right_key, left_evidence, right_evidence } = findings[0]!;
  return {
    id: `${left_key} ${right_key}`,
    key: parseKey(left_key),
    name: elementName([...left_evidence, ...right_evidence]),
    status: statusOf(findings),
    findings,
    left: left_evidence,
    right: right_evidence,
  };
}

function absentField({ key, evidence }: Absent, side: Side): Field {
  return {
    id: `${side} ${key}`,
    key: parseKey(key),
    name: elementName(evidence),
    status: side,
    findings: [],
    left: side === "left" ? evidence : [],
    right: side === "right" ? evidence : [],
  };
}

export function segmentsOf(report: Report): Segment[] {
  const rows: Row[] = [];
  const add = (field: Field, left?: string, right?: string) => {
    const matches = (row: Row) =>
      left && right ? row.left === left && row.right === right : left ? row.left === left : row.right === right;
    let row = rows.find(matches);
    if (!row) {
      row = { id: `${left} ${right}`, key: { ...field.key, name: field.key.segment }, elements: [], left, right };
      rows.push(row);
    }
    if (field.key.element) {
      row.elements.push(field);
    } else {
      row.field = field;
    }
  };

  const compared = Map.groupBy(report.findings, (f) => `${f.left_key} ${f.right_key}`);
  for (const findings of compared.values()) {
    const { left_key, right_key } = findings[0]!;
    add(comparedField(findings), segmentKey(left_key), segmentKey(right_key));
  }
  for (const absent of report.left_only) add(absentField(absent, "left"), segmentKey(absent.key));
  for (const absent of report.right_only) add(absentField(absent, "right"), undefined, segmentKey(absent.key));

  for (const row of rows) row.elements.sort((a, b) => a.key.element.localeCompare(b.key.element));
  return rows.sort((a, b) => a.key.position.localeCompare(b.key.position));
}

export const isInOneGuide = ({ field }: Segment) => field?.findings.length === 0;

export function fieldsOf(segments: Segment[]): Field[] {
  return segments.flatMap((segment) => {
    const { field, elements } = segment;
    if (field && isInOneGuide(segment)) return [field];
    return field ? [field, ...elements] : elements;
  });
}
