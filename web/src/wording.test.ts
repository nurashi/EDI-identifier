import { expect, test } from "vitest";
import type { Status } from "./fields";
import { headline } from "./wording";

const counts = (values: Partial<Record<Status, number>>): Record<Status, number> => ({
  differ: 0,
  review: 0,
  left: 0,
  right: 0,
  agree: 0,
  ...values,
});

test("the headline names what the table shows first", () => {
  expect(headline(counts({ differ: 2, review: 1 }), "KBX", "Domtar")).toBe("KBX and Domtar disagree in 2 places");
  expect(headline(counts({ review: 1, agree: 9 }), "KBX", "Domtar")).toBe("KBX and Domtar may differ in one place");
  expect(headline(counts({ left: 1, right: 2 }), "KBX", "Domtar")).toBe("KBX and Domtar each set rules the other does not");
  expect(headline(counts({ right: 1 }), "KBX", "Domtar")).toBe("Domtar sets one more rule than KBX");
  expect(headline(counts({ agree: 9 }), "KBX", "Domtar")).toBe("KBX and Domtar agree wherever both set a rule");
});
