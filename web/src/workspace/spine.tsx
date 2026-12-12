import type { Segment, Status } from "../fields";
import type { Pair } from "../library";
import { structureOf } from "../structure";
import type { Node } from "../structure";
import { segmentInfo } from "../x12";

type Props = Pair & { segments: Segment[]; current?: string; onJump: (segment: Segment) => void };

function describe(counts: Record<Status, number>, { left, right }: Pair): string {
  const parts = [
    counts.differ > 0 && `${counts.differ} differ`,
    counts.review > 0 && `${counts.review} to read`,
    counts.left > 0 && `${counts.left} only ${left.name}`,
    counts.right > 0 && `${counts.right} only ${right.name}`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "same rules";
}

export function Spine({ segments, current, onJump, ...pair }: Props) {
  const nodes = structureOf(segments);
  const legend = [
    { mark: "differ", label: "differ" },
    { mark: "review", label: "to read" },
    { mark: "left", label: `only ${pair.left.name}` },
    { mark: "right", label: `only ${pair.right.name}` },
  ];
  return (
    <nav className="spine" aria-label="Segments of the transaction set">
      <div className="spine-head">
        <p className="spine-title">The message, segment by segment</p>
        <ul className="legend" aria-hidden="true">
          {legend.map(({ mark, label }) => (
            <li key={mark} data-mark={mark}>
              <span className="legend-swatch" />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <ol className="spine-track">
        <Nodes nodes={nodes} current={current} onJump={onJump} pair={pair} />
      </ol>
    </nav>
  );
}

type NodesProps = { nodes: Node[]; current?: string; onJump: (segment: Segment) => void; pair: Pair };

function Nodes({ nodes, current, onJump, pair }: NodesProps) {
  return nodes.map((node) => {
    if (node.kind === "loop") {
      return (
        <li key={`loop-${node.id}`} className="spine-loop">
          <span className="spine-loop-id">Loop {node.id}</span>
          <ol className="spine-track">
            <Nodes nodes={node.nodes} current={current} onJump={onJump} pair={pair} />
          </ol>
        </li>
      );
    }
    const { segment, mark, counts } = node;
    const { key } = segment;
    const name = segmentInfo(key.segment).name || key.segment;
    const label = `${key.segment}${key.qualifiers.length > 0 ? ` ${key.qualifiers.join(", ")}` : ""}`;
    return (
      <li key={segment.id}>
        <button
          type="button"
          className="spine-segment"
          data-mark={mark}
          aria-current={current === segment.id || undefined}
          title={`${label} ${name}: ${describe(counts, pair)}`}
          aria-label={`${label} ${name}, ${describe(counts, pair)}`}
          onClick={() => onJump(segment)}
        >
          <code>{key.segment}</code>
          {key.qualifiers.length > 0 && <span className="spine-qualifier">{key.qualifiers.join(",")}</span>}
        </button>
      </li>
    );
  });
}
