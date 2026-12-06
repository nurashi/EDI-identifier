import { useState } from "react";
import { useActionData, useLoaderData, useNavigate } from "react-router";
import type { ActionFunctionArgs } from "react-router";
import { importGuide, listGuides } from "./api";
import type { GuideVersion } from "./api";
import { GuideTable } from "./guide-table";
import { ImportForm } from "./import-form";

export type ImportResult = { version: GuideVersion; created: boolean } | { error: string };

export const loadGuides = () => listGuides();

export async function importAction({ request }: ActionFunctionArgs): Promise<ImportResult> {
  try {
    return await importGuide(await request.formData());
  } catch (error) {
    return { error: error instanceof Error ? error.message : "unexpected error" };
  }
}

export function GuidesPage() {
  const guides = useLoaderData<typeof loadGuides>();
  const result = useActionData<ImportResult>();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (id: string) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id].slice(-2)));

  const compare = () => {
    const [left = "", right = ""] = selected;
    navigate(`/compare?${new URLSearchParams({ left, right })}`);
  };

  return (
    <div className="guides">
      <section>
        <div className="heading">
          <h1>Guides</h1>
          <button type="button" className="primary" disabled={selected.length !== 2} onClick={compare}>
            Compare two guides
          </button>
        </div>
        {guides.length > 0 ? (
          <GuideTable guides={guides} selected={selected} onToggle={toggle} />
        ) : (
          <p className="empty">
            No guides yet. Import the PDF guides of two partners, then select both to see where their requirements
            differ.
          </p>
        )}
      </section>
      <ImportForm result={result} />
    </div>
  );
}
