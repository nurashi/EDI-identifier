import { differencesOf } from "../differences";
import { isInOneGuide } from "../fields";
import type { Field, Segment, Status } from "../fields";
import { segmentInfo } from "../x12";

export type Part = { field: Field; name: string; elements?: number };

export type Block =
  | { kind: "segment"; segment: Segment; differing: Part[]; same: Part[] }
  | { kind: "one-guide"; parts: Part[] }
  | { kind: "same"; segments: Segment[] };

export type ListModel = { blocks: Block[]; order: Field[]; total: number; shown: number };

export const RESULTS = ["differ", "left", "right", "review"] as const satisfies readonly Status[];

export const PROPERTIES = ["Usage", "Codes", "Max use", "Loop repeat", "Syntax", "Notes", "Presence"] as const;

export type Result = (typeof RESULTS)[number];

export type Property = (typeof PROPERTIES)[number];

export type Filter = { results: ReadonlySet<Result>; properties: ReadonlySet<Property> };

export const NO_FILTER: Filter = { results: new Set(), properties: new Set() };

export const isFiltered = ({ results, properties }: Filter) => results.size > 0 || properties.size > 0;

const propertiesOf = (field: Field, elements?: number) =>
  differencesOf(field, elements).map(({ property }) => property);

function passes({ results, properties }: Filter, { field, elements }: Part): boolean {
  if (results.size > 0 && !results.has(field.status as Result)) return false;
  return properties.size === 0 || propertiesOf(field, elements).some((name) => properties.has(name as Property));
}

export function propertyCounts(fields: Field[]): { property: Property; count: number }[] {
  const named = fields.map((field) => new Set(propertiesOf(field)));
  return PROPERTIES.map((property) => ({
    property,
    count: named.filter((names) => names.has(property)).length,
  })).filter(({ count }) => count > 0);
}

const agrees = ({ status }: Field) => status === "agree";

const isSame = ({ field, elements }: Segment) => elements.every(agrees) && (!field || agrees(field));

export const qualified = (name: string, qualifiers: string[]) =>
  qualifiers.length > 0 ? `${name} (${qualifiers.join(", ")})` : name;

export function partsOf({ field, elements }: Segment): Part[] {
  return [
    ...(field ? [{ field, name: "Whole segment" }] : []),
    ...elements.map((element) => ({ field: element, name: element.name })),
  ];
}

function oneGuidePart({ key, field, elements }: Segment): Part {
  return { field: field!, name: qualified(segmentInfo(key.segment).name, key.qualifiers), elements: elements.length };
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

function matcher(query: string) {
  const words = normalize(query).split(" ").filter(Boolean);
  return (...texts: string[]) => {
    const haystack = normalize(texts.join(" "));
    return words.every((word) => haystack.includes(word));
  };
}

export function listModel(
  segments: Segment[],
  query: string,
  open: ReadonlySet<string>,
  filter: Filter = NO_FILTER,
): ListModel {
  const matches = matcher(query);
  const blocks: Block[] = [];
  const order: Field[] = [];
  let [total, shown] = [0, 0];

  const segmentMatches = ({ key }: Segment) =>
    matches(key.segment, segmentInfo(key.segment).name, key.qualifiers.join(" "));
  const partMatches = (segment: Segment, part: Part) =>
    (segmentMatches(segment) || matches(part.field.key.name, part.name)) && passes(filter, part);

  const differing = segments.filter((segment) => !isInOneGuide(segment) && !isSame(segment));
  for (const segment of differing) {
    const parts = partsOf(segment);
    total += parts.length;
    const visible = parts.filter((part) => partMatches(segment, part));
    if (visible.length === 0) continue;
    const block = {
      kind: "segment" as const,
      segment,
      differing: visible.filter((part) => !agrees(part.field)),
      same: visible.filter((part) => agrees(part.field)),
    };
    blocks.push(block);
    const listed = [...block.differing, ...(open.has(segment.id) ? block.same : [])];
    order.push(...listed.map((part) => part.field));
    shown += visible.length;
  }

  const oneGuide = segments.filter(isInOneGuide).map(oneGuidePart);
  total += oneGuide.length;
  const oneGuideVisible = oneGuide.filter(
    (part) => matches(part.field.key.segment, part.name) && passes(filter, part),
  );
  if (oneGuideVisible.length > 0) {
    blocks.push({ kind: "one-guide", parts: oneGuideVisible });
    order.push(...oneGuideVisible.map((part) => part.field));
    shown += oneGuideVisible.length;
  }

  const same = segments.filter((segment) => !isInOneGuide(segment) && isSame(segment));
  total += same.reduce((sum, segment) => sum + partsOf(segment).length, 0);
  const sameVisible = same.filter((segment) => partsOf(segment).some((part) => partMatches(segment, part)));
  if (sameVisible.length > 0) {
    blocks.push({ kind: "same", segments: sameVisible });
    shown += sameVisible.reduce((sum, segment) => sum + partsOf(segment).length, 0);
    if (open.has("same")) {
      for (const segment of sameVisible) order.push(...partsOf(segment).map((part) => part.field));
    }
  }

  return { blocks, order, total, shown };
}

export type Located = { field: Field; segment: Segment; name: string };

export function locate(segments: Segment[], id: string | undefined): Located | undefined {
  if (!id) return undefined;
  for (const segment of segments) {
    const { field, elements, key } = segment;
    if (field?.id === id) {
      const name = isInOneGuide(segment) ? qualified(segmentInfo(key.segment).name, key.qualifiers) : "Whole segment";
      return { field, segment, name };
    }
    const element = elements.find((candidate) => candidate.id === id);
    if (element) return { field: element, segment, name: element.name };
  }
  return undefined;
}
