import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Finding } from "./api";
import { FieldDetail } from "./field-detail";
import { parseKey } from "./requirement-key";

const key = "0200/0205:MS1@143";

test("notes that both guides give are not marked as missing", () => {
  const notes: Finding = {
    left_key: key,
    right_key: key,
    alignment: "exact",
    category: "condition",
    verdict: "review",
    left: "[semantic] Send the city. | [semantic] Send the state.",
    right: "[semantic] send the city.",
    left_value: { rules: ["Send the city.", "Send the state."], unshared: ["Send the state."] },
    right_value: { rules: ["send the city."] },
    left_pages: [14],
    right_pages: [9],
    left_evidence: [{ page: 14, excerpt: "MS1 notes" }],
    right_evidence: [{ page: 9, excerpt: "MS1 notes" }],
  };
  const field = {
    id: key,
    key: parseKey(key),
    name: "",
    status: "review" as const,
    findings: [notes],
    left: notes.left_evidence,
    right: notes.right_evidence,
  };
  render(<FieldDetail field={field} left={{ id: "kbx", name: "KBX" }} right={{ id: "domtar", name: "Domtar" }} />);
  expect(screen.getByText("Send the city.").className).toBe("");
  expect(screen.getByText("send the city.").className).toBe("");
  expect(screen.getByText("Send the state.").className).toBe("unshared");
});
