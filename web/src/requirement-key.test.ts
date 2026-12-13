import { expect, test } from "vitest";
import { elementNumber, parseKey, segmentKey } from "./requirement-key";

test("reads an element inside nested loops", () => {
  const key = parseKey("0200/0205:AT7@140/AT701");
  expect(key).toEqual({
    name: "AT701",
    segment: "AT7",
    element: "AT701",
    position: "140",
    loops: ["0200", "0205"],
    qualifiers: [],
  });
  expect(elementNumber(key)).toBe(1);
});

test("reads a header segment", () => {
  expect(parseKey("B10@020")).toMatchObject({ name: "B10", element: "", loops: [] });
});

test("finds the segment of an element split by qualifiers", () => {
  expect(parseKey("0200:L11@150[LH,LL]/L1101").qualifiers).toEqual(["LH", "LL"]);
  expect(segmentKey("0200:L11@150[LH,LL]/L1101")).toBe("0200:L11@150[LH,LL]");
  expect(segmentKey("0200:L11@150")).toBe("0200:L11@150");
});
