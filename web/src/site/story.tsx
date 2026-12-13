import { RotateCcw } from "lucide-react";
import { useRef } from "react";
import type { CSSProperties } from "react";
import { DIFFERING, ELEMENTS, FAILING, LOOPS, MESSAGE, SHEETS, SPINE, STORY, TOKENS } from "./story-data";
import type { Element, Side } from "./story-data";
import "./story.css";

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };

type Layout = {
  name: "wide" | "tall";
  width: number;
  height: number;
  message: Point & { size: number };
  note: Point & { size: number };
  verdict: Record<Side, Point>;
  why: Point;
  label: number;
  sheets: Record<Side, Box>;
  rowStart: number;
  rowStep: number;
  rowFont: number;
  spineX: number;
  rows: number[];
  elements: number[];
  chipFont: number;
  tokenFont: number;
  brackets: Record<string, number>;
  finding: Point & { w: number };
};

const WIDE: Layout = {
  name: "wide",
  width: 1200,
  height: 600,
  message: { x: 600, y: 42, size: 24 },
  note: { x: 600, y: 68, size: 11 },
  verdict: { left: { x: 185, y: 106 }, right: { x: 1015, y: 106 } },
  why: { x: 600, y: 106 },
  label: 13,
  sheets: { left: { x: 16, y: 130, w: 344, h: 412 }, right: { x: 840, y: 130, w: 344, h: 412 } },
  rowStart: 50,
  rowStep: 21,
  rowFont: 9.5,
  spineX: 600,
  rows: [150, 176, 202, 228, 254, 386, 412, 438, 464],
  elements: [288, 320, 352],
  chipFont: 10,
  tokenFont: 11,
  brackets: { "0100": 380, "0200": 370, "0205": 380 },
  finding: { x: 362, y: 490, w: 476 },
};

const TALL: Layout = {
  name: "tall",
  width: 390,
  height: 1200,
  message: { x: 195, y: 30, size: 14 },
  note: { x: 195, y: 50, size: 9 },
  verdict: { left: { x: 100, y: 82 }, right: { x: 290, y: 82 } },
  why: { x: 195, y: 108 },
  label: 11,
  sheets: { left: { x: 12, y: 124, w: 366, h: 278 }, right: { x: 12, y: 738, w: 366, h: 352 } },
  rowStart: 44,
  rowStep: 19,
  rowFont: 10,
  spineX: 195,
  rows: [428, 452, 476, 500, 524, 638, 662, 686, 710],
  elements: [552, 580, 608],
  chipFont: 9.5,
  tokenFont: 9.5,
  brackets: { "0100": 22, "0200": 12, "0205": 22 },
  finding: { x: 12, y: 1106, w: 366 },
};

const T = {
  note: 250,
  travel: 350,
  verdict: { left: 1100, right: 1250 },
  why: 1500,
  travelOut: 1900,
  whyOut: 2250,
  sheet: { left: 2100, right: 2250 },
  rows: 2350,
  read: 3500,
  scan: 3500,
  token: 4400,
  liftThread: 4900,
  liftThreadOut: 5800,
  align: 5500,
  spine: 5500,
  brackets: 5900,
  chips: 5950,
  threads: 6850,
  pairs: 7100,
  compare: 7500,
  fail: 7650,
  finding: 8200,
};

const at = (ms: number, extra?: Record<string, string | number>) => ({ "--at": `${ms}ms`, ...extra }) as CSSProperties;

const mono = 0.62;
const textWidth = (text: string, size: number) => text.length * size * mono;
const pill = (text: string, size: number) => ({ w: textWidth(text, size) + size * 1.6, h: size * 2.1 });

type Placed = { element: Element; side: Side; box: Box; start: Point; lift: Point; anchor: Point; rows: number[] };

