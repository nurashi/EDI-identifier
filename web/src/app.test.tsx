import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import type { Finding, GuideVersion, Report } from "./api";
import { routes } from "./routes";

function version(id: string, partner: string): GuideVersion {
  return {
    guide: {
      id,
      partner,
      partner_role: "3pl",
      transaction_set: "214",
      version: "004010",
      source: { sha256: "0".repeat(64), retrieved: "2026-12-07", pages: 30 },
    },
    number: 1,
    requirements: 40,
    flagged: 5,
    imported_at: "2026-12-07T00:00:00Z",
  };
}

const stored = [version("kbx", "KBX"), version("domtar", "Domtar")];

const codes: Finding = {
  left_key: "0200/0205:AT7@140/AT707",
  right_key: "0200/0205:AT7@140/AT707",
  alignment: "exact",
  category: "codes",
  verdict: "different",
  left: "LT",
  right: "CT, ET",
  left_value: { codes: ["LT"], unshared: ["LT"] },
  right_value: { codes: ["CT", "ET"], unshared: ["CT", "ET"] },
  detail: "only in kbx: LT; only in domtar: CT, ET",
  left_pages: [20],
  right_pages: [14],
  left_evidence: [{ page: 20, excerpt: "AT707 623 Time Code X ID 2/2 / LT Local Time", supports: ["codes"] }],
  right_evidence: [{ page: 14, excerpt: "CT Central Time / ET Eastern Time", supports: ["codes"] }],
};

const report: Report = {
  left: "kbx",
  right: "domtar",
  findings: [codes],
  left_only: [{ key: "0200:K1@170", pages: [5], evidence: [{ page: 5, excerpt: "K1 Remarks" }] }],
  right_only: [],
};

type Handler = (init?: RequestInit) => Response;

function serve(handlers: Record<string, Handler>) {
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
    handlers[`${init?.method ?? "GET"} ${path.split("?")[0]}`]!(init),
  );
}

const library: Record<string, Handler> = {
  "GET /api/guides": () => Response.json(stored),
  "GET /api/comparison": () => Response.json(report),
};

function open(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

const slot = (name: string) => within(screen.getByRole("group", { name }));
const compareButton = () => screen.getByRole("button", { name: "Show where they disagree" });

async function drop(side: string, partner: string) {
  const file = new File(["%PDF"], "guide.pdf", { type: "application/pdf" });
  await userEvent.upload(slot(side).getByLabelText(/Drop a PDF guide/), file);
  await userEvent.type(slot(side).getByLabelText("Whose guide is it?"), partner);
}

afterEach(() => vi.unstubAllGlobals());

test("two guides added earlier are compared", async () => {
  serve(library);
  open("/");
  await screen.findByRole("group", { name: "First partner" });
  await userEvent.click(slot("First partner").getByRole("radio", { name: /KBX/ }));
  expect(compareButton()).toHaveProperty("disabled", true);
  expect(slot("Second partner").getByRole("radio", { name: /KBX/ })).toHaveProperty("disabled", true);
  await userEvent.click(slot("Second partner").getByRole("radio", { name: /Domtar/ }));
  await userEvent.click(compareButton());
  expect(await screen.findByRole("heading", { name: "KBX and Domtar disagree in one place" })).toBeTruthy();
});

test("a dropped PDF is imported and compared in one step", async () => {
  let sent: FormData | undefined;
  serve({
    ...library,
    "POST /api/guides": (init) => {
      sent = init?.body as FormData;
      return Response.json(stored[0], { status: 201 });
    },
  });
  open("/");
  await screen.findByRole("group", { name: "First partner" });
  await drop("First partner", "KBX");
  await userEvent.click(slot("Second partner").getByRole("radio", { name: /Domtar/ }));
  await userEvent.click(compareButton());
  expect(await screen.findByRole("heading", { name: /disagree in one place/ })).toBeTruthy();
  expect([sent?.get("partner"), sent?.get("transaction_set"), sent?.get("version")]).toEqual(["KBX", "214", "004010"]);
});

test("a guide that cannot be read is explained next to it", async () => {
  serve({
    ...library,
    "POST /api/guides": () => Response.json({ error: "guide layout not recognised" }, { status: 422 }),
  });
  open("/");
  await screen.findByRole("group", { name: "First partner" });
  await drop("First partner", "Logico");
  await userEvent.click(slot("Second partner").getByRole("radio", { name: /Domtar/ }));
  await userEvent.click(compareButton());
  const problem = await slot("First partner").findByRole("alert");
  expect(problem.textContent).toBe("This guide could not be read: guide layout not recognised.");
});

test("a row shows the codes of both partners and links to the pages that list them", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  const row = within((await screen.findByRole("button", { name: "AT707" })).closest("tr")!);
  expect(row.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "Time Code",
    "Codes",
    "1 codeLTp. 20",
    "2 codesCTETp. 14",
  ]);
  expect(row.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/api/guides/kbx/pdf#page=20",
    "/api/guides/domtar/pdf#page=14",
  ]);
});

test("a row opens the text of both guides", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  await userEvent.click(await screen.findByText("Time Code"));
  expect(screen.getByText("LT Local Time")).toBeTruthy();
  expect(screen.getByText("ET Eastern Time")).toBeTruthy();
});

test("a segment that only one partner defines takes one row", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  const row = within((await screen.findByRole("button", { name: "K1" })).closest("tr")!);
  expect(row.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "Remarks",
    "Presence",
    "definedp. 5",
    "not in this guide",
  ]);
});

test("a segment with the same rules opens down to its own row", async () => {
  const usage: Finding = {
    ...codes,
    left_key: "0200:K1@170",
    right_key: "0200:K1@170",
    category: "usage",
    verdict: "same",
    left: "required",
    right: "required",
    left_value: { level: "required" },
    right_value: { level: "required" },
    detail: undefined,
  };
  serve({ ...library, "GET /api/comparison": () => Response.json({ ...report, findings: [usage], left_only: [] }) });
  open("/compare?left=kbx&right=domtar");
  await userEvent.click(await screen.findByRole("button", { name: "Show 1 segment with the same rules" }));
  await userEvent.click(screen.getByRole("button", { name: "Show the whole segment with the same rules" }));
  expect(screen.getByRole("button", { name: "K1" })).toBeTruthy();
});

test("two versions of one guide are told apart by their year", async () => {
  const [first, second] = [version("kbx", "KBX"), version("domtar", "KBX")];
  first.guide.revision_date = "2020-11-09";
  second.guide.revision_date = "2022-09-13";
  serve({ ...library, "GET /api/guides": () => Response.json([first, second]) });
  open("/compare?left=kbx&right=domtar");
  expect(
    await screen.findByRole("heading", { name: "KBX 2020 and KBX 2022 disagree in one place" }),
  ).toBeTruthy();
});

test("a revision that only adds rules says so", async () => {
  serve({
    ...library,
    "GET /api/comparison": () => Response.json({ ...report, findings: [] }),
  });
  open("/compare?left=kbx&right=domtar");
  expect(await screen.findByRole("heading", { name: "KBX sets one more rule than Domtar" })).toBeTruthy();
});

test("an unknown guide gives a reason and a way back", async () => {
  serve({
    ...library,
    "GET /api/comparison": () => Response.json({ error: "guide not found" }, { status: 404 }),
  });
  open("/compare?left=a&right=b");
  expect(await screen.findByText("Reason: guide not found.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Choose two guides" })).toBeTruthy();
});
