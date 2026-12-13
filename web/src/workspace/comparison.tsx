import { ArrowLeftRight, Check, Download, Link2, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLoaderData, useNavigate, useSearchParams } from "react-router";
import type { LoaderFunctionArgs } from "react-router";
import { compareGuides, comparisonPath, exportURL } from "../api";
import type { Report } from "../api";
import { fieldsOf, isInOneGuide, segmentsOf } from "../fields";
import type { Field, Segment, Status } from "../fields";
import { findGuide, pairOf, versionLabel } from "../library";
import type { Pair } from "../library";
import { useHotkeys } from "../keys";
import { PartnerDot, StatusIcon } from "../ui/status";
import { count, countBy, headline } from "../wording";
import { segmentInfo } from "../x12";
import { Findings, fieldAnchor, segmentAnchor } from "./findings";
import { Inspector } from "./inspector";
import { listModel, locate } from "./list-model";
import type { Block } from "./list-model";
import { Spine } from "./spine";
import { TopBar, useWorkspace } from "./workspace";

export async function loadComparison({ request }: LoaderFunctionArgs) {
  const query = new URL(request.url).searchParams;
  return compareGuides(query.get("left") ?? "", query.get("right") ?? "");
}

const TALLY: { status: Status; label: (pair: Pair) => string }[] = [
  { status: "differ", label: () => "differ" },
  { status: "left", label: ({ left }) => `only ${left.name}` },
  { status: "right", label: ({ right }) => `only ${right.name}` },
  { status: "review", label: () => "to read" },
  { status: "agree", label: () => "same" },
];

const CATEGORIES: { category: Report["findings"][number]["category"]; label: string }[] = [
  { category: "usage", label: "Usage" },
  { category: "codes", label: "Codes" },
  { category: "repetition", label: "Repetition" },
  { category: "syntax", label: "Syntax rules" },
  { category: "condition", label: "Notes" },
];

export type CategoryCount = { label: string; count: number };

export function categoryCounts(report: Report): CategoryCount[] {
  const differing = report.findings.filter(({ verdict }) => verdict !== "same");
  return CATEGORIES.map(({ category, label }) => ({
    label,
    count: differing.filter((finding) => finding.category === category).length,
  })).filter(({ count }) => count > 0);
}

type SummaryProps = { counts: Record<Status, number>; pair: Pair; byCategory: CategoryCount[] };

export function Summary({ counts, pair, byCategory }: SummaryProps) {
  return (
    <header className="summary">
      <h1>{headline(counts, pair.left.name, pair.right.name)}</h1>
      <ul className="tally" aria-label="Elements by result">
        {TALLY.filter(({ status }) => counts[status] > 0).map(({ status, label }) => (
          <li key={status} data-status={status}>
            <StatusIcon status={status} />
            <strong>{counts[status]}</strong> {label(pair)}
          </li>
        ))}
      </ul>
      {byCategory.length > 0 && (
        <p className="by-category">
          {byCategory.map(({ label, count }) => (
            <span key={label}>
              {label} <strong>{count}</strong>
            </span>
          ))}
        </p>
      )}
    </header>
  );
}

type PairCrumbsProps = { pair: Pair; labels: [string, string]; onSwap: () => void };

export function PairCrumbs({ pair: { left, right }, labels, onSwap }: PairCrumbsProps) {
  return (
    <>
      <span className="crumb guide-chip" data-side="left">
        <PartnerDot side="left" />
        <strong>{left.name}</strong>
        <span className="crumb-detail">{labels[0]}</span>
      </span>
      <button type="button" className="icon-button swap" onClick={onSwap} aria-label="Swap sides" title="Swap sides">
        <ArrowLeftRight size={14} aria-hidden="true" />
      </button>
      <span className="crumb guide-chip" data-side="right">
        <PartnerDot side="right" />
        <strong>{right.name}</strong>
        <span className="crumb-detail">{labels[1]}</span>
      </span>
    </>
  );
}

function firstField(segment: Segment, block: Block | undefined): Field | undefined {
  if (isInOneGuide(segment)) return segment.field;
  if (block?.kind === "segment") return block.differing[0]?.field;
  return segment.field ?? segment.elements[0];
}

export function Comparison() {
  const report = useLoaderData<typeof loadComparison>();
  const { guides } = useWorkspace();
  const [left, right] = [findGuide(guides, report.left), findGuide(guides, report.right)];
  if (!left || !right) {
    return <ComparisonProblem reason="one of these guides is no longer in the library" />;
  }
  return (
    <ComparisonView report={report} pair={pairOf(left, right)} labels={[versionLabel(left), versionLabel(right)]} />
  );
}

type ViewProps = { report: Report; pair: Pair; labels: [string, string] };

