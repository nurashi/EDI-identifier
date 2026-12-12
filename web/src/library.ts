import type { GuideVersion } from "./api";

export type Guide = { id: string; name: string };

export type Partner = { name: string; role: GuideVersion["guide"]["partner_role"]; versions: GuideVersion[] };

const ROLES: Record<Partner["role"], string> = {
  shipper: "Shipper",
  "3pl": "3PL",
  carrier: "Carrier",
  other: "Partner",
};

export const roleLabel = (role: Partner["role"]) => ROLES[role];

export const year = ({ guide, number }: GuideVersion) => guide.revision_date?.slice(0, 4) ?? `v${number}`;

function edition({ guide, number }: GuideVersion, other: GuideVersion): string {
  const [own, others] = [guide.revision_date, other.guide.revision_date];
  if (!own || !others) return `version ${number}`;
  const ownYear = own.slice(0, 4);
  return others.startsWith(ownYear) ? own : ownYear;
}

export function nameAgainst(version: GuideVersion, other: GuideVersion): Guide {
  const { id, partner } = version.guide;
  return { id, name: partner === other.guide.partner ? `${partner} ${edition(version, other)}` : partner };
}

export function versionLabel(version: GuideVersion): string {
  const { transaction_set, version: release } = version.guide;
  return `${transaction_set} · ${release} · ${year(version)}`;
}

export function partnersOf(guides: GuideVersion[]): Partner[] {
  const groups = Map.groupBy(guides, ({ guide }) => guide.partner);
  return [...groups]
    .map(([name, versions]) => ({
      name,
      role: versions[0]!.guide.partner_role,
      versions: versions.toSorted((a, b) => b.number - a.number),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function findGuide(guides: GuideVersion[], id: string | null): GuideVersion | undefined {
  return id ? guides.find(({ guide }) => guide.id === id) : undefined;
}

export type Pair = { left: Guide; right: Guide };

export function pairOf(left: GuideVersion, right: GuideVersion): Pair {
  return { left: nameAgainst(left, right), right: nameAgainst(right, left) };
}
