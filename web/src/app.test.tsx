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

const picker = (name: string) => within(screen.getByRole("group", { name }));
const compareButton = () => screen.getByRole("button", { name: /Show where they disagree/ });

async function importFile(partner: string) {
  await userEvent.click(screen.getAllByRole("button", { name: "Import a guide" })[0]!);
  const dialog = within(screen.getByRole("dialog", { name: "Import a guide" }));
  await userEvent.upload(
    dialog.getByLabelText("Guide PDF"),
    new File(["%PDF"], "guide.pdf", { type: "application/pdf" }),
  );
  await userEvent.type(dialog.getByLabelText("Whose guide is it?"), partner);
  await userEvent.click(dialog.getByRole("button", { name: "Import" }));
  return dialog;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

test("two guides from the library are compared", async () => {
  serve(library);
  open("/workspace");
  await screen.findByRole("group", { name: "First partner" });
  await userEvent.click(picker("First partner").getByRole("radio", { name: /KBX/ }));
  expect(compareButton()).toHaveProperty("disabled", true);
  expect(picker("Second partner").getByRole("radio", { name: /KBX/ })).toHaveProperty("disabled", true);
  await userEvent.click(picker("Second partner").getByRole("radio", { name: /Domtar/ }));
  await userEvent.click(compareButton());
  expect(await screen.findByRole("heading", { name: "KBX and Domtar disagree in one place" })).toBeTruthy();
});

test("an imported guide is sent with its details and chosen as the first partner", async () => {
  let sent: FormData | undefined;
  serve({
    ...library,
    "POST /api/guides": (init) => {
      sent = init?.body as FormData;
      return Response.json(stored[0], { status: 201 });
    },
  });
  open("/workspace");
  await screen.findByRole("group", { name: "First partner" });
  await importFile("KBX");
  expect(await picker("First partner").findByRole("radio", { name: /KBX/, checked: true })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect([sent?.get("partner"), sent?.get("transaction_set"), sent?.get("version")]).toEqual(["KBX", "214", "004010"]);
  expect((sent?.get("file") as File).name).toBe("guide.pdf");
});

test("a PDF that cannot be read is explained in the dialog", async () => {
  serve({
    ...library,
    "POST /api/guides": () => Response.json({ error: "guide layout not recognised" }, { status: 422 }),
  });
  open("/workspace");
  await screen.findByRole("group", { name: "First partner" });
  const dialog = await importFile("Logico");
  const problem = await dialog.findByRole("alert");
  expect(problem.textContent).toContain("This PDF could not be read as a guide");
  expect(problem.textContent).toContain("Guide layout not recognised.");
});

test("a slow extraction is explained in the dialog", async () => {
  serve({
    ...library,
    "POST /api/guides": () => Response.json({ error: "reading the PDF took too long" }, { status: 504 }),
  });
  open("/workspace");
  await screen.findByRole("group", { name: "First partner" });
  const dialog = await importFile("Logico");
  expect((await dialog.findByRole("alert")).textContent).toContain("took longer than 90 seconds");
});

test("a row shows the codes of both partners and links to the pages that list them", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  const row = within((await screen.findByRole("button", { name: /AT707/ })).closest("li")!);
  expect(row.getByText("1 code")).toBeTruthy();
  expect(row.getByText("2 codes")).toBeTruthy();
  expect(row.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/api/guides/kbx/pdf#page=20",
    "/api/guides/domtar/pdf#page=14",
  ]);
});

test("a chosen row opens the inspector with the codes of each partner and the text of both guides", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  await userEvent.click(await screen.findByRole("button", { name: /AT707/ }));
  const inspector = within(screen.getByRole("complementary", { name: "AT707 in both guides" }));
  expect(inspector.getByText("Only KBX").closest("div")!.textContent).toContain("LT");
  expect(inspector.getByText("Only Domtar").closest("div")!.textContent).toContain("CTET");
  expect(inspector.getByText("LT Local Time")).toBeTruthy();
  expect(inspector.getByText("ET Eastern Time")).toBeTruthy();
  expect(screen.getByRole("region", { name: "Source pages" })).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("region", { name: "Source pages" })).toBeNull();
  expect(screen.getByRole("complementary", { name: "AT707 in both guides" })).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("complementary", { name: "AT707 in both guides" })).toBeNull();
});

