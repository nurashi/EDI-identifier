import type { components, operations } from "./schema";

export type GuideVersion = components["schemas"]["GuideVersion"];
export type Report = operations["compareGuides"]["responses"]["200"]["content"]["application/json"];
export type Finding = Report["findings"][number];
export type Statement = Finding["left_value"];
export type Side = "left" | "right";
export type Absent = Report["left_only"][number];
export type Evidence = Finding["left_evidence"][number];
export type Category = Finding["category"];

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.error ?? `the server answered with status ${response.status}`, response.status);
  }
  return response;
}

function pairQuery(left: string, right: string): string {
  return new URLSearchParams({ left, right }).toString();
}

export async function listGuides(): Promise<GuideVersion[]> {
  return (await request("/api/guides")).json();
}

export async function importGuide(form: FormData): Promise<GuideVersion> {
  return (await request("/api/guides", { method: "POST", body: form })).json();
}

export async function compareGuides(left: string, right: string): Promise<Report> {
  return (await request(`/api/comparison?${pairQuery(left, right)}`)).json();
}

export function comparisonPath(left: string, right: string): string {
  return `/compare?${pairQuery(left, right)}`;
}

export function exportURL(left: string, right: string): string {
  return `/api/comparison.csv?${pairQuery(left, right)}`;
}

export function pdfURL(guide: string): string {
  return `/api/guides/${guide}/pdf`;
}

export function pageURL(guide: string, page: number): string {
  return `${pdfURL(guide)}#page=${page}`;
}
