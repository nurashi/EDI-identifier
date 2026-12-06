import { pageURL } from "./api";
import type { Category, Evidence, Finding } from "./api";
import type { Guide, Selection } from "./comparison-page";
import { CATEGORIES, VERDICTS } from "./labels";
import { location, parseKey } from "./requirement-key";

const SUPPORT: Record<Category, Evidence["supports"]> = {
  usage: ["usage"],
  codes: ["codes"],
  repetition: ["max_use", "loop_repeat"],
  syntax: ["conditions"],
  condition: ["conditions"],
};

export function relevantEvidence(evidence: Evidence[], category: Category): Evidence[] {
  const relevant = evidence.filter(({ supports }) => supports?.some((field) => SUPPORT[category]?.includes(field)));
  return relevant.length > 0 ? relevant : evidence;
}

function Side({ guide, value, evidence }: { guide: Guide; value: string; evidence: Evidence[] }) {
  return (
    <section className="side">
      <h3>{guide.name}</h3>
      <p className="value">
        {value.split(" | ").map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      {evidence.map(({ page, excerpt }) => (
        <figure key={`${page} ${excerpt}`}>
          <figcaption>
            <a href={pageURL(guide.id, page)} target="_blank" rel="noreferrer">
              Page {page}
            </a>
          </figcaption>
          <blockquote>
            {excerpt.split(" / ").map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </blockquote>
        </figure>
      ))}
    </section>
  );
}

function reasons(detail: string, left: Guide, right: Guide): string[] {
  const named = detail.replaceAll(left.id, left.name).replaceAll(right.id, right.name);
  return named.split("; ").map((reason) => reason.replaceAll(" | ", "; "));
}

function Compared({ finding, left, right }: { finding: Finding; left: Guide; right: Guide }) {
  const key = parseKey(finding.left_key);
  return (
    <article className="detail">
      <h2>
        <code>{key.name}</code> {CATEGORIES[finding.category]}
        <span className={`verdict ${finding.verdict}`}>{VERDICTS[finding.verdict]}</span>
      </h2>
      <p className="muted">{location(key)}</p>
      {finding.detail && (
        <p className="reason">
          {reasons(finding.detail, left, right).map((reason) => (
            <span key={reason}>{reason}</span>
          ))}
        </p>
      )}
      <div className="sides">
        <Side
          guide={left}
          value={finding.left}
          evidence={relevantEvidence(finding.left_evidence, finding.category)}
        />
        <Side
          guide={right}
          value={finding.right}
          evidence={relevantEvidence(finding.right_evidence, finding.category)}
        />
      </div>
    </article>
  );
}

type Props = { left: Guide; right: Guide; selection: Selection | undefined };

export function FindingDetail({ left, right, selection }: Props) {
  if (!selection) {
    return <p className="empty">These guides have no requirements in common.</p>;
  }
  if ("finding" in selection) {
    return <Compared finding={selection.finding} left={left} right={right} />;
  }
  const { absent, guide } = selection;
  const key = parseKey(absent.key);
  return (
    <article className="detail">
      <h2>
        <code>{key.name}</code>
      </h2>
      <p className="muted">{location(key)}</p>
      <div className="sides">
        <Side guide={guide} value="Defined in this guide only" evidence={absent.evidence} />
      </div>
    </article>
  );
}
