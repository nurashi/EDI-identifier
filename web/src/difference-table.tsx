import { useState } from "react";
import type { MouseEvent } from "react";
import { pageURL } from "./api";
import type { Side } from "./api";
import type { Guide } from "./comparison-page";
import { differencesOf, isEmpty } from "./differences";
import type { Difference, Value } from "./differences";
import { FieldDetail } from "./field-detail";
import type { Field, Segment } from "./fields";
import { segmentInfo } from "./x12";

const SHOWN_CODES = 8;
const SHOWN_RULES = 3;

type Pair = { left: Guide; right: Guide };

const isInOneGuide = ({ field }: Segment) => field?.findings.length === 0;

const isSame = ({ field, elements }: Segment) =>
  elements.every(({ status }) => status === "agree") && (!field || field.status === "agree");

export function DifferenceTable({ segments, left, right }: { segments: Segment[] } & Pair) {
  const [showSame, setShowSame] = useState(false);
  const inOneGuide = segments.filter(isInOneGuide);
  const same = segments.filter(isSame);
  const differing = segments.filter((segment) => !isInOneGuide(segment) && !isSame(segment));

  return (
    <div className="sheet">
      <table>
        <thead>
          <tr>
            <th scope="col">Element</th>
            <th scope="col">Name</th>
            <th scope="col">Property</th>
            <th scope="col" className="left">
              {left.name}
            </th>
            <th scope="col" className="right">
              {right.name}
            </th>
          </tr>
        </thead>
        {differing.map((segment) => (
          <SegmentRows key={segment.id} segment={segment} left={left} right={right} />
        ))}
        {inOneGuide.length > 0 && (
          <tbody>
            <tr className="segment">
              <th scope="rowgroup" colSpan={5}>
                Segments that only one guide has
              </th>
            </tr>
            {inOneGuide.map(({ id, key, field, elements }) => (
              <FieldRows
                key={id}
                field={field!}
                name={`${segmentInfo(key.segment).name}${key.qualifiers.length > 0 ? ` (${key.qualifiers.join(", ")})` : ""}`}
                elements={elements.length}
                left={left}
                right={right}
              />
            ))}
          </tbody>
        )}
        {same.length > 0 && (
          <tbody>
            <SameRow
              count={same.length}
              noun="segment"
              codes={same.map(({ key }) => key.segment)}
              open={showSame}
              onToggle={() => setShowSame(!showSame)}
            />
          </tbody>
        )}
        {showSame && same.map((segment) => <SegmentRows key={segment.id} segment={segment} left={left} right={right} />)}
      </table>
    </div>
  );
}

function SegmentRows({ segment: { key, field, elements }, left, right }: { segment: Segment } & Pair) {
  const [showSame, setShowSame] = useState(false);
  const { name, purpose } = segmentInfo(key.segment);
  const differing = elements.filter(({ status }) => status !== "agree");
  const same = elements.filter(({ status }) => status === "agree");

  return (
    <tbody>
      <tr className="segment">
        <th scope="rowgroup" colSpan={5}>
          <code>{key.segment}</code> {name}
          {purpose && <span className="muted"> ({purpose})</span>}
          <span className="place">
            position {key.position}
            {key.loops.length > 0 && `, loop ${key.loops.join(" / ")}`}
            {key.qualifiers.length > 0 && `, qualifier ${key.qualifiers.join(", ")}`}
          </span>
        </th>
      </tr>
      {field && field.status !== "agree" && <FieldRows field={field} name="Whole segment" left={left} right={right} />}
      {differing.map((element) => (
        <FieldRows key={element.id} field={element} name={element.name} left={left} right={right} />
      ))}
      {showSame &&
        same.map((element) => (
          <FieldRows key={element.id} field={element} name={element.name} left={left} right={right} />
        ))}
      {same.length > 0 && (
        <SameRow
          count={same.length}
          noun="element"
          codes={same.map((element) => element.key.element)}
          open={showSame}
          onToggle={() => setShowSame(!showSame)}
        />
      )}
    </tbody>
  );
}

type SameRowProps = { count: number; noun: string; codes: string[]; open: boolean; onToggle: () => void };

function SameRow({ count, noun, codes, open, onToggle }: SameRowProps) {
  return (
    <tr className="same">
      <td colSpan={5}>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          {open ? "Hide" : "Show"} {count} {noun}
          {count > 1 && "s"} with the same rules
        </button>
        {!open && <code>{[...new Set(codes)].join(" ")}</code>}
      </td>
    </tr>
  );
}

const SAME: Difference = { property: "All", kind: "value", left: { text: "same" }, right: { text: "same" } };

type FieldRowsProps = { field: Field; name: string; elements?: number } & Pair;

function FieldRows({ field, name, elements, left, right }: FieldRowsProps) {
  const [open, setOpen] = useState(false);
  const differences = differencesOf(field, elements);
  const rows = differences.length > 0 ? differences : [SAME];
  const toggle = (event: MouseEvent) => {
    if (!(event.target as Element).closest("a, button")) setOpen(!open);
  };

  return (
    <>
      {rows.map((difference, i) => (
        <tr key={difference.property} className={open ? "field open" : "field"} data-first={i === 0} onClick={toggle}>
          {i === 0 && (
            <>
              <th scope="row" rowSpan={rows.length}>
                <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M4 2l4 4-4 4" />
                  </svg>
                  <code>{field.key.name}</code>
                </button>
              </th>
              <td rowSpan={rows.length}>{name}</td>
            </>
          )}
          <td className="property">{difference.property}</td>
          <ValueCell side="left" guide={left} value={difference.left} kind={difference.kind} />
          <ValueCell side="right" guide={right} value={difference.right} kind={difference.kind} />
        </tr>
      ))}
      {open && (
        <tr className="expanded">
          <td colSpan={5}>
            <FieldDetail field={field} left={left} right={right} />
          </td>
        </tr>
      )}
    </>
  );
}

function CodeLine({ own, shared }: { own: string[]; shared: string[] }) {
  const codes = [...own, ...shared];
  if (codes.length === 0) return null;
  return (
    <div className="codes">
      {codes.slice(0, SHOWN_CODES).map((code) => (
        <code key={code} className={own.includes(code) ? "unshared" : undefined}>
          {code}
        </code>
      ))}
      {codes.length > SHOWN_CODES && <span className="muted">and {codes.length - SHOWN_CODES} more</span>}
    </div>
  );
}

const MISSING: Record<Difference["kind"], string> = {
  presence: "not in this guide",
  value: "not stated",
  codes: "not stated",
  rules: "no such rule",
  notes: "none",
};

type ValueCellProps = { side: Side; guide: Guide; value: Value; kind: Difference["kind"] };

function ValueCell({ side, guide, value, kind }: ValueCellProps) {
  const { text, note, items = [], shared = [], page } = value;
  if (isEmpty(value)) return <td className={`${side} missing`}>{MISSING[kind]}</td>;
  const rules = items.slice(0, SHOWN_RULES);
  return (
    <td className={side}>
      <div className="value">
        <div>
          {text && <strong>{text}</strong>}
          {note && <span className="muted"> {note}</span>}
          {kind === "codes" && <CodeLine own={items} shared={shared} />}
          {kind === "rules" && rules.map((rule) => <p key={rule}>{rule}</p>)}
          {kind === "rules" && items.length > rules.length && (
            <span className="muted">and {items.length - rules.length} more</span>
          )}
        </div>
        {page && (
          <a href={pageURL(guide.id, page)} target="_blank" rel="noreferrer" aria-label={`${guide.name}, page ${page}`}>
            p. {page}
          </a>
        )}
      </div>
    </td>
  );
}
