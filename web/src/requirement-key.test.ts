import { expect, test } from "vitest";
import { location, parseKey } from "./requirement-key";

test("reads an element inside nested loops", () => {
  const key = parseKey("0200/0205:AT7@140/AT701");
  expect(key.name).toBe("AT701");
  expect(location(key)).toBe("Segment AT7, position 140, loop 0200 / 0205");
});

test("reads a header segment", () => {
  const key = parseKey("B10@020");
  expect(key.name).toBe("B10");
  expect(location(key)).toBe("Segment B10, position 020");
});

test("reads a definition split by qualifiers", () => {
  const key = parseKey("0200:L11@150[LH,LL]/L1101");
  expect(key.name).toBe("L1101");
  expect(location(key)).toBe("Segment L11, position 150, loop 0200, qualifiers LH, LL");
});
