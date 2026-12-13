import { expect, test } from "vitest";
import { codeSets } from "./codes";

test("codes listed by both guides are split into their own and the shared ones", () => {
  expect(codeSets({ codes: ["AF", "LT"], unshared: ["LT"] }, { codes: ["AF", "CT"], unshared: ["CT"] })).toEqual({
    left: ["LT"],
    right: ["CT"],
    both: ["AF"],
  });
});

test("a list against all standard codes is accepted by both", () => {
  expect(codeSets({ all_codes: true, standard_total: 42 }, { codes: ["AF", "AG"] })).toEqual({
    left: [],
    right: [],
    both: ["AF", "AG"],
  });
});
