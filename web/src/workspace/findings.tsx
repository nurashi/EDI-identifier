import { ChevronRight } from "lucide-react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { pageURL } from "../api";
import type { Side } from "../api";
import { differencesOf, isEmpty } from "../differences";
import type { Difference, Value } from "../differences";
import type { Field, Segment } from "../fields";
import type { Guide, Pair } from "../library";
import { PartnerDot, StatusIcon } from "../ui/status";
import { count } from "../wording";
import { segmentInfo } from "../x12";
import { partsOf } from "./list-model";
import type { Block, Part } from "./list-model";

const SHOWN_CODES = 10;
const SHOWN_RULES = 3;

export const segmentAnchor = (segment: Segment) =>
  `segment-${segment.key.position}-${segment.key.qualifiers.join("-")}`;

export const fieldAnchor = (field: Field) => `field-${field.id.replace(/[^A-Za-z0-9]+/g, "-")}`;

type Selection = {
  selected?: string;
  onSelect: (field: Field) => void;
  onPage?: (field: Field, side: Side, page: number) => void;
};

type Props = Pair &
  Selection & {
    blocks: Block[];
    open: ReadonlySet<string>;
    onToggle: (id: string) => void;
  };

export function Findings({ blocks, open, onToggle, left, right, selected, onSelect, onPage }: Props) {
  const pair = { left, right };
  const selection = { selected, onSelect, onPage };
  return (
    <div className="findings">
      <div className="findings-columns" aria-hidden="true">
        <span>Element</span>
        <span>Property</span>
        <span>
          <PartnerDot side="left" /> {left.name}
        </span>
        <span>
          <PartnerDot side="right" /> {right.name}
        </span>
      </div>
      {blocks.map((block) => {
        if (block.kind === "segment") {
          const id = block.segment.id;
          return (
            <SegmentBlock key={id} segment={block.segment}>
              {[...block.differing, ...(open.has(id) ? block.same : [])].map((part) => (
                <FieldRow key={part.field.id} part={part} {...pair} {...selection} />
              ))}
              {block.same.length > 0 && (
                <SameToggle
                  label={sameLabel(block.same)}
                  codes={block.same.map(({ field }) => field.key.name)}
                  open={open.has(id)}
                  onToggle={() => onToggle(id)}
                />
              )}
            </SegmentBlock>
          );
        }
        if (block.kind === "one-guide") {
          return (
            <section key="one-guide" className="segment" aria-labelledby="one-guide">
              <header className="segment-head">
                <h2 id="one-guide" className="segment-title">
                  Segments that only one guide defines
                </h2>
                <span className="segment-place">{count(block.parts.length, "segment")}</span>
              </header>
              <ul className="rows">
                {block.parts.map((part) => (
                  <FieldRow key={part.field.id} part={part} {...pair} {...selection} />
                ))}
              </ul>
            </section>
          );
        }
        return (
          <section key="same" className="segment same-block" aria-label="Segments with the same rules">
            <ul className="rows">
              <SameToggle
                label={count(block.segments.length, "segment")}
                codes={block.segments.map(({ key }) => key.segment)}
                open={open.has("same")}
                onToggle={() => onToggle("same")}
                wide
              />
            </ul>
            {open.has("same") &&
              block.segments.map((segment) => (
                <SegmentBlock key={segment.id} segment={segment}>
                  {partsOf(segment).map((part) => (
                    <FieldRow key={part.field.id} part={part} {...pair} {...selection} />
                  ))}
                </SegmentBlock>
              ))}
          </section>
        );
      })}
    </div>
  );
}

function sameLabel(parts: Part[]): string {
  const elements = parts.filter(({ field }) => field.key.element).length;
  const labels = [parts.length > elements && "the whole segment", elements > 0 && count(elements, "element")];
  return labels.filter(Boolean).join(" and ");
}

type SegmentProps = { segment: Segment; children: ReactNode };

function SegmentBlock({ segment, children }: SegmentProps) {
  const { key } = segment;
  const info = segmentInfo(key.segment);
  const titleID = `${segmentAnchor(segment)}-title`;
  return (
    <section id={segmentAnchor(segment)} className="segment" aria-labelledby={titleID}>
      <header className="segment-head">
        <h2 id={titleID} className="segment-title">
          <code className="segment-code">{key.segment}</code>
          <span>{info.name || key.segment}</span>
          {key.qualifiers.length > 0 && <code className="qualifier">{key.qualifiers.join(", ")}</code>}
        </h2>
        {info.purpose && <span className="segment-purpose">{info.purpose}</span>}
        <span className="segment-place">
          {key.loops.length > 0 && <>Loop {key.loops.join(" › ")} · </>}Position {key.position}
        </span>
      </header>
      <ul className="rows">{children}</ul>
    </section>
  );
}

