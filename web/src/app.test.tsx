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

const codes: Finding = {
  left_key: "0200/0205:AT7@140/AT707",
  right_key: "0200/0205:AT7@140/AT707",
  alignment: "exact",
  category: "codes",
  verdict: "different",
  left: "LT",
  right: "CT, ET",
  detail: "only in kbx: LT; only in domtar: CT, ET",
  left_pages: [3, 21],
  right_pages: [14],
  left_evidence: [
    { page: 3, excerpt: "AT707 Time Code", supports: ["usage"] },
    { page: 21, excerpt: "LT Local Time", supports: ["codes"] },
  ],
  right_evidence: [{ page: 14, excerpt: "CT Central Time / ET Eastern Time", supports: ["codes"] }],
};

const report: Report = {
  left: "kbx",
  right: "domtar",
  findings: [codes],
  left_only: [{ key: "K1@170", pages: [5], evidence: [{ page: 5, excerpt: "K1 Remarks" }] }],
  right_only: [],
};

function serve(responses: Record<string, unknown>) {
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const body = responses[`${init?.method ?? "GET"} ${path.split("?")[0]}`];
    return body instanceof Response ? body : Response.json(body);
  });
}

function open(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

afterEach(() => vi.unstubAllGlobals());

test("two selected guides are compared", async () => {
  serve({
    "GET /api/guides": [version("kbx", "KBX"), version("domtar", "Domtar")],
    "GET /api/comparison": report,
  });
  open("/");
  const compare = await screen.findByRole("button", { name: "Compare two guides" });
  await userEvent.click(screen.getByRole("checkbox", { name: "KBX" }));
  expect(compare).toHaveProperty("disabled", true);
  await userEvent.click(screen.getByRole("checkbox", { name: "Domtar" }));
  await userEvent.click(compare);
  expect(await screen.findByRole("heading", { name: "KBX and Domtar" })).toBeTruthy();
});

test("a finding shows both values and links to the page that states them", async () => {
  serve({
    "GET /api/guides": [version("kbx", "KBX"), version("domtar", "Domtar")],
    "GET /api/comparison": report,
  });
  open("/compare?left=kbx&right=domtar");
  const detail = await screen.findByRole("article");
  expect(within(detail).getByText("only in KBX: LT")).toBeTruthy();
  expect(within(detail).getByText("only in Domtar: CT, ET")).toBeTruthy();
  const links = within(detail).getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(links).toEqual(["/api/guides/kbx/pdf#page=21", "/api/guides/domtar/pdf#page=14"]);
});

test("two versions of one guide are told apart by their revision", async () => {
  const [first, second] = [version("kbx", "KBX"), version("domtar", "KBX")];
  first.guide.revision_date = "2022-05-04";
  second.number = 2;
  serve({ "GET /api/guides": [first, second], "GET /api/comparison": report });
  open("/compare?left=kbx&right=domtar");
  expect(await screen.findByRole("heading", { name: "KBX, 2022-05-04 and KBX, version 2" })).toBeTruthy();
});

test("a requirement of one guide can be opened", async () => {
  serve({
    "GET /api/guides": [version("kbx", "KBX"), version("domtar", "Domtar")],
    "GET /api/comparison": report,
  });
  open("/compare?left=kbx&right=domtar");
  await userEvent.click(await screen.findByText("Only in KBX"));
  await userEvent.click(screen.getByRole("button", { name: /K1/ }));
  expect(screen.getByText("Defined in this guide only")).toBeTruthy();
});

test("an unknown guide gives a reason and a way back", async () => {
  serve({
    "GET /api/guides": [],
    "GET /api/comparison": Response.json({ error: "guide not found" }, { status: 404 }),
  });
  open("/compare?left=a&right=b");
  expect(await screen.findByText("Reason: guide not found.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to the guides" })).toBeTruthy();
});