test("a page number opens the cited pages of both guides side by side", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  const row = within((await screen.findByRole("button", { name: /AT707/ })).closest("li")!);
  await userEvent.click(row.getByRole("link", { name: "Domtar, page 14" }));
  const panel = within(screen.getByRole("region", { name: "Source pages" }));
  expect(panel.getByRole("group", { name: "KBX, page 20" })).toBeTruthy();
  expect(panel.getByRole("group", { name: "Domtar, page 14" })).toBeTruthy();
  await userEvent.click(panel.getByRole("button", { name: "Domtar, next page" }));
  expect(panel.getByRole("group", { name: "Domtar, page 15" })).toBeTruthy();
  expect(screen.getByRole("complementary", { name: "AT707 in both guides" })).toBeTruthy();
});

test("a segment that one guide lacks shows only the page of the other", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  await userEvent.click(await screen.findByRole("button", { name: "K1 Remarks" }));
  const panel = within(screen.getByRole("region", { name: "Source pages" }));
  expect(panel.getByRole("group", { name: "KBX, page 5" })).toBeTruthy();
  expect(panel.getByText("Domtar does not define this segment.")).toBeTruthy();
});

test("j and k move through the elements", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  await screen.findByRole("button", { name: /AT707/ });
  await userEvent.keyboard("j");
  expect(screen.getByRole("complementary", { name: "AT707 in both guides" })).toBeTruthy();
  await userEvent.keyboard("j");
  const inspector = within(screen.getByRole("complementary", { name: "K1 in both guides" }));
  expect(inspector.getByText(/Only KBX defines this segment/)).toBeTruthy();
  await userEvent.keyboard("k");
  expect(screen.getByRole("complementary", { name: "AT707 in both guides" })).toBeTruthy();
});

test("the search narrows the list and offers a way back when nothing matches", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  await screen.findByRole("button", { name: /AT707/ });
  await userEvent.type(screen.getByRole("searchbox", { name: "Search elements" }), "remarks");
  expect(screen.queryByRole("button", { name: /AT707/ })).toBeNull();
  expect(screen.getByRole("button", { name: "K1 Remarks" })).toBeTruthy();
  await userEvent.type(screen.getByRole("searchbox", { name: "Search elements" }), " zzz");
  expect(screen.getByText("No element matches “remarks zzz”")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Clear the search" }));
  expect(screen.getByRole("button", { name: /AT707/ })).toBeTruthy();
});

