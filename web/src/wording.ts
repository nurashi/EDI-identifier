import type { Field, Status } from "./fields";

const more = (n: number) => (n === 1 ? "one more rule" : `${n} more rules`);

const places = (n: number) => (n === 1 ? "one place" : `${n} places`);

export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

export function countBy(fields: Field[]): Record<Status, number> {
  const counts = { differ: 0, review: 0, left: 0, right: 0, agree: 0 };
  for (const { status } of fields) counts[status]++;
  return counts;
}

export function headline(counts: Record<Status, number>, left: string, right: string): string {
  if (counts.differ > 0) return `${left} and ${right} disagree in ${places(counts.differ)}`;
  if (counts.review > 0) return `${left} and ${right} may differ in ${places(counts.review)}`;
  if (counts.left > 0 && counts.right > 0) return `${left} and ${right} each set rules the other does not`;
  if (counts.right > 0) return `${right} sets ${more(counts.right)} than ${left}`;
  if (counts.left > 0) return `${left} sets ${more(counts.left)} than ${right}`;
  return `${left} and ${right} agree wherever both set a rule`;
}