type Line = { y: number; page?: number; text?: string; element?: Element; indent?: boolean };

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const cut = rest.lastIndexOf(" ", max);
    const at = cut > max / 2 ? cut : max;
    lines.push(rest.slice(0, at));
    rest = rest.slice(at).trimStart();
  }
  return [...lines, rest];
}

function sheetLines(layout: Layout, side: Side): Line[] {
  const sheet = layout.sheets[side];
  const max = Math.floor((sheet.w - 30) / (layout.rowFont * mono));
  const y = (i: number) => sheet.y + layout.rowStart + i * layout.rowStep;
  const lines: Line[] = [];
  for (const row of SHEETS[side].rows) {
    if ("page" in row) {
      lines.push({ y: y(lines.length), page: row.page });
      continue;
    }
    wrap(row.text, max).forEach((text, k) =>
      lines.push({ y: y(lines.length), text, element: row.element, indent: k > 0 }),
    );
  }
  return lines;
}

function tokens(layout: Layout): Placed[] {
  return ELEMENTS.flatMap((element, i) =>
    (["left", "right"] as const).map((side) => {
      const sheet = layout.sheets[side];
      const rows = sheetLines(layout, side).filter((line) => line.element === element);
      const anchorY = rows[0]!.y;
      const size = pill(TOKENS[side][element], layout.tokenFont);
      const rowY = layout.elements[i]!;
      const chip = pill("AT701", layout.chipFont).w / 2 + layout.tokenFont;
      const x = side === "left" ? layout.spineX - chip - size.w : layout.spineX + chip;
      const box = { x, y: rowY - size.h / 2, w: size.w, h: size.h };
      const start = { x: sheet.x + 10, y: anchorY - size.h / 2 };
      const lift =
        layout.name === "wide"
          ? { x: side === "left" ? sheet.x + sheet.w + 14 : sheet.x - 14 - size.w, y: anchorY - size.h / 2 }
          : { x: sheet.x + sheet.w - size.w - 10, y: anchorY - size.h / 2 - 4 };
      const edge = side === "left" ? sheet.x + sheet.w : sheet.x;
      return {
        element,
        side,
        box,
        start,
        lift,
        anchor: { x: layout.name === "wide" ? edge : side === "left" ? sheet.x : sheet.x + sheet.w, y: anchorY },
        rows: rows.map(({ y }) => y),
      };
    }),
  );
}

function threadPath(layout: Layout, token: Placed, target: Box): string {
  const { anchor, side } = token;
  const ty = target.y + target.h / 2;
  if (layout.name === "wide") {
    const tx = side === "left" ? target.x : target.x + target.w;
    const bend = Math.max(24, Math.abs(tx - anchor.x) / 2);
    const out = side === "left" ? 1 : -1;
    return `M ${anchor.x} ${anchor.y} C ${anchor.x + out * bend} ${anchor.y}, ${tx - out * bend} ${ty}, ${tx} ${ty}`;
  }
  if (side === "left") {
    const tx = target.x;
    return `M ${anchor.x} ${anchor.y} C ${anchor.x - 8} ${anchor.y + 60}, ${tx - 30} ${ty}, ${tx} ${ty}`;
  }
  const tx = target.x + target.w;
  return `M ${tx} ${ty} C ${tx + 30} ${ty}, ${anchor.x + 8} ${anchor.y - 60}, ${anchor.x} ${anchor.y}`;
}

function chipRow(items: string[], size: number, center: number) {
  const gap = size * 0.6;
  const widths = items.map((item) => pill(item, size).w);
  let x = center - (widths.reduce((sum, w) => sum + w, 0) + gap * (items.length - 1)) / 2;
  return items.map((item, i) => {
    const box = { x, w: widths[i]! };
    x += widths[i]! + gap;
    return { item, ...box };
  });
}

