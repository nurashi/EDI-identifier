import { ArrowRight, ArrowUpRight, CornerDownLeft, FileText, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { comparisonPath } from "../api";
import type { Finding, GuideVersion, Report } from "../api";
import { codeSets } from "../codes";
import { segmentsOf } from "../fields";
import { findGuide, pairOf } from "../library";
import { PartnerDot } from "../ui/status";
import { Findings } from "../workspace/findings";
import { listModel, locate } from "../workspace/list-model";
import { segmentInfo } from "../x12";
import data from "./features.json";
import sample from "./sample.json";
import "./features.css";

type Data = {
  guides: GuideVersion[];
  revisions: Report;
  codes: { left: string; right: string; finding: Finding };
};

type Sample = { left: GuideVersion; right: GuideVersion; report: Report };

const { guides, revisions, codes } = data as unknown as Data;
const compared = sample as unknown as Sample;
const ignore = () => {};
const NONE = new Set<string>();

const guide = (id: string) => findGuide(guides, id)!;
const elementPath = (left: string, right: string, element: string) =>
  `${comparisonPath(left, right)}&${new URLSearchParams({ el: element })}`;

const pairs = {
  compared: pairOf(compared.left, compared.right),
  revisions: pairOf(guide(revisions.left), guide(revisions.right)),
  codes: pairOf(guide(codes.left), guide(codes.right)),
};

const comparedSegments = segmentsOf(compared.report);
const comparedModel = listModel(comparedSegments, "", NONE);
const usage = locate(comparedSegments, "B10@020/B1002 B10@020/B1002")!;
const qualifier = locate(segmentsOf(revisions), `left ${revisions.left_only.at(-1)!.key}`)!;
const sets = codeSets(codes.finding.left_value, codes.finding.right_value);

function Base({ offset }: { offset: string }) {
  return (
    <div className="shot-base" style={{ translate: offset }}>
      <div className="comparison">
        <Findings blocks={comparedModel.blocks} open={NONE} onToggle={ignore} onSelect={ignore} {...pairs.compared} />
      </div>
    </div>
  );
}

function Shot({ kind, base, children }: { kind: string; base: string; children: ReactNode }) {
  return (
    <div className="shot" data-shot={kind} aria-hidden="true" inert>
      <div className="shot-stage">
        <div className="shot-scene">
          <Base offset={base} />
          <div className="shot-focal">{children}</div>
        </div>
      </div>
      <div className="shot-focus" />
    </div>
  );
}

function UsageRow() {
  const { segment, field } = usage;
  return (
    <div className="focal-panel focal-row">
      <Findings
        blocks={[{ kind: "segment", segment, differing: [{ field, name: usage.name }], same: [] }]}
        open={NONE}
        onToggle={ignore}
        selected={field.id}
        onSelect={ignore}
        {...pairs.compared}
      />
    </div>
  );
}

function SpineChips() {
  const chips = [
    { label: "L11", qualifier: "QN", mark: "agree" },
    { label: "L11", qualifier: "VT", mark: "left", current: true },
    { label: "K1", mark: "agree" },
  ];
  return (
    <div className="focal-panel focal-spine">
      <p className="focal-caption">
        <span>Loop 0200</span>
        <span className="focal-legend">
          <i data-mark="left" />
          only {pairs.revisions.left.name}
        </span>
      </p>
      <div className="focal-chips">
        {chips.map(({ label, qualifier, mark, current }) => (
          <span
            key={`${label}${qualifier}`}
            className="spine-segment"
            data-mark={mark}
            data-current={current || undefined}
          >
            <code>{label}</code>
            {qualifier && <span className="spine-qualifier">{qualifier}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

function Excerpt() {
  const lines = qualifier.field.left[0]!.excerpt.split(" / ");
  return (
    <div className="focal-panel focal-excerpt">
      <p className="focal-caption">
        <span>
          <PartnerDot side="left" /> {pairs.revisions.left.name}
        </span>
        <span className="focal-page">
          Page {qualifier.field.left[0]!.page}
          <ArrowUpRight size={12} />
        </span>
      </p>
      <blockquote>
        {lines.map((line) => (
          <p key={line} data-cited={line.startsWith("VT") || undefined}>
            {line}
          </p>
        ))}
      </blockquote>
    </div>
  );
}

function CodeChips() {
  const groups = [
    { title: `Only ${pairs.codes.left.name}`, codes: sets.left, side: "left" },
    { title: "Accepted by both", codes: sets.both.slice(0, 6), more: sets.both.length - 6 },
  ];
  return (
    <div className="focal-panel focal-codes">
      <p className="focal-caption">
        <span>
          <code>AT701</code> Shipment Status Code
        </span>
      </p>
      {groups.map(({ title, codes: list, side, more }) => (
        <div key={title} className="code-group" data-side={side}>
          <p className="code-group-title">
            {title} <span className="count">{side ? list.length : sets.both.length}</span>
          </p>
          <ul className="chips">
            {list.map((code) => (
              <li key={code}>{code}</li>
            ))}
            {more ? <li className="chips-more">+{more}</li> : null}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Palette() {
  return (
    <div className="focal-panel focal-palette">
      <div className="palette-input">
        <Search size={14} />
        <span className="focal-query">at7</span>
        <kbd>Esc</kbd>
      </div>
      <div className="palette-list">
        <p className="palette-group-name">Jump to</p>
        <div className="palette-option" aria-selected="true">
          <span className="palette-label">AT7</span>
          <span className="palette-detail">{segmentInfo("AT7").name}</span>
          <CornerDownLeft size={13} className="palette-enter" />
        </div>
      </div>
    </div>
  );
}

function ImportProgress() {
  return (
    <div className="focal-panel focal-import">
      <p className="focal-title">Import a guide</p>
      <div className="file-chosen">
        <FileText size={16} />
        <span className="file-name">kbx-214.pdf</span>
        <span className="file-size">899 KB</span>
      </div>
      <div className="progress">
        <span className="progress-bar" />
        <span>Reading every page and checking each excerpt against it.</span>
        <span className="progress-time">12 s</span>
      </div>
    </div>
  );
}

type Feature = {
  id: string;
  wide?: boolean;
  base: string;
  title: string;
  text: string;
  action: string;
  to: string;
  focal: ReactNode;
};

const FEATURES: Feature[] = [
  {
    id: "compare",
    wide: true,
    base: "-120px -60px",
    title: "Two guides, side by side",
    text: "Each rule where C.H. Robinson and KBX differ, with the page of both values.",
    action: "Open this comparison",
    to: elementPath(compared.left.guide.id, compared.right.guide.id, usage.field.id),
    focal: <UsageRow />,
  },
  {
    id: "spine",
    base: "40px -140px",
    title: "The message, segment by segment",
    text: "Every segment in its loop, each difference marked where it sits.",
    action: "Jump to L11 VT",
    to: elementPath(revisions.left, revisions.right, `left ${revisions.left_only[0]!.key}`),
    focal: <SpineChips />,
  },
  {
    id: "codes",
    base: "-260px -20px",
    title: "Code lists, split",
    text: "The status codes only one partner accepts, and the ones both do.",
    action: "Open KBX and Domtar",
    to: elementPath(codes.left, codes.right, `${codes.finding.left_key} ${codes.finding.right_key}`),
    focal: <CodeChips />,
  },
  {
    id: "palette",
    base: "-60px -220px",
    title: "Jump anywhere with ⌘K",
    text: "Open a comparison or a segment from the keyboard.",
    action: "Try it in the workspace",
    to: "/workspace",
    focal: <Palette />,
  },
  {
    id: "import",
    base: "-200px -120px",
    title: "Import a PDF",
    text: "Each page is read and every excerpt is checked before the guide is stored.",
    action: "Open the workspace",
    to: "/workspace",
    focal: <ImportProgress />,
  },
  {
    id: "evidence",
    wide: true,
    base: "-20px -40px",
    title: "Every value with its page",
    text: "The lines a rule was read from, cited by page in the partner’s own PDF.",
    action: "How pages are checked",
    to: "#evidence",
    focal: <Excerpt />,
  },
];

function Action({ to, children }: { to: string; children: ReactNode }) {
  const content = (
    <>
      {children}
      <ArrowRight size={14} aria-hidden="true" />
    </>
  );
  return to.startsWith("#") ? (
    <a href={to} className="feature-action">
      {content}
    </a>
  ) : (
    <Link to={to} className="feature-action">
      {content}
    </Link>
  );
}

export function Features() {
  return (
    <section id="features" className="features" aria-labelledby="features-title">
      <header className="features-head">
        <div>
          <h2 id="features-title">One workspace for every partner guide</h2>
          <p>
            Each guide is read from its PDF, aligned by segment, position, loop, element and qualifier, and compared in
            usage, codes, repetition, syntax rules and notes.
          </p>
        </div>
        <Link to="/workspace" className="feature-action">
          Open the workspace
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </header>
      <div className="features-grid">
        {FEATURES.map(({ id, wide, base, title, text, action, to, focal }) => (
          <article key={id} className="feature" data-wide={wide || undefined}>
            <Shot kind={id} base={base}>
              {focal}
            </Shot>
            <div className="feature-text">
              <h3>{title}</h3>
              <p>{text}</p>
              <Action to={to}>{action}</Action>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
