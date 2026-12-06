import type { GuideVersion } from "./api";

type Props = {
  guides: GuideVersion[];
  selected: string[];
  onToggle: (id: string) => void;
};

export function GuideTable({ guides, selected, onToggle }: Props) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>
              <span className="visually-hidden">Select</span>
            </th>
            <th>Partner</th>
            <th>Message</th>
            <th>Revision</th>
            <th className="number">Pages</th>
            <th className="number">Requirements</th>
            <th className="number">To review</th>
          </tr>
        </thead>
        <tbody>
          {guides.map(({ guide, number, requirements, flagged }) => (
            <tr key={guide.id} className={selected.includes(guide.id) ? "selected" : undefined}>
              <td>
                <input
                  type="checkbox"
                  id={guide.id}
                  checked={selected.includes(guide.id)}
                  onChange={() => onToggle(guide.id)}
                />
              </td>
              <td>
                <label htmlFor={guide.id}>{guide.partner}</label>
                {number > 1 && <span className="muted"> version {number}</span>}
              </td>
              <td>
                {guide.transaction_set} <span className="muted">{guide.version}</span>
              </td>
              <td>{[guide.revision, guide.revision_date].filter(Boolean).join(", ") || "Not given"}</td>
              <td className="number">{guide.source.pages}</td>
              <td className="number">{requirements}</td>
              <td className="number">{flagged}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
