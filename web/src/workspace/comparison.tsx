import { ArrowLeftRight, Check, Download, Link2, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLoaderData, useNavigate, useSearchParams } from "react-router";
import type { LoaderFunctionArgs } from "react-router";
import { compareGuides, comparisonPath, exportURL } from "../api";
import type { Report, Side } from "../api";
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
import { isFiltered, listModel, locate, PROPERTIES, propertyCounts, RESULTS } from "./list-model";
import type { Block, Filter, Property, Result } from "./list-model";
import { citedPages, SourcePanel } from "./source-panel";
import type { Pages } from "./source-panel";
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

const isResult = (status: Status): status is Result => (RESULTS as readonly Status[]).includes(status);

const slug = (property: Property) => property.toLowerCase().replaceAll(" ", "-");

function filterOf(results: string[], properties: string[]): Filter {
  return {
    results: new Set(RESULTS.filter((result) => results.includes(result))),
    properties: new Set(PROPERTIES.filter((property) => properties.includes(slug(property)))),
  };
}

type SummaryProps = {
  counts: Record<Status, number>;
  pair: Pair;
  properties: { property: Property; count: number }[];
  filter: Filter;
  onResult: (result: Result) => void;
  onProperty: (property: Property) => void;
};

export function Summary({ counts, pair, properties, filter, onResult, onProperty }: SummaryProps) {
  return (
    <header className="summary">
      <h1>{headline(counts, pair.left.name, pair.right.name)}</h1>
      <ul className="tally" aria-label="Show elements by result">
        {TALLY.filter(({ status }) => counts[status] > 0).map(({ status, label }) => {
          const content = (
            <>
              <StatusIcon status={status} />
              <strong>{counts[status]}</strong> {label(pair)}
            </>
          );
          return (
            <li key={status} data-status={status}>
              {isResult(status) ? (
                <button
                  type="button"
                  className="toggle"
                  aria-pressed={filter.results.has(status)}
                  onClick={() => onResult(status)}
                >
                  {content}
                </button>
              ) : (
                <span className="toggle-text">{content}</span>
              )}
            </li>
          );
        })}
      </ul>
      {properties.length > 0 && (
        <ul className="by-property" aria-label="Show elements by property">
          {properties.map(({ property, count }) => (
            <li key={property}>
              <button
                type="button"
                className="toggle"
                aria-pressed={filter.properties.has(property)}
                onClick={() => onProperty(property)}
              >
                {property} <strong>{count}</strong>
              </button>
            </li>
          ))}
        </ul>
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
  const [panel, setPanel] = useState<{ field: string; pages: Pages }>();
  const search = useRef<HTMLInputElement>(null);

  const segments = useMemo(() => segmentsOf(report), [report]);
  const fields = useMemo(() => fieldsOf(segments), [segments]);
  const counts = useMemo(() => countBy(fields), [fields]);
  const properties = useMemo(() => propertyCounts(fields), [fields]);
  const query = params.get("q") ?? "";
  const [results, chosen] = [params.getAll("result").join(), params.getAll("property").join()];
  const filter = useMemo(() => filterOf(results.split(","), chosen.split(",")), [results, chosen]);
  const filtered = isFiltered(filter);
  const model = useMemo(() => listModel(segments, query, open, filter), [segments, query, open, filter]);
  const selected = locate(segments, params.get("el") ?? undefined);
  const pages = selected && panel && (panel.field === selected.field.id ? panel.pages : citedPages(selected.field));
  const showing = pages !== undefined;
  const anchor = selected && fieldAnchor(selected.field);

  useEffect(() => {
    if (showing && anchor) document.getElementById(anchor)?.scrollIntoView?.({ block: "nearest" });
  }, [showing, anchor]);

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

  const close = useCallback(() => {
    setPanel(undefined);
    update((current) => current.delete("el"));
  }, [update]);

  const showPages = useCallback((field: Field, side?: Side, page?: number) => {
    const cited = citedPages(field);
    if (side && page) cited[side] = page;
    setPanel({ field: field.id, pages: cited });
  }, []);

  const openRow = (field: Field, side?: Side, page?: number) => {
    select(field, true);
    showPages(field, side, page);
  };

  const flip = (name: string, value: string) =>
    update((current) => {
      const values = current.getAll(name);
      current.delete(name);
      const next = values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
      for (const item of next) current.append(name, item);
    });

  const clear = (...names: string[]) =>
    update((current) => {
      for (const name of names) current.delete(name);
    });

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
    p: () => selected && (pages ? setPanel(undefined) : showPages(selected.field)),
    escape: () => (pages ? setPanel(undefined) : selected ? close() : query && update((current) => current.delete("q"))),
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
            <Summary
              counts={counts}
              pair={pair}
              properties={properties}
              filter={filter}
              onResult={(result) => flip("result", result)}
              onProperty={(property) => flip("property", slug(property))}
            />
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
                {query || filtered
                  ? `${model.shown} of ${count(model.total, "element")}`
                  : count(model.total, "element")}
              </span>
              {filtered && (
                <button type="button" className="text-button" onClick={() => clear("result", "property")}>
                  Clear filters
                </button>
              )}
            </div>
            {model.blocks.length > 0 ? (
              <Findings
                blocks={model.blocks}
                open={open}
                onToggle={toggle}
                left={left}
                right={right}
                selected={selected?.field.id}
                onSelect={(field) => openRow(field)}
                onPage={openRow}
              />
            ) : (
              <div className="no-match">
                <p className="no-match-title">
                  {query ? `No element matches “${query}”` : "No element matches"}
                  {filtered && (query ? " with these filters" : " these filters")}
                </p>
                <p>
                  {filtered
                    ? "Turn a filter off above, or clear them all."
                    : "Search by element ID such as AT701, by segment such as N1, or by name."}
                </p>
                <button type="button" className="button" onClick={() => clear("q", "result", "property")}>
                  <X size={14} aria-hidden="true" />
                  {filtered ? (query ? "Clear the search and filters" : "Clear the filters") : "Clear the search"}
                </button>
              </div>
            )}
          </div>
        </div>
        {selected && (
          <Inspector
            field={selected.field}
            segment={selected.segment}
            name={selected.name}
            onClose={close}
            onPage={(side, page) => showPages(selected.field, side, page)}
            {...pair}
          />
        )}
      </div>
      {selected && pages && (
        <SourcePanel
          field={selected.field}
          name={selected.name}
          pages={pages}
          onPage={(side, page) => setPanel({ field: selected.field.id, pages: { ...pages, [side]: page } })}
          onClose={() => setPanel(undefined)}
          {...pair}
        />
      )}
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
