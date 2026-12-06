import type { Category, Finding, Verdict } from "./api";
import { CATEGORIES, categories, VERDICTS, verdicts } from "./labels";

export function Summary({ findings }: { findings: Finding[] }) {
  const count = (verdict: Verdict, category: Category) =>
    findings.filter((f) => f.verdict === verdict && f.category === category).length;
  return (
    <div className="scroll">
      <table className="summary">
        <caption className="visually-hidden">Findings by verdict and category</caption>
        <thead>
          <tr>
            <td />
            {categories.map((category) => (
              <th key={category} scope="col" className="number">
                {CATEGORIES[category]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {verdicts.map((verdict) => (
            <tr key={verdict}>
              <th scope="row" className={`verdict ${verdict}`}>
                {VERDICTS[verdict]}
              </th>
              {categories.map((category) => (
                <td key={category} className="number">
                  {count(verdict, category)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
