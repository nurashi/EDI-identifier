export type RequirementKey = {
  name: string;
  segment: string;
  element: string;
  position: string;
  loops: string[];
  qualifiers: string[];
};

const KEY = /^(?:(?<loop>[^:]+):)?(?<segment>[^@]+)@(?<position>\d+)(?:\[(?<qualifiers>[^\]]+)\])?(?:\/(?<element>.+))?$/;

export function parseKey(key: string): RequirementKey {
  const { loop, segment = key, position = "", qualifiers, element = "" } = KEY.exec(key)?.groups ?? {};
  return {
    name: element || segment,
    segment,
    element,
    position,
    loops: loop?.split("/") ?? [],
    qualifiers: qualifiers?.split(",") ?? [],
  };
}

export function segmentKey(key: string): string {
  const { element } = parseKey(key);
  return element ? key.slice(0, -element.length - 1) : key;
}

export function elementNumber({ segment, element }: RequirementKey): number {
  return Number(element.slice(segment.length));
}
