import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { comparisonPath } from "../api";
import type { Finding, GuideVersion, Report } from "../api";
import { fieldsOf, segmentsOf } from "../fields";
import { findGuide, pairOf, versionLabel } from "../library";
import { countBy } from "../wording";
import { PairCrumbs, Summary } from "../workspace/comparison";
import { Findings } from "../workspace/findings";
import { FindingBlock, Sources } from "../workspace/inspector";
import { listModel, locate } from "../workspace/list-model";
import { Spine } from "../workspace/spine";
import { Sidebar } from "../workspace/workspace";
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

const revisionSegments = segmentsOf(revisions);
const added = locate(revisionSegments, `left ${revisions.left_only[0]!.key}`)!;
const comparedModel = listModel(segmentsOf(compared.report), "", NONE);
const revisionModel = listModel(revisionSegments, "", NONE);

function Shot({ kind, children }: { kind: string; children: ReactNode }) {
  return (
    <div className="shot" data-shot={kind} aria-hidden="true" inert>
      <div className="shot-stage">
        <div className="shot-object">{children}</div>
      </div>
      <div className="shot-focus" />
    </div>
  );
}

type Feature = { id: string; wide?: boolean; title: string; text: string; action: string; to: string; shot: ReactNode };

const FEATURES: Feature[] = [
  {
    id: "compare",
    wide: true,
    title: "Two guides, side by side",
    text: "Every element where C.H. Robinson and KBX state different rules, with the page of each value.",
    action: "Open this comparison",
    to: comparisonPath(compared.left.guide.id, compared.right.guide.id),
    shot: (
      <div className="comparison">
        <Findings
          blocks={comparedModel.blocks.slice(0, 2)}
          open={NONE}
          onToggle={ignore}
          selected="B10@020/B1002 B10@020/B1002"
          onSelect={ignore}
          {...pairs.compared}
        />
      </div>
    ),
  },
  {
    id: "spine",
    title: "The message, segment by segment",
    text: "The 214 drawn as its segments and loops, each difference marked where it sits.",
    action: "Jump to L11 VT",
    to: elementPath(revisions.left, revisions.right, added.field.id),
    shot: <Spine segments={revisionSegments} current={added.segment.id} onJump={ignore} {...pairs.revisions} />,
  },
  {
    id: "evidence",
    title: "Every value with its page",
    text: "Each rule keeps the page and the lines it was read from in the partner’s PDF.",
    action: "How pages are checked",
    to: "#evidence",
    shot: (
      <div className="inspector">
        <section className="block sources">
          <h3>In the guides</h3>
          <Sources side="left" guide={pairs.revisions.left} evidence={added.field.left} />
        </section>
      </div>
    ),
  },
  {
    id: "codes",
    title: "Code lists, split",
    text: "Which status codes only KBX accepts, which only Domtar accepts, and which both do.",
    action: "Open KBX and Domtar",
    to: elementPath(codes.left, codes.right, `${codes.finding.left_key} ${codes.finding.right_key}`),
    shot: (
      <div className="inspector">
        <FindingBlock finding={codes.finding} {...pairs.codes} />
      </div>
    ),
  },
  {
    id: "library",
    title: "One library for every partner",
    text: "Each guide and each revision is imported from its PDF once and kept with its SHA-256.",
    action: "Open the workspace",
    to: "/workspace",
    shot: (
      <div className="workspace">
        <Sidebar
          guides={guides}
          left={revisions.left}
          right={revisions.right}
          comparing
          theme="dark"
          onTheme={ignore}
          onOpen={ignore}
          onNavigate={ignore}
        />
      </div>
    ),
  },
  {
    id: "revisions",
    wide: true,
    title: "A partner’s revisions",
    text: "Two versions of one guide compared the same way: C.H. Robinson 2022 adds L11 with the qualifier VT.",
    action: "Open the two revisions",
    to: comparisonPath(revisions.left, revisions.right),
    shot: (
      <div className="view">
        <header className="topbar">
          <div className="crumbs">
            <PairCrumbs
              pair={pairs.revisions}
              labels={[versionLabel(guide(revisions.left)), versionLabel(guide(revisions.right))]}
              onSwap={ignore}
            />
          </div>
        </header>
        <div className="comparison">
          <Summary counts={countBy(fieldsOf(revisionSegments))} pair={pairs.revisions} byCategory={[]} />
          <Findings
            blocks={revisionModel.blocks.filter((block) => block.kind === "one-guide")}
            open={NONE}
            onToggle={ignore}
            selected={added.field.id}
            onSelect={ignore}
            {...pairs.revisions}
          />
        </div>
      </div>
    ),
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
        {FEATURES.map(({ id, wide, title, text, action, to, shot }) => (
          <article key={id} className="feature" data-wide={wide || undefined}>
            <Shot kind={id}>{shot}</Shot>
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
