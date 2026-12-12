import { useMemo, useState } from "react";
import type { GuideVersion, Report } from "../api";
import { segmentsOf } from "../fields";
import { pairOf, versionLabel } from "../library";
import { PartnerDot } from "../ui/status";
import { Findings } from "../workspace/findings";
import { Inspector } from "../workspace/inspector";
import { listModel, locate } from "../workspace/list-model";
import sample from "./sample.json";

type Sample = { left: GuideVersion; right: GuideVersion; report: Report };

const { left, right, report } = sample as unknown as Sample;

export function Preview() {
  const pair = pairOf(left, right);
  const segments = useMemo(() => segmentsOf(report), []);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const model = useMemo(() => listModel(segments, "", open), [segments, open]);
  const first = model.order.find((field) => field.key.name === "AT701") ?? model.order[0];
  const [selected, setSelected] = useState(first?.id);
  const current = locate(segments, selected);

  const toggle = (id: string) =>
    setOpen((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="preview-window">
      <div className="preview-bar">
        <span className="preview-lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="guide-chip">
          <PartnerDot side="left" />
          <strong>{pair.left.name}</strong>
          <span className="crumb-detail">{versionLabel(left)}</span>
        </span>
        <span className="guide-chip">
          <PartnerDot side="right" />
          <strong>{pair.right.name}</strong>
          <span className="crumb-detail">{versionLabel(right)}</span>
        </span>
      </div>
      <div className="split preview-split" data-inspector={current ? "open" : undefined}>
        <div className="scroller">
          <div className="comparison">
            <header className="summary">
              <h1>Seven segments of the comparison</h1>
            </header>
            <Findings
              blocks={model.blocks}
              open={open}
              onToggle={toggle}
              {...pair}
              selected={selected}
              onSelect={(field) => setSelected(field.id)}
            />
          </div>
        </div>
        {current && (
          <Inspector
            field={current.field}
            segment={current.segment}
            name={current.name}
            onClose={() => setSelected(undefined)}
            {...pair}
          />
        )}
      </div>
    </div>
  );
}
