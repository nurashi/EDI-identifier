import { useMemo } from "react";
import { Link, useLoaderData } from "react-router";
import type { LoaderFunctionArgs } from "react-router";
import { compareGuides, exportURL, listGuides } from "./api";
import type { GuideVersion } from "./api";
import { DifferenceTable } from "./difference-table";
import { fieldsOf, segmentsOf } from "./fields";
import { countBy, headline } from "./wording";

export type Guide = { id: string; name: string };

export async function loadComparison({ request }: LoaderFunctionArgs) {
  const query = new URL(request.url).searchParams;
  const [leftID, rightID] = [query.get("left") ?? "", query.get("right") ?? ""];
  const [report, guides] = await Promise.all([compareGuides(leftID, rightID), listGuides()]);
  const find = (id: string) => guides.find(({ guide }) => guide.id === id)!;
  const [left, right] = [find(leftID), find(rightID)];
  return { report, left: name(left, right), right: name(right, left) };
}

function name(version: GuideVersion, other: GuideVersion): Guide {
  const { id, partner } = version.guide;
  return { id, name: partner === other.guide.partner ? `${partner} ${edition(version, other)}` : partner };
}

function edition({ guide, number }: GuideVersion, other: GuideVersion): string {
  const [own, others] = [guide.revision_date, other.guide.revision_date];
  if (!own || !others) return `version ${number}`;
  const year = own.slice(0, 4);
  return others.startsWith(year) ? own : year;
}

export function ComparisonPage() {
  const { report, left, right } = useLoaderData<typeof loadComparison>();
  const segments = useMemo(() => segmentsOf(report), [report]);
  const counts = useMemo(() => countBy(fieldsOf(segments)), [segments]);
  return (
    <div className="comparison">
      <div className="heading">
        <h1>{headline(counts, left.name, right.name)}</h1>
        <div className="actions">
          <Link to="/">Choose other guides</Link>
          <a className="button" href={exportURL(left.id, right.id)}>
            Export to CSV
          </a>
        </div>
      </div>
      <p className="summary">
        {[
          counts.review > 0 && `${counts.review} to read by a person`,
          counts.left > 0 && `${counts.left} stated only by ${left.name}`,
          counts.right > 0 && `${counts.right} stated only by ${right.name}`,
          `${counts.agree} the same`,
        ]
          .filter(Boolean)
          .join(", ")}
        . Codes in colour are missing from the other guide’s list. Click a row to see the full rules and the text of both
        guides.
      </p>
      <DifferenceTable segments={segments} left={left} right={right} />
    </div>
  );
}
