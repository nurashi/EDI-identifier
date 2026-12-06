import { pageURL } from "./api";
import type { Evidence, Finding } from "./api";
import type { Guide } from "./comparison-page";
import { ownRules } from "./differences";
import type { Field } from "./fields";

type Side = "left" | "right";

function Codes({ finding, side }: { finding: Finding; side: Side }) {
  const [own, others] =
    side === "left" ? [finding.left_codes, finding.right_codes] : [finding.right_codes, finding.left_codes];
  if (!own) return null;
  return (
    <section>
      <h4>Codes</h4>
      <ul className="chips">
        {own.map((code) => (
          <li key={code} className={others && !others.includes(code) ? "unshared" : undefined}>
            {code}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Rules({ finding, side }: { finding: Finding; side: Side }) {
  if (finding[side] === "not stated") return null;
  const own = finding.verdict === "same" ? [] : ownRules(finding, side);
  return (
    <section>
      <h4>{finding.category === "syntax" ? "Syntax" : "Conditions"}</h4>
      {finding[side].split(" | ").map((rule) => (
        <p key={rule} className={own.includes(rule) ? "unshared" : undefined}>
          {rule.replace(/^\[\w+\] /, "")}
        </p>
      ))}
    </section>
  );
}

function Excerpts({ guide, evidence }: { guide: Guide; evidence: Evidence[] }) {
  return [...Map.groupBy(evidence, ({ page }) => page)].map(([page, entries]) => (
    <section key={page}>
      <h4>
        <a href={pageURL(guide.id, page)} target="_blank" rel="noreferrer">
          Page {page}
        </a>
      </h4>
      <blockquote>
        {[...new Set(entries.flatMap(({ excerpt }) => excerpt.split(" / ")))].map((line) => (
          <p key={line}>{line}</p>
        ))}
      </blockquote>
    </section>
  ));
}

export function FieldDetail({ field, left, right }: { field: Field; left: Guide; right: Guide }) {
  const sides = [
    { side: "left" as const, guide: left, evidence: field.left },
    { side: "right" as const, guide: right, evidence: field.right },
  ];
  return (
    <div className="detail">
      {sides.map(({ side, guide, evidence }) => (
        <div key={side} className={side}>
          <h3>{guide.name}</h3>
          {evidence.length === 0 && <p>Not in this guide</p>}
          {field.findings.map((finding) => {
            if (finding.category === "codes") return <Codes key="codes" finding={finding} side={side} />;
            if (finding.category === "syntax" || finding.category === "condition") {
              return <Rules key={finding.category} finding={finding} side={side} />;
            }
            return null;
          })}
          <Excerpts guide={guide} evidence={evidence} />
        </div>
      ))}
    </div>
  );
}
