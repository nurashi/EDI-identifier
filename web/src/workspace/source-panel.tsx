import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { pageURL } from "../api";
import type { Evidence, Side } from "../api";
import type { Field } from "../fields";
import type { Guide, Pair } from "../library";
import { PartnerDot } from "../ui/status";
import { fragmentsOf } from "./page-text";
import type { Box } from "./page-text";
import { renderPage } from "./pdf";

export type Pages = Partial<Record<Side, number>>;

export const citedPages = (field: Field): Pages => ({ left: field.left[0]?.page, right: field.right[0]?.page });

type Props = Pair & {
  field: Field;
  name: string;
  pages: Pages;
  onPage: (side: Side, page: number) => void;
  onClose: () => void;
};

export function SourcePanel({ field, name, pages, onPage, onClose, left, right }: Props) {
  const what = field.key.element ? "element" : "segment";
  return (
    <section className="source-panel" aria-label="Source pages">
      <header className="source-panel-head">
        <h2 className="source-panel-title">
          <span>Source pages</span>
          <code>{field.key.name}</code>
          <span className="source-panel-name">{name}</span>
        </h2>
        <span className="source-panel-hint" aria-hidden="true">
          <kbd>Esc</kbd> to close
        </span>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close the source pages"
          title="Close the source pages"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="source-pages">
        {(["left", "right"] as const).map((side) => (
          <SourcePage
            key={side}
            side={side}
            guide={side === "left" ? left : right}
            evidence={field[side]}
            page={pages[side]}
            what={what}
            onPage={(page) => onPage(side, page)}
          />
        ))}
      </div>
    </section>
  );
}

function useWidth(element: RefObject<HTMLElement | null>, active: boolean): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const target = element.current;
    if (!target || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry?.contentRect.width ?? 0)));
    observer.observe(target);
    return () => observer.disconnect();
  }, [element, active]);
  return width;
}

type Shown = { key: string; total: number; marks: Box[]; missing: number } | { key: string; failed: true };

type PageProps = {
  side: Side;
  guide: Guide;
  evidence: Evidence[];
  page?: number;
  what: string;
  onPage: (page: number) => void;
};

function SourcePage({ side, guide, evidence, page, what, onPage }: PageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const width = useWidth(frame, page !== undefined);
  const [shown, setShown] = useState<Shown>();
  const fragments = useMemo(
    () => fragmentsOf(evidence.filter((item) => item.page === page).map(({ excerpt }) => excerpt)),
    [evidence, page],
  );
  const key = `${guide.id} ${page} ${fragments.join(" / ")}`;

  useEffect(() => {
    if (page === undefined || width === 0) return;
    const controller = new AbortController();
    const current = `${guide.id} ${page} ${fragments.join(" / ")}`;
    renderPage(guide.id, page, width, fragments, controller.signal)
      .then(({ canvas, total, marks, missing }) => {
        if (controller.signal.aborted) return;
        holder.current?.replaceChildren(canvas);
        setShown({ key: current, total, marks, missing: missing.length });
        const view = frame.current;
        const top = Math.min(...marks.map(({ y }) => y));
        if (view) view.scrollTop = marks.length > 0 ? Math.max(0, top - view.clientHeight / 3) : 0;
      })
      .catch(() => {
        if (!controller.signal.aborted) setShown({ key: current, failed: true });
      });
    return () => controller.abort();
  }, [guide.id, page, width, fragments]);

  if (page === undefined) {
    return (
      <div className="source-page" data-side={side} role="group" aria-label={`${guide.name}, not in this guide`}>
        <div className="source-page-head">
          <span className="source-page-name">
            <PartnerDot side={side} /> {guide.name}
          </span>
        </div>
        <p className="source-page-empty">
          {guide.name} does not define this {what}.
        </p>
      </div>
    );
  }

  const ready = shown?.key === key ? shown : undefined;
  const total = ready && "total" in ready ? ready.total : undefined;
  const marks = ready && "marks" in ready ? ready.marks : [];

  return (
    <div className="source-page" data-side={side} role="group" aria-label={`${guide.name}, page ${page}`}>
      <div className="source-page-head">
        <span className="source-page-name">
          <PartnerDot side={side} /> {guide.name}
        </span>
        <span className="source-page-note">{noteOf(ready, fragments.length)}</span>
        <span className="source-page-number">
          Page {page}
          {total !== undefined && <span className="count"> of {total}</span>}
        </span>
        <button
          type="button"
          className="icon-button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label={`${guide.name}, previous page`}
          title="Previous page"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          disabled={total !== undefined && page >= total}
          onClick={() => onPage(page + 1)}
          aria-label={`${guide.name}, next page`}
          title="Next page"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <a
          className="icon-button"
          href={pageURL(guide.id, page)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open page ${page} of ${guide.name} in a new tab`}
          title="Open the PDF in a new tab"
        >
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
      <div ref={frame} className="source-page-frame" data-loading={ready ? undefined : true}>
        <div className="pdf-page">
          <div ref={holder} className="pdf-canvas" role="img" aria-label={`Page ${page} of ${guide.name}`} />
          {marks.map(({ x, y, width: wide, height }) => (
            <span
              key={`${x} ${y}`}
              className="pdf-mark"
              style={{ left: x - 2, top: y - 1, width: wide + 4, height: height + 2 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function noteOf(shown: Shown | undefined, fragments: number): string {
  if (!shown) return "Loading the page…";
  if (!("marks" in shown)) return "The page could not be shown";
  if (fragments === 0) return "Nothing is cited on this page";
  if (shown.marks.length === 0) return "The cited text was not found on this page";
  if (shown.missing > 0) return "Part of the cited text is marked";
  return "The cited text is marked";
}
