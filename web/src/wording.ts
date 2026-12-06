import type { Field, Status } from "./fields";

const more = (n: number) => (n === 1 ? "one more rule" : `${n} more rules`);

export function countBy(fields: Field[]): Record<Status, number> {
  const counts = { differ: 0, review: 0, left: 0, right: 0, agree: 0 };
  for (const { status } of fields) counts[status]++;
  return counts;
}

export function headline(counts: Record<Status, number>, left: string, right: string): string {
  if (counts.differ === 1) return `${left} and ${right} disagree in one place`;
  if (counts.differ > 1) return `${left} and ${right} disagree in ${counts.differ} places`;
  if (counts.right > 0 && counts.left === 0) return `${right} sets ${more(counts.right)} than ${left}`;
  if (counts.left > 0 && counts.right === 0) return `${left} sets ${more(counts.left)} than ${right}`;
  return `${left} and ${right} agree wherever both set a rule`;
}