function Message({ layout }: { layout: Layout }) {
  const { x, y, size } = layout.message;
  const parts = MESSAGE.flatMap((part, i) => (i === 0 ? [part] : ["*", part])).concat("~");
  const total = parts.join("").length;
  let cursor = x - (total * size * mono) / 2;
  const placed = parts.map((part) => {
    const at = cursor;
    cursor += part.length * size * mono;
    return { part, x: at };
  });
  return (
    <g className="story-message">
      <g className="s-in" style={at(0)}>
        {placed.map(({ part, x: px }, i) => (
          <text key={i} x={px} y={y} className={part === "*" || part === "~" ? "s-sep" : "s-code"} fontSize={size}>
            {part}
          </text>
        ))}
      </g>
      <g className="s-in" style={at(T.fail)}>
        {placed
          .filter(({ part }) => FAILING.has(part))
          .map(({ part, x: px }) => (
            <g key={part}>
              <text x={px} y={y} className="s-fail" fontSize={size}>
                {part}
              </text>
              <rect
                x={px}
                y={y + size * 0.28}
                width={part.length * size * mono}
                height={Math.max(1.5, size * 0.07)}
                className="s-fail-line"
              />
            </g>
          ))}
      </g>
      <text
        x={layout.note.x}
        y={layout.note.y}
        className="s-in s-note"
        fontSize={layout.note.size}
        textAnchor="middle"
        style={at(T.note)}
      >
        A status update, the example on page 26 of the C.H. Robinson guide
      </text>
    </g>
  );
}

const VERDICT: Record<Side, { text: string; pass: boolean }> = {
  left: { text: "fits C.H. Robinson’s guide", pass: true },
  right: { text: "breaks Domtar’s guide", pass: false },
};

function Verdicts({ layout }: { layout: Layout }) {
  const size = layout.label;
  const copy = `${MESSAGE.slice(0, 3).join("*")}*…`;
  return (
    <g>
      {(["left", "right"] as const).map((side) => {
        const { x, y } = layout.verdict[side];
        const { text, pass } = VERDICT[side];
        const r = size * 0.6;
        const total = r * 2 + size * 0.5 + text.length * size * 0.52;
        const left = x - total / 2;
        const cx = left + r;
        const cy = y - size * 0.34;
        const k = size * 0.24;
        return (
          <g key={side}>
            <text
              x={x}
              y={y - size * 1.6}
              className="s-travel"
              fontSize={size * 0.95}
              textAnchor="middle"
              style={at(T.travel, {
                "--dx": `${layout.message.x - x}px`,
                "--dy": `${layout.message.y - (y - size * 1.6)}px`,
                "--out": `${T.travelOut}ms`,
              })}
            >
              {copy}
            </text>
            <g className="s-in" style={at(T.verdict[side])}>
              <circle cx={cx} cy={cy} r={r} className={pass ? "s-pass-dot" : "s-fail-dot"} />
              <path
                d={
                  pass
                    ? `M ${cx - k * 1.2} ${cy} l ${k} ${k} l ${k * 1.8} ${-k * 1.8}`
                    : `M ${cx - k} ${cy - k} l ${k * 2} ${k * 2} M ${cx + k} ${cy - k} l ${-k * 2} ${k * 2}`
                }
                className={pass ? "s-mark" : "s-mark s-mark-fail"}
              />
              <text
                x={left + r * 2 + size * 0.5}
                y={y}
                className={pass ? "s-verdict" : "s-verdict s-verdict-fail"}
                fontSize={size}
              >
                {text}
              </text>
            </g>
          </g>
        );
      })}
      <text
        x={layout.why.x}
        y={layout.why.y}
        className="s-in s-out s-why"
        fontSize={layout.label * 1.15}
        textAnchor="middle"
        style={at(T.why, { "--out": `${T.whyOut}ms` })}
      >
        Why?
      </text>
    </g>
  );
}

