export type RequirementKey = {
  name: string;
  segment: string;
  position: string;
  loop: string;
  qualifiers: string;
};

const KEY = /^(?:(?<loop>[^:]+):)?(?<segment>[^@]+)@(?<position>\d+)(?:\[(?<qualifiers>[^\]]+)\])?(?:\/(?<element>.+))?$/;

export function parseKey(key: string): RequirementKey {
  const { loop = "", segment = key, position = "", qualifiers = "", element } = KEY.exec(key)?.groups ?? {};
  return { name: element ?? segment, segment, position, loop, qualifiers };
}

export function location({ segment, position, loop, qualifiers }: RequirementKey): string {
  return [
    `Segment ${segment}`,
    position && `position ${position}`,
    loop && `loop ${loop.replaceAll("/", " / ")}`,
    qualifiers && `qualifiers ${qualifiers.replaceAll(",", ", ")}`,
  ]
    .filter(Boolean)
    .join(", ");
}
