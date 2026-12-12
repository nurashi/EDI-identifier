import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { Link } from "react-router";
import { Mark } from "../ui/mark";
import { HeroStage } from "./hero-stage";
import { Message } from "./message";
import { Features } from "./features";
import "./site.css";

const REPOSITORY = "https://github.com/nurashi/EDI-identifier";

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
          <a href="#features">Features</a>
          <a href="#problem">Problem</a>
          <a href="#evidence">Evidence</a>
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
              <a href="#features" className="site-button quiet">
                See the features
              </a>
            </div>
          </div>
          <HeroStage />
        </section>

        <Features />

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

        <section id="evidence" className="band evidence" aria-labelledby="evidence-title">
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