function SheetView({ layout, side, placed }: { layout: Layout; side: Side; placed: Placed[] }) {
  const sheet = layout.sheets[side];
  const { partner, pages } = SHEETS[side];
  const clip = `story-${layout.name}-${side}`;
  const lines = sheetLines(layout, side);
  return (
    <g className="s-sheet" data-side={side} style={at(T.sheet[side], { "--from": side === "left" ? "-32px" : "32px" })}>
      <clipPath id={clip}>
        <rect x={sheet.x} y={sheet.y} width={sheet.w} height={sheet.h} rx={10} />
      </clipPath>
      <rect x={sheet.x} y={sheet.y} width={sheet.w} height={sheet.h} rx={10} className="s-paper" />
      <linearGradient id={`${clip}-scan`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={side === "left" ? "#5b97ff" : "#ff8b3d"} stopOpacity="0" />
        <stop offset="1" stopColor={side === "left" ? "#5b97ff" : "#ff8b3d"} stopOpacity="0.28" />
      </linearGradient>
      <g clipPath={`url(#${clip})`}>
        <rect
          x={sheet.x}
          y={sheet.y}
          width={sheet.w}
          height={layout.rowStart - layout.rowStep}
          className="s-paper-head"
        />
        <text
          x={sheet.x + 14}
          y={sheet.y + (layout.rowStart - layout.rowStep) / 2 + layout.rowFont * 0.4}
          className="s-partner"
          fontSize={layout.rowFont * 1.2}
        >
          {partner}
        </text>
        <text
          x={sheet.x + sheet.w - 14}
          y={sheet.y + (layout.rowStart - layout.rowStep) / 2 + layout.rowFont * 0.4}
          className="s-pages"
          fontSize={layout.rowFont * 1.05}
          textAnchor="end"
        >
          {pages}
        </text>
        {lines.map(({ y, page, text, element, indent }, i) =>
          page !== undefined ? (
            <g key={i} className="s-in" style={at(T.rows + i * 30)}>
              <text x={sheet.x + 14} y={y + layout.rowFont * 0.35} className="s-page" fontSize={layout.rowFont * 0.95}>
                p. {page}
              </text>
              <line
                x1={sheet.x + 14 + layout.rowFont * 3.2}
                x2={sheet.x + sheet.w - 14}
                y1={y}
                y2={y}
                className="s-rule"
              />
            </g>
          ) : (
            <g key={i} className="s-row" data-element={element}>
              <rect
                x={sheet.x + 8}
                y={y - layout.rowStep / 2 + 1.5}
                width={sheet.w - 16}
                height={layout.rowStep - 3}
                rx={3}
                className="s-band"
                style={at(T.scan + ((y - sheet.y) / sheet.h) * 1100)}
              />
              <text
                x={sheet.x + 14 + (indent ? layout.rowFont * mono * 2 : 0)}
                y={y + layout.rowFont * 0.36}
                className="s-in s-line"
                fontSize={layout.rowFont}
                style={at(T.rows + i * 30)}
              >
                {text}
              </text>
            </g>
          ),
        )}
        <g className="s-scan" style={at(T.scan, { "--travel": `${sheet.h}px` })}>
          <rect x={sheet.x} y={sheet.y - 26} width={sheet.w} height={26} fill={`url(#${clip}-scan)`} />
          <rect x={sheet.x} y={sheet.y - 1.5} width={sheet.w} height={1.5} className="s-scan-line" />
        </g>
      </g>
      {layout.name === "wide" &&
        placed
          .filter((token) => token.side === side)
          .map((token) => (
            <path
              key={token.element}
              d={`M ${token.anchor.x} ${token.anchor.y} L ${side === "left" ? token.lift.x : token.lift.x + token.box.w} ${token.anchor.y}`}
              pathLength={1}
              className="s-draw s-out s-thread"
              data-side={side}
              style={at(T.liftThread, { "--out": `${T.liftThreadOut}ms` })}
            />
          ))}
    </g>
  );
}

function SpineView({ layout }: { layout: Layout }) {
  const at7Row = SPINE.findIndex((row) => row.at7);
  return (
    <g className="story-spine">
      <line
        x1={layout.spineX}
        x2={layout.spineX}
        y1={layout.rows[0]! - 14}
        y2={layout.rows.at(-1)! + 14}
        className="s-draw s-spine-line"
        pathLength={1}
        style={at(T.spine)}
      />
      {SPINE.map((row, r) =>
        chipRow(row.items, layout.chipFont, layout.spineX).map(({ item, x, w }) => (
          <g key={`${r}-${item}-${x}`} className="s-in" style={at(T.spine + r * 55)}>
            <rect
              x={x}
              y={layout.rows[r]! - layout.chipFont * 1.05}
              width={w}
              height={layout.chipFont * 2.1}
              rx={layout.chipFont * 0.5}
              className={row.at7 ? "s-chip s-chip-focus" : "s-chip"}
            />
            <text
              x={x + w / 2}
              y={layout.rows[r]! + layout.chipFont * 0.36}
              className="s-chip-text"
              fontSize={layout.chipFont}
              textAnchor="middle"
            >
              {item}
            </text>
          </g>
        )),
      )}
      {LOOPS.map(({ id, from, to }) => {
        const x = layout.brackets[id]!;
        const top = layout.rows[from]! - layout.chipFont * 1.3;
        const bottom = layout.rows[to]! + layout.chipFont * 1.3;
        return (
          <g key={id} className="s-in" style={at(T.brackets)}>
            <path d={`M ${x + 6} ${top} H ${x} V ${bottom} H ${x + 6}`} className="s-bracket" />
            <text x={x + 9} y={top + 2} className="s-loop" fontSize={layout.chipFont * 0.85}>
              {id}
            </text>
          </g>
        );
      })}
      {ELEMENTS.map((element, i) => {
        const chip = pill(element, layout.chipFont);
        const y = layout.elements[i]!;
        return (
          <g key={element} className="s-in" style={at(T.chips + i * 80)} data-element={element}>
            <line x1={layout.spineX} x2={layout.spineX} y1={layout.rows[at7Row]!} y2={y} className="s-branch" />
            <rect
              x={layout.spineX - chip.w / 2}
              y={y - chip.h / 2}
              width={chip.w}
              height={chip.h}
              rx={layout.chipFont * 0.5}
              className="s-chip s-element"
            />
            <text
              x={layout.spineX}
              y={y + layout.chipFont * 0.36}
              className="s-chip-text"
              fontSize={layout.chipFont}
              textAnchor="middle"
            >
              {element}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function TokenView({ layout, token }: { layout: Layout; token: Placed }) {
  const { box, start, lift, side, element } = token;
  const text = TOKENS[side][element];
  const size = layout.tokenFont;
  const differ = DIFFERING.has(element) && side === "right";
  return (
    <g
      className="s-token"
      data-side={side}
      data-element={element}
      style={at(T.token, {
        "--sx": `${start.x - box.x}px`,
        "--sy": `${start.y - box.y}px`,
        "--lx": `${lift.x - box.x}px`,
        "--ly": `${lift.y - box.y}px`,
      })}
    >
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={box.h / 2} className="s-token-pill" />
      <circle cx={box.x + size * 0.85} cy={box.y + box.h / 2} r={size * 0.26} className="s-token-dot" />
      <text x={box.x + size * 1.35} y={box.y + box.h / 2 + size * 0.36} className="s-token-text" fontSize={size}>
        {text}
      </text>
      {differ && (
        <rect
          x={box.x}
          y={box.y}
          width={box.w}
          height={box.h}
          rx={box.h / 2}
          className="s-in s-token-fail"
          style={at(T.fail)}
        />
      )}
    </g>
  );
}

function Pairs({ layout, placed }: { layout: Layout; placed: Placed[] }) {
  return ELEMENTS.map((element, i) => {
    const left = placed.find((token) => token.element === element && token.side === "left")!.box;
    const right = placed.find((token) => token.element === element && token.side === "right")!.box;
    const y = layout.elements[i]!;
    const chip = pill(element, layout.chipFont).w / 2;
    const segments = [
      [left.x + left.w, layout.spineX - chip],
      [layout.spineX + chip, right.x],
    ];
    return (
      <g key={element} data-element={element}>
        {segments.map(([x1, x2], k) => (
          <line
            key={k}
            x1={x1}
            x2={x2}
            y1={y}
            y2={y}
            pathLength={1}
            className="s-draw s-pair"
            style={at(T.pairs + i * 60)}
          />
        ))}
        {DIFFERING.has(element) &&
          segments.map(([x1, x2], k) => (
            <line
              key={`f${k}`}
              x1={x1}
              x2={x2}
              y1={y}
              y2={y}
              pathLength={1}
              className="s-draw s-pair-fail"
              style={at(T.fail + i * 60)}
            />
          ))}
      </g>
    );
  });
}

function Figure({ layout }: { layout: Layout }) {
  const placed = tokens(layout);
  const vars = {
    "--u": `calc(100cqw / ${layout.width})`,
    aspectRatio: `${layout.width} / ${layout.height}`,
  } as CSSProperties;
  return (
    <div className={`story-frame story-${layout.name}`} style={vars}>
      <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="story-svg" aria-hidden="true">
        <Message layout={layout} />
        <Verdicts layout={layout} />
        <SheetView layout={layout} side="left" placed={placed} />
        <SheetView layout={layout} side="right" placed={placed} />
        <SpineView layout={layout} />
        {placed.map((token) => (
          <path
            key={`${token.side}-${token.element}`}
            d={threadPath(layout, token, token.box)}
            pathLength={1}
            className="s-draw s-thread s-thread-final"
            data-side={token.side}
            data-element={token.element}
            style={at(T.threads + ELEMENTS.indexOf(token.element) * 70)}
          />
        ))}
        <Pairs layout={layout} placed={placed} />
        {placed.map((token) => (
          <TokenView key={`${token.side}-${token.element}`} layout={layout} token={token} />
        ))}
      </svg>
      <p
        className="story-finding s-in"
        tabIndex={0}
        style={{
          ...at(T.finding),
          left: `${(layout.finding.x / layout.width) * 100}%`,
          top: `${(layout.finding.y / layout.height) * 100}%`,
          width: `${(layout.finding.w / layout.width) * 100}%`,
        }}
      >
        <span className="story-finding-title">
          Domtar does not list <b>NS</b> (AT702, p. 18–19) or <b>LT</b> (AT707, p. 20).
        </span>
        <span className="story-finding-note">C.H. Robinson accepts all AT702 codes (p. 21) and lists LT (p. 22).</span>
      </p>
    </div>
  );
}

const STEPS = [
  { label: "Read", at: T.read },
  { label: "Align", at: T.align },
  { label: "Compare", at: T.compare },
];

export function Story() {
  const figure = useRef<HTMLElement>(null);
  const replay = () =>
    figure.current?.getAnimations({ subtree: true }).forEach((animation) => {
      animation.cancel();
      animation.play();
    });

  return (
    <figure ref={figure} className="story" aria-labelledby="story-text">
      <div className="story-bar">
        <ol className="story-steps" aria-hidden="true">
          {STEPS.map(({ label, at: ms }) => (
            <li key={label} className="s-step" style={at(ms)}>
              {label}
            </li>
          ))}
        </ol>
        <button type="button" className="story-replay" onClick={replay}>
          <RotateCcw size={13} aria-hidden="true" />
          Replay
        </button>
      </div>
      <Figure layout={WIDE} />
      <Figure layout={TALL} />
      <figcaption id="story-text" className="visually-hidden">
        {STORY}
      </figcaption>
    </figure>
  );
}