test("the filters narrow the list and are kept in the address", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar&result=left");
  expect(await screen.findByRole("button", { name: "K1 Remarks" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /AT707/ })).toBeNull();
  const results = within(screen.getByRole("list", { name: "Show elements by result" }));
  expect(results.getByRole("button", { name: /only KBX/ }).getAttribute("aria-pressed")).toBe("true");
  await userEvent.click(results.getByRole("button", { name: /only KBX/ }));
  const properties = within(screen.getByRole("list", { name: "Show elements by property" }));
  await userEvent.click(properties.getByRole("button", { name: /Codes/ }));
  expect(screen.getByRole("button", { name: /AT707/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "K1 Remarks" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByRole("button", { name: "K1 Remarks" })).toBeTruthy();
});

test("filters that match nothing offer a way back", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar&result=review");
  expect(await screen.findByText("No element matches these filters")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Clear the filters" }));
  expect(screen.getByRole("button", { name: /AT707/ })).toBeTruthy();
});

test("the search and the selection keep the loaded comparison", async () => {
  const load = vi.fn(() => Response.json(report));
  serve({ ...library, "GET /api/comparison": load });
  open("/compare?left=kbx&right=domtar");
  await userEvent.click(await screen.findByRole("button", { name: /AT707/ }));
  await userEvent.type(screen.getByRole("searchbox", { name: "Search elements" }), "remarks");
  expect(load).toHaveBeenCalledTimes(1);
});

test("a segment with the same rules opens down to its rows", async () => {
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
  expect(screen.getByRole("button", { name: "K1 Whole segment" })).toBeTruthy();
});

test("the segment map jumps to a segment and opens its first difference", async () => {
  serve(library);
  open("/compare?left=kbx&right=domtar");
  const map = within(await screen.findByRole("navigation", { name: "Segments of the transaction set" }));
  expect(map.getByText("Loop 0200")).toBeTruthy();
  await userEvent.click(map.getByRole("button", { name: /^AT7 Shipment Status Details, 1 differ/ }));
  expect(screen.getByRole("complementary", { name: "AT707 in both guides" })).toBeTruthy();
});

test("two versions of one guide are told apart by their year", async () => {
  const [first, second] = [version("kbx", "KBX"), version("domtar", "KBX")];
  first.guide.revision_date = "2020-11-09";
  second.guide.revision_date = "2022-09-13";
  serve({ ...library, "GET /api/guides": () => Response.json([first, second]) });
  open("/compare?left=kbx&right=domtar");
  expect(await screen.findByRole("heading", { name: "KBX 2020 and KBX 2022 disagree in one place" })).toBeTruthy();
});

test("a revision that only adds rules says so", async () => {
  serve({ ...library, "GET /api/comparison": () => Response.json({ ...report, findings: [] }) });
  open("/compare?left=kbx&right=domtar");
  expect(await screen.findByRole("heading", { name: "KBX sets one more rule than Domtar" })).toBeTruthy();
});

test("an unknown guide gives a reason and a way back", async () => {
  serve({ ...library, "GET /api/comparison": () => Response.json({ error: "guide not found" }, { status: 404 }) });
  open("/compare?left=a&right=b");
  expect(await screen.findByText("Reason: guide not found.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Choose two guides" })).toBeTruthy();
});

test("the command palette opens a comparison", async () => {
  serve(library);
  open("/workspace");
  await screen.findByRole("group", { name: "First partner" });
  await userEvent.keyboard("{Control>}k{/Control}");
  const palette = within(screen.getByRole("dialog", { name: "Command palette" }));
  await userEvent.type(palette.getByRole("combobox"), "domtar");
  expect(palette.getAllByRole("option")[0]!.textContent).toBe("KBX v1 ↔ Domtar v1");
  await userEvent.keyboard("{Enter}");
  expect(await screen.findByRole("heading", { name: "KBX and Domtar disagree in one place" })).toBeTruthy();
});

test("the chosen theme is kept for the next visit", async () => {
  serve(library);
  open("/workspace");
  await userEvent.click(await screen.findByRole("button", { name: "Switch to the light theme" }));
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem("edi-theme")).toBe("light");
  expect(screen.getByRole("button", { name: "Switch to the dark theme" })).toBeTruthy();
});

test("the site explains the product and leads to the workspace", async () => {
  open("/");
  expect(
    await screen.findByRole(
      "heading",
      { level: 1, name: "Every difference between two EDI guides, with its page" },
      { timeout: 5000 },
    ),
  ).toBeTruthy();
  expect(screen.getAllByRole("link", { name: /Open the workspace/ })[0]!.getAttribute("href")).toBe("/workspace");
  expect(
    screen.getByRole("figure", { name: /Domtar does not list NS \(AT702, pages 18–19\) or LT \(AT707, page 20\)/ }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Replay" })).toBeTruthy();
  const features = within(screen.getByRole("region", { name: "One workspace for every partner guide" }));
  expect(features.getAllByRole("article")).toHaveLength(6);
  expect(features.getByRole("link", { name: /Jump to L11 VT/ }).getAttribute("href")).toBe(
    "/compare?left=c-h-robinson-214-004010-v2&right=c-h-robinson-214-004010-v1&el=left+0200%3AL11%40150%5BVT%5D",
  );
  expect(features.getByRole("link", { name: /How pages are checked/ }).getAttribute("href")).toBe("#evidence");
});