function ComparisonView({ report, pair, labels }: ViewProps) {
  const { left, right } = pair;
  const { setCommands } = useWorkspace();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [copied, setCopied] = useState<boolean>();
  const search = useRef<HTMLInputElement>(null);

  const segments = useMemo(() => segmentsOf(report), [report]);
  const counts = useMemo(() => countBy(fieldsOf(segments)), [segments]);
  const byCategory = useMemo(() => categoryCounts(report), [report]);
  const query = params.get("q") ?? "";
  const model = useMemo(() => listModel(segments, query, open), [segments, query, open]);
  const selected = locate(segments, params.get("el") ?? undefined);

  const update = useCallback(
    (change: (params: URLSearchParams) => void) =>
      setParams(
        (current) => {
          change(current);
          return current;
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  );

  const select = useCallback(
    (field: Field, reveal = false) => {
      update((current) => current.set("el", field.id));
      if (reveal) setTimeout(() => document.getElementById(fieldAnchor(field))?.scrollIntoView?.({ block: "nearest" }));
    },
    [update],
  );

  const close = useCallback(() => update((current) => current.delete("el")), [update]);

  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const jump = useCallback(
    (segment: Segment) => {
      const block = model.blocks.find(
        (candidate) => candidate.kind === "segment" && candidate.segment.id === segment.id,
      );
      if (!block && !isInOneGuide(segment)) setOpen((current) => new Set(current).add("same"));
      const first = firstField(segment, block);
      if (first) update((current) => current.set("el", first.id));
      setTimeout(() => {
        const target = document.getElementById(
          isInOneGuide(segment) && first ? fieldAnchor(first) : segmentAnchor(segment),
        );
        target?.scrollIntoView?.({ block: "start", behavior: "smooth" });
      });
    },
    [model, update],
  );

  const step = (offset: number) => {
    const { order } = model;
    if (order.length === 0) return;
    const index = order.findIndex((field) => field.id === selected?.field.id);
    const next = index < 0 ? (offset > 0 ? 0 : order.length - 1) : (index + offset + order.length) % order.length;
    select(order[next]!, true);
  };

  const swap = useCallback(() => navigate(comparisonPath(right.id, left.id)), [navigate, left, right]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
    setTimeout(() => setCopied(undefined), 1600);
  }, []);

  useHotkeys({
    j: () => step(1),
    k: () => step(-1),
    arrowdown: () => step(1),
    arrowup: () => step(-1),
    "/": () => search.current?.focus(),
    escape: () => (selected ? close() : query && update((current) => current.delete("q"))),
  });

  useEffect(() => {
    const segmentCommands = segments.map((segment) => ({
      id: `segment-${segment.id}`,
      group: "Jump to",
      label: [segment.key.segment, ...segment.key.qualifiers].join(" "),
      detail: segmentInfo(segment.key.segment).name,
      keywords: `position ${segment.key.position} loop ${segment.key.loops.join(" ")}`,
      run: () => jump(segment),
    }));
    setCommands([
      {
        id: "export",
        group: "This comparison",
        label: "Export to CSV",
        keywords: "download spreadsheet table",
        icon: Download,
        run: () => window.location.assign(exportURL(left.id, right.id)),
      },
      {
        id: "copy",
        group: "This comparison",
        label: "Copy link to this view",
        keywords: "share url",
        icon: Link2,
        run: copy,
      },
      {
        id: "swap",
        group: "This comparison",
        label: "Swap sides",
        keywords: "reverse left right",
        icon: ArrowLeftRight,
        run: swap,
      },
      ...segmentCommands,
    ]);
    return () => setCommands([]);
  }, [segments, jump, setCommands, left.id, right.id, copy, swap]);

  return (
    <div className="view">
      <TopBar
        actions={
          <>
            <button type="button" className="button ghost" onClick={copy} aria-live="polite">
              {copied ? <Check size={15} aria-hidden="true" /> : <Link2 size={15} aria-hidden="true" />}
              {copied === undefined ? "Copy link" : copied ? "Copied" : "Copy failed"}
            </button>
            <a className="button" href={exportURL(left.id, right.id)} download>
              <Download size={15} aria-hidden="true" />
              <span className="button-label">Export CSV</span>
            </a>
          </>
        }
      >
        <Link to="/workspace" className="crumb">
          Compare
        </Link>
        <span className="crumb-sep" aria-hidden="true">
          /
        </span>
        <PairCrumbs pair={pair} labels={labels} onSwap={swap} />
      </TopBar>
      <div className="split" data-inspector={selected ? "open" : undefined}>
        <div className="scroller">
          <div className="comparison">
            <Summary counts={counts} pair={pair} byCategory={byCategory} />
            <Spine segments={segments} current={selected?.segment.id} onJump={jump} {...pair} />
            <div className="toolbar" role="search">
              <label className="search">
                <Search size={14} aria-hidden="true" />
                <input
                  ref={search}
                  type="search"
                  placeholder="Search elements, e.g. AT701 or status code"
                  aria-label="Search elements"
                  value={query}
                  onChange={(event) =>
                    update((current) =>
                      event.target.value ? current.set("q", event.target.value) : current.delete("q"),
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      update((current) => current.delete("q"));
                      event.currentTarget.blur();
                    }
                  }}
                />
                {!query && <kbd aria-hidden="true">/</kbd>}
              </label>
              <span className="toolbar-count" aria-live="polite">
                {query ? `${model.shown} of ${count(model.total, "element")}` : count(model.total, "element")}
              </span>
            </div>
            {model.blocks.length > 0 ? (
              <Findings
                blocks={model.blocks}
                open={open}
                onToggle={toggle}
                left={left}
                right={right}
                selected={selected?.field.id}
                onSelect={(field) => select(field)}
              />
            ) : (
              <div className="no-match">
                <p className="no-match-title">No element matches “{query}”</p>
                <p>Search by element ID such as AT701, by segment such as N1, or by name.</p>
                <button type="button" className="button" onClick={() => update((current) => current.delete("q"))}>
                  <X size={14} aria-hidden="true" />
                  Clear the search
                </button>
              </div>
            )}
          </div>
        </div>
        {selected && (
          <Inspector field={selected.field} segment={selected.segment} name={selected.name} onClose={close} {...pair} />
        )}
      </div>
    </div>
  );
}

export function ComparisonProblem({ reason }: { reason: string }) {
  return (
    <div className="view">
      <TopBar>
        <Link to="/workspace" className="crumb">
          Compare
        </Link>
      </TopBar>
      <div className="scroller">
        <div className="empty">
          <h1>This comparison could not be opened</h1>
          <p>Reason: {reason}.</p>
          <Link to="/workspace" className="button primary large">
            Choose two guides
          </Link>
        </div>
      </div>
    </div>
  );
}
