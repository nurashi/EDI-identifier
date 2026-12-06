import type { Category, Verdict } from "./api";

export const VERDICTS: Record<Verdict, string> = {
  different: "Different",
  review: "To review",
  one_side: "Stated by one",
  same: "Same",
};

export const CATEGORIES: Record<Category, string> = {
  usage: "Usage",
  codes: "Codes",
  repetition: "Repetition",
  syntax: "Syntax rules",
  condition: "Conditions",
};

export const verdicts = Object.keys(VERDICTS) as Verdict[];
export const categories = Object.keys(CATEGORIES) as Category[];
