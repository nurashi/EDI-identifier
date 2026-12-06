import { useState } from "react";
import { useLoaderData } from "react-router";
import type { LoaderFunctionArgs } from "react-router";
import { compareGuides, exportURL, listGuides } from "./api";
import type { Absent, Finding, GuideVersion, Report } from "./api";
import { FindingDetail } from "./finding-detail";
import { FindingList } from "./finding-list";
import { Summary } from "./summary";

export type Guide = { id: string; name: string };
export type Selection = { finding: Finding } | { absent: Absent; guide: Guide };

export async function loadComparison({ request }: LoaderFunctionArgs) {
  const query = new URL(request.url).searchParams;
  const [leftID, rightID] = [query.get("left") ?? "", query.get("right") ?? ""];
  const [report, guides] = await Promise.all([compareGuides(leftID, rightID), listGuides()]);
  const find = (id: string) => guides.find(({ guide }) => guide.id === id)!;
  const [left, right] = [find(leftID), find(rightID)];
  return { report, left: name(left, right), right: name(right, left) };
}

function name({ guide, number }: GuideVersion, other: GuideVersion): Guide {
  const version = guide.revision_date ?? `version ${number}`;
  return {
    id: guide.id,
    name: guide.partner === other.guide.partner ? `${guide.partner}, ${version}` : guide.partner,
  };
}

function firstFinding({ findings }: Report): Selection | undefined {
  const finding = findings.find(({ verdict }) => verdict === "different") ?? findings[0];
  return finding && { finding };
}

export function ComparisonPage() {
  const { report, left, right } = useLoaderData<typeof loadComparison>();
  const [selection, setSelection] = useState(() => firstFinding(report));
  return (
    <div className="comparison">
      <div className="heading">
        <h1>
          {left.name} and {right.name}
        </h1>
        <a className="button" href={exportURL(left.id, right.id)}>
          Export to CSV
        </a>
      </div>
      <Summary findings={report.findings} />
      <div className="panes">
        <FindingList report={report} left={left} right={right} selection={selection} onSelect={setSelection} />
        <FindingDetail left={left} right={right} selection={selection} />
      </div>
    </div>
  );
}
