import { expect, test } from "vitest";
import { findText, fragmentsOf } from "./page-text";
import type { TextPiece } from "./page-text";

const piece = (str: string, x: number, y: number): TextPiece => ({ str, x, y, width: str.length * 6, height: 10 });

const page = [
  piece("AT7", 50, 700),
  piece("Shipment Status Details", 80, 700),
  piece("AT701", 50, 680),
  piece("1650", 100, 681),
  piece("Shipment Status Code", 140, 680),
  piece("X", 300, 680),
  piece("ID 2/2", 320, 680),
  piece("AF Carrier Departed Pick-up Location with Shipment", 60, 660),
];

test("an excerpt is split into its fragments without repeats", () => {
  expect(fragmentsOf(["AT701 1650 Shipment Status Code X ID 2/2 / AF Carrier Departed", "AF Carrier Departed", " "])).toEqual([
    "AT701 1650 Shipment Status Code X ID 2/2",
    "AF Carrier Departed",
  ]);
});

test("a line is found across the pieces of the page whatever their spacing and order", () => {
  const { boxes, missing } = findText(page.toReversed(), ["AT701  1650 Shipment Status Code X ID 2/2"]);
  expect(missing).toEqual([]);
  expect(boxes.map(({ x, y }) => [x, y])).toEqual([
    [50, 680],
    [100, 681],
    [140, 680],
    [300, 680],
    [320, 680],
  ]);
});

test("only the cited part of a piece is marked", () => {
  const line = page.at(-1)!;
  expect(findText(page, ["AF Carrier Departed"]).boxes).toEqual([
    { x: 60, y: 660, width: (line.width * 19) / line.str.length, height: 10 },
  ]);
});

test("each fragment is looked for on its own and a missing one is reported", () => {
  const { boxes, missing } = findText(page, ["AT7 Shipment Status Details", "AT799 9999 Nothing"]);
  expect(boxes.map(({ x }) => x)).toEqual([50, 80]);
  expect(missing).toEqual(["AT799 9999 Nothing"]);
});

test("ligatures are compared by their plain form", () => {
  expect(findText([piece("Proﬁle", 10, 100)], ["Profile"]).boxes).toHaveLength(1);
});

test("a page without the text gives no boxes", () => {
  expect(findText(page, ["K1 Remarks"])).toEqual({ boxes: [], missing: ["K1 Remarks"] });
  expect(findText([], ["K1 Remarks"]).boxes).toEqual([]);
});
