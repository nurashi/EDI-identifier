import type { Statement } from "./api";

export type CodeSets = { left: string[]; right: string[]; both: string[] };

export function codeSets(left: Statement, right: Statement): CodeSets {
  const [leftOnly, rightOnly] = [left.codes ? (left.unshared ?? []) : [], right.codes ? (right.unshared ?? []) : []];
  const listed = left.codes ?? right.codes ?? [];
  const own = left.codes ? leftOnly : rightOnly;
  return { left: leftOnly, right: rightOnly, both: listed.filter((code) => !own.includes(code)) };
}
