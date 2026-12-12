import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { Link } from "react-router";
import { Mark } from "../ui/mark";
import { HeroStage } from "./hero-stage";
import { Message } from "./message";
import { Preview } from "./preview";
import "./site.css";

const REPOSITORY = "https://github.com/nurashi/EDI-identifier";

const READ_EXAMPLE = `{
  "key": {
    "segment": "AT7",
    "element": "AT701",
    "position": "140",
    "loop": ["0200", "0205"]
  },
  "usage": { "declared": "conditional" },
  "codes": {
    "mode": "all_standard",
    "standard_total": 42
  },
  "evidence": [{
    "page": 21,
    "excerpt": "All valid standard codes are used. (Total Codes: 42)"
  }]
}`;

const KEY_PARTS = [
  { part: "0200/0205", name: "loops" },
  { part: "AT7", name: "segment" },
  { part: "140", name: "position" },
  { part: "AT701", name: "element" },
];

const CATEGORIES = [
  { name: "Usage", example: "B1002 optional for C.H. Robinson, required by KBX" },
  { name: "Codes", example: "AT701: all 42 standard codes against a list of 16" },
  { name: "Repetition", example: "loop 0205 repeats once or ten times" },
  { name: "Syntax rules", example: "If AT707 is present, AT706 is required" },
  { name: "Notes", example: "free text a person should read, flagged for review" },
];

const RESULTS = [
  { measure: "Requirements found", value: "118 of 118", how: "Against the three guides normalized by hand" },
  {
    measure: "Structured fields equal to the reference",
    value: "All",
    how: "Usage, base designator, maximum use, loop repeat, code set, syntax rules",
  },
  {
    measure: "Stated values citing a page the reference cites",
    value: "258 of 258",
    how: "Each value against the pages of the reference",
  },
  { measure: "Free-text conditions left to a person", value: "75", how: "Flagged for review instead of guessed" },
];

export function Site() {
  return (
    <div className="site">
      <header className="site-nav">
        <Link to="/" className="site-brand" aria-label="EDI-identifier, home">
          <Mark size={22} />
          <span>EDI-identifier</span>
        </Link>
        <nav aria-label="Sections">
          <a href="#problem">Problem</a>
          <a href="#workspace">Workspace</a>
          <a href="#how">How it works</a>
          <a href="#results">Results</a>
        </nav>
        <Link to="/workspace" className="site-button">
          Open the workspace
        </Link>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">
              <span className="hero-quiet">Two partners. Two PDF guides.</span>{" "}
              <span>Every difference, with the page that proves it.</span>
            </h1>
            <p className="hero-lede">
              EDI-identifier reads the X12 implementation guides of your trading partners, lines up their rules, and
              shows where a message one partner accepts may be rejected by the other.
            </p>
            <div className="hero-actions">
              <Link to="/workspace" className="site-button primary">
                Open the workspace
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a href="#how" className="site-button quiet">
                See how it works
              </a>
            </div>
          </div>
          <HeroStage />
        </section>

        <section id="problem" className="band rules" aria-labelledby="problem-title">
          <div className="band-copy">
            <h2 id="problem-title">One message, two rule books</h2>
            <p>
              Shippers, carriers and 3PLs exchange shipment status in the same X12 214 message. Each of them publishes
              its own PDF guide that narrows the standard: which elements it requires, which codes it accepts, how often
              a loop may repeat. Engineers compare these guides by hand when a partner is connected, and a rule missed
              in a footnote comes back as a rejected message.
            </p>
          </div>
          <Message />
        </section>

        <section id="workspace" className="band showcase" aria-labelledby="workspace-title">
          <div className="band-copy wide">
            <h2 id="workspace-title">Every difference in one place</h2>
            <p>
              The workspace lines up two guides segment by segment and lists only what differs. Choose an element to see
              what each partner states, the codes only one of them accepts, and the lines of the PDF it comes from. This
              is the real interface working on real data.
            </p>
          </div>
          <Preview />
          <p className="caption">
            C.H. Robinson 2022 and KBX 2023, two public truckload 214 guides from the pilot corpus. Choose any row.
          </p>
        </section>

        <section id="how" className="band how" aria-labelledby="how-title">
          <div className="band-copy">
            <h2 id="how-title">Read, align, compare</h2>
            <p>Three steps, each one checkable, none of them a guess.</p>
          </div>
          <ol className="steps">
            <li className="step">
              <h3>Read the PDF</h3>
              <p>
                The extraction service turns each guide into one model of segments, elements, usage, codes, repetition
                and conditions. Every value keeps the page and the line it was read from, and anything it cannot
                classify is flagged for a person.
              </p>
              <pre className="artifact">
                <code>{READ_EXAMPLE}</code>
              </pre>
            </li>
            <li className="step">
              <h3>Align the rules</h3>
              <p>
                Requirements of the two guides are paired by structural key: segment, position, loop, element and
                qualifier. A segment that only one guide defines is reported as such, not forced into a match.
              </p>
              <div className="artifact key" aria-label="The key 0200/0205:AT7@140/AT701">
                {KEY_PARTS.map(({ part, name }) => (
                  <span key={name} className="key-part">
                    <code>{part}</code>
                    <span>{name}</span>
                  </span>
                ))}
              </div>
            </li>
            <li className="step">
              <h3>Compare in five ways</h3>
              <p>
                Each aligned pair is compared in five categories, and every finding carries the page of both guides.
              </p>
              <dl className="artifact categories">
                {CATEGORIES.map(({ name, example }) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{example}</dd>
                  </div>
                ))}
              </dl>
            </li>
          </ol>
        </section>

        <section className="band evidence" aria-labelledby="evidence-title">
          <div className="band-copy">
            <h2 id="evidence-title">Nothing without a page</h2>
            <p>
              Before a guide is stored, every excerpt is looked up on the page it cites. A guide with a single excerpt
              that is not there is rejected, so each difference the workspace shows can be opened and read in the
              partner’s own PDF.
            </p>
          </div>
          <ul className="checks">
            <li>
              <Check size={16} aria-hidden="true" />
              The PDF is identified by its SHA-256, so the page numbers always refer to the same file.
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Everything runs on your machine with Docker Compose. No guide is sent to an outside service.
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Results are deterministic: the same two guides always give the same report, as JSON or CSV.
            </li>
          </ul>
        </section>

        <section id="results" className="band results" aria-labelledby="results-title">
          <div className="band-copy">
            <h2 id="results-title">Measured on the pilot corpus</h2>
            <p>
              C.H. Robinson, KBX and Domtar: three public guides for the 214 message, release 004010, normalized by hand
              and checked page by page.
            </p>
          </div>
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">Result</th>
                <th scope="col">How it was checked</th>
              </tr>
            </thead>
            <tbody>
              {RESULTS.map(({ measure, value, how }) => (
                <tr key={measure}>
                  <th scope="row">{measure}</th>
                  <td className="ledger-value">{value}</td>
                  <td>{how}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="footnote">
            These are development results: the extractor was written against these guides. Accuracy on guides that were
            not used during development is measured separately.
          </p>
        </section>

        <section className="closing" aria-labelledby="closing-title">
          <h2 id="closing-title">See where your partners disagree.</h2>
          <Link to="/workspace" className="site-button primary">
            Open the workspace
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <Mark size={18} />
          <span>EDI-identifier</span>
        </div>
        <p>
          Diploma project, Astana IT University, 2026. Nurassyl Orazbek, Asylan Usen and Anuar Zhenissov. Supervisor:
          Elvira Aitmukhanbetova.
        </p>
        <a href={REPOSITORY} className="footer-link">
          Source code
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
