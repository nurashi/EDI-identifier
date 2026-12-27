import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { Evidence, Finding, Side, Statement } from "../api";
import { codeSets } from "../codes";
import { statementOf } from "../differences";
import type { Field, Segment } from "../fields";
import type { Guide, Pair } from "../library";
import { PartnerDot, STATUS_LABEL, StatusIcon } from "../ui/status";
import { segmentInfo } from "../x12";
import { PageLink } from "./findings";
import { qualified } from "./list-model";

type Props = Pair & {
  field: Field;
  segment?: Segment;
  name: string;
  onClose: () => void;
  onPage?: (side: Side, page: number) => void;
};

const CATEGORY: Record<Finding["category"], string> = {
  usage: "Usage",
  codes: "Codes",
  repetition: "Repetition",
  syntax: "Syntax rules",
  condition: "Notes in free text",
};

function statusLine(field: Field, { left, right }: Pair): string {
  if (field.status === "left") return `Only ${left.name} states it`;
  if (field.status === "right") return `Only ${right.name} states it`;
  return STATUS_LABEL[field.status];
}

export function Inspector({ field, segment, name, left, right, onClose, onPage }: Props) {
  const pair = { left, right };
  const key = segment?.key ?? field.key;
  const info = segmentInfo(key.segment);
  const differing = field.findings.filter(({ verdict }) => verdict !== "same");
  const same = field.findings.filter(({ verdict }) => verdict === "same");

  return (
    <aside className="inspector" aria-label={`${field.key.name} in both guides`}>
      <header className="inspector-head">
        <p className="inspector-context">
          <code>{key.segment}</code> {qualified(info.name || key.segment, key.qualifiers)}
          {key.loops.length > 0 && <> · loop {key.loops.join(" › ")}</>} · position {key.position}
        </p>
        <h2 className="inspector-title">
          <code>{field.key.name}</code>
          <span>{name}</span>
        </h2>
        <p className="inspector-status" data-status={field.status}>
          <StatusIcon status={field.status} />
          {statusLine(field, pair)}
        </p>
        <button
          type="button"
          className="icon-button inspector-close"
          onClick={onClose}
          aria-label="Close the inspector"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="inspector-body">
        {field.findings.length === 0 && (
          <section className="block">
            <h3>Presence</h3>
            <p className="block-text">
              Only {field.status === "left" ? left.name : right.name} defines this segment. The other guide does not
              mention it, so a message that sends it may be rejected there.
            </p>
          </section>
        )}
        {differing.map((finding) => (
          <FindingBlock key={finding.category} finding={finding} {...pair} />
        ))}
        {same.length > 0 && (
          <section className="block quiet">
            <h3>Same in both</h3>
            <p className="block-text">{same.map(({ category }) => CATEGORY[category]).join(", ")}</p>
          </section>
        )}
        <section className="block sources" aria-label="What the guides say">
          <h3>In the guides</h3>
          <Sources side="left" guide={left} evidence={field.left} onOpen={onPage && ((page) => onPage("left", page))} />
          <Sources
            side="right"
            guide={right}
            evidence={field.right}
            onOpen={onPage && ((page) => onPage("right", page))}
          />
        </section>
      </div>
    </aside>
  );
}

function Sides({ left, right, render }: Pair & { render: (side: Side) => ReactNode }) {
  return (
    <div className="sides">
      {(["left", "right"] as const).map((side) => (
        <div key={side} className="side" data-side={side}>
          <span className="side-name">
            <PartnerDot side={side} /> {side === "left" ? left.name : right.name}
          </span>
          <div className="side-value">{render(side)}</div>
        </div>
      ))}
    </div>
  );
}

function usageText({ level, label }: Statement): string {
  if (!level) return "not stated";
  const text = level.replaceAll("_", " ");
  return label && label.toLowerCase() !== text ? `${label} (${text})` : text;
}

function codesText({ codes, all_codes, standard_total, reference }: Statement): string {
  if (codes) return codes.length === 1 ? "1 code" : `${codes.length} codes`;
  if (all_codes) return standard_total ? `all ${standard_total} standard codes` : "all standard codes";
  if (reference) return `same list as ${reference}`;
  return "not stated";
}

function CodeGroup({ title, codes, side }: { title: string; codes: string[]; side?: Side }) {
  if (codes.length === 0) return null;
  return (
    <div className="code-group" data-side={side}>
      <p className="code-group-title">
        {title} <span className="count">{codes.length}</span>
      </p>
      <ul className="chips">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
    </div>
  );
}

function Rules({ statement: { rules, unshared = [] } }: { statement: Statement }) {
  if (!rules?.length) return <span className="missing">none</span>;
  return (
    <ul className="rule-list">
      {rules.map((rule) => (
        <li key={rule} className={unshared.includes(rule) ? "own" : undefined}>
          {rule}
        </li>
      ))}
    </ul>
  );
}

export function FindingBlock({ finding, left, right }: Pair & { finding: Finding }) {
  const pair = { left, right };
  const statement = (side: Side) => statementOf(finding, side);
  return (
    <section className="block" data-category={finding.category}>
      <h3>{CATEGORY[finding.category]}</h3>
      {finding.category === "usage" && (
        <Sides {...pair} render={(side) => <strong>{usageText(statement(side))}</strong>} />
      )}
      {finding.category === "codes" && (
        <>
          <Sides {...pair} render={(side) => <strong>{codesText(statement(side))}</strong>} />
          <CodeSplit finding={finding} {...pair} />
        </>
      )}
      {finding.category === "repetition" && (
        <dl className="limits">
          {(["max_use", "loop_repeat"] as const).map((limit) => {
            const [l, r] = [finding.left_value[limit], finding.right_value[limit]];
            if (!l && !r) return null;
            return (
              <div key={limit} className="limit">
                <dt>{limit === "max_use" ? "Max use" : "Loop repeat"}</dt>
                <dd data-side="left">{l ?? "not stated"}</dd>
                <dd data-side="right">{r ?? "not stated"}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {(finding.category === "syntax" || finding.category === "condition") && (
        <Sides {...pair} render={(side) => <Rules statement={statement(side)} />} />
      )}
    </section>
  );
}

function CodeSplit({ finding, left, right }: Pair & { finding: Finding }) {
  const sets = codeSets(finding.left_value, finding.right_value);
  return (
    <div className="code-split">
      <CodeGroup title={`Only ${left.name}`} codes={sets.left} side="left" />
      <CodeGroup title={`Only ${right.name}`} codes={sets.right} side="right" />
      <CodeGroup title="Accepted by both" codes={sets.both} />
    </div>
  );
}

type SourcesProps = { side: Side; guide: Guide; evidence: Evidence[]; onOpen?: (page: number) => void };

export function Sources({ side, guide, evidence, onOpen }: SourcesProps) {
  const pages = [...Map.groupBy(evidence, ({ page }) => page)];
  return (
    <div className="source" data-side={side}>
      <p className="source-name">
        <PartnerDot side={side} /> {guide.name}
      </p>
      {pages.length === 0 && <p className="missing">Not in this guide</p>}
      {pages.map(([page, entries]) => (
        <figure key={page} className="excerpt">
          <figcaption>
            <PageLink guide={guide} page={page} label={`Page ${page}`} className="source-link" onOpen={onOpen} />
          </figcaption>
          <blockquote>
            {[...new Set(entries.flatMap(({ excerpt }) => excerpt.split(" / ")))].map((line) => (
              <p key={line}>{line}</p>
            ))}
          </blockquote>
        </figure>
      ))}
    </div>
  );
}