type SameToggleProps = { label: string; codes: string[]; open: boolean; onToggle: () => void; wide?: boolean };

function SameToggle({ label, codes, open, onToggle, wide }: SameToggleProps) {
  return (
    <li className={wide ? "same-toggle wide" : "same-toggle"}>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <ChevronRight size={14} className="chevron" aria-hidden="true" />
        {open ? "Hide" : "Show"} {label} with the same rules
      </button>
      {!open && <code className="same-codes">{[...new Set(codes)].join(" ")}</code>}
    </li>
  );
}

const SAME: Difference = { property: "All", kind: "value", left: { text: "same" }, right: { text: "same" } };

type RowProps = Pair & Selection & { part: Part };

function FieldRow({ part: { field, name, elements }, left, right, selected, onSelect, onPage }: RowProps) {
  const differences = differencesOf(field, elements);
  const rows = differences.length > 0 ? differences : [SAME];
  const isSelected = selected === field.id;
  const select = (event: MouseEvent) => {
    if (!(event.target as Element).closest("a")) onSelect(field);
  };

  return (
    <li
      id={fieldAnchor(field)}
      className="row"
      data-status={field.status}
      data-selected={isSelected || undefined}
      style={{ "--lines": rows.length } as CSSProperties}
      onClick={select}
    >
      <button
        type="button"
        className="row-element"
        aria-pressed={isSelected}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(field);
        }}
      >
        <StatusIcon status={field.status} />
        <code className="row-id">{field.key.name}</code> <span className="row-name">{name}</span>
      </button>
      {rows.map((difference) => (
        <div key={difference.property} className="line">
          <span className="property">{difference.property}</span>
          <ValueCell
            side="left"
            guide={left}
            value={difference.left}
            kind={difference.kind}
            onOpen={onPage && ((page) => onPage(field, "left", page))}
          />
          <ValueCell
            side="right"
            guide={right}
            value={difference.right}
            kind={difference.kind}
            onOpen={onPage && ((page) => onPage(field, "right", page))}
          />
        </div>
      ))}
    </li>
  );
}

const MISSING: Record<Difference["kind"], string> = {
  presence: "not in this guide",
  value: "not stated",
  codes: "not stated",
  rules: "no such rule",
  notes: "none",
};

type ValueProps = {
  side: Side;
  guide: Guide;
  value: Value;
  kind: Difference["kind"];
  onOpen?: (page: number) => void;
};

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

type PageLinkProps = {
  guide: Guide;
  page: number;
  label?: string;
  className?: string;
  onOpen?: (page: number) => void;
};

export function PageLink({ guide, page, label, className = "page", onOpen }: PageLinkProps) {
  return (
    <a
      className={className}
      href={pageURL(guide.id, page)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${guide.name}, page ${page}`}
      onClick={(event) => {
        if (!onOpen || !isPlainClick(event)) return;
        event.preventDefault();
        onOpen(page);
      }}
    >
      {label ?? `p. ${page}`}
    </a>
  );
}

function ValueCell({ side, guide, value, kind, onOpen }: ValueProps) {
  const { text, note, items = [], shared = [], page } = value;
  if (isEmpty(value)) {
    return (
      <div className="value missing" data-side={side}>
        {MISSING[kind]}
      </div>
    );
  }
  const codes = [...items, ...shared];
  const rules = items.slice(0, SHOWN_RULES);
  return (
    <div className="value" data-side={side}>
      <div className="value-body">
        {text && <strong>{text}</strong>}
        {note && <span className="note"> {note}</span>}
        {kind === "codes" && codes.length > 0 && (
          <span className="codes">
            {codes.slice(0, SHOWN_CODES).map((code) => (
              <code key={code} className={items.includes(code) ? "code own" : "code"}>
                {code}
              </code>
            ))}
            {codes.length > SHOWN_CODES && <span className="note">+{codes.length - SHOWN_CODES}</span>}
          </span>
        )}
        {kind === "rules" &&
          rules.map((rule) => (
            <span key={rule} className="rule">
              {rule}
            </span>
          ))}
        {kind === "rules" && items.length > rules.length && (
          <span className="note">and {items.length - rules.length} more</span>
        )}
      </div>
      {page && <PageLink guide={guide} page={page} onOpen={onOpen} />}
    </div>
  );
}
