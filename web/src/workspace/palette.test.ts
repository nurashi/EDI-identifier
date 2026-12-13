import { expect, test } from "vitest";
import { filterCommands } from "./palette";
import type { Command } from "./palette";

const command = (label: string, group = "Compare"): Command => ({ id: label, group, label, run: () => {} });

test("commands are ranked by how well their label matches", () => {
  const commands = [
    command("Export to CSV", "This comparison"),
    command("KBX v1 ↔ Domtar v1"),
    command("Domtar v1 ↔ KBX v1"),
  ];
  expect(filterCommands(commands, "domtar").map(({ label }) => label)).toEqual([
    "Domtar v1 ↔ KBX v1",
    "KBX v1 ↔ Domtar v1",
  ]);
  expect(filterCommands(commands, "csv export").map(({ label }) => label)).toEqual(["Export to CSV"]);
  expect(filterCommands(commands, "")).toEqual(commands);
});
