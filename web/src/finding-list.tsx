import type { ReactNode } from "react";
import type { Absent, Report } from "./api";
import type { Guide, Selection } from "./comparison-page";
import { CATEGORIES, VERDICTS, verdicts } from "./labels";
import { parseKey } from "./requirement-key";

type Props = {
  report: Report;
  left: Guide;
  right: Guide;
  selection: Selection | undefined;
  onSelect: (selection: Selection) => void;
};

function Group({ title, count, open, children }: { title: string; count: number; open?: boolean; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <details open={open}>
      <summary>
        {title} <span className="muted">{count}</span>
      </summary>
      <ul>{children}</ul>
    </details>
  );
}

function Row({ name, note, current, onClick }: { name: string; note: string; current: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" aria-current={current} onClick={onClick}>
        <code>{name}</code>
        <span className="muted">{note}</span>
      </button>
    </li>
  );
}

export function FindingList({ report, left, right, selection, onSelect }: Props) {
  const onlyIn = (guide: Guide, absents: Absent[]) => (
    <Group title={`Only in ${guide.name}`} count={absents.length}>
      {absents.map((absent) => {
        const key = parseKey(absent.key);
        return (
          <Row
            key={absent.key}
            name={key.name}
            note={`Position ${key.position}`}
            current={selection !== undefined && "absent" in selection && selection.absent === absent}
            onClick={() => onSelect({ absent, guide })}
          />
        );
      })}
    </Group>
  );

  return (
    <nav className="findings" aria-label="Findings">
      {verdicts.map((verdict) => {
        const findings = report.findings.filter((f) => f.verdict === verdict);
        return (
          <Group key={verdict} title={VERDICTS[verdict]} count={findings.length} open={verdict === "different"}>
            {findings.map((finding) => (
              <Row
                key={`${finding.left_key} ${finding.right_key} ${finding.category}`}
                name={parseKey(finding.left_key).name}
                note={CATEGORIES[finding.category]}
                current={selection !== undefined && "finding" in selection && selection.finding === finding}
                onClick={() => onSelect({ finding })}
              />
            ))}
          </Group>
        );
      })}
      {onlyIn(left, report.left_only)}
      {onlyIn(right, report.right_only)}
    </nav>
  );
}
