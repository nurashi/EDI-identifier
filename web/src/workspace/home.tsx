import { ArrowRight, Upload } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { comparisonPath } from "../api";
import type { GuideVersion, Side } from "../api";
import { modKey, useHotkeys } from "../keys";
import { partnersOf, roleLabel, versionLabel } from "../library";
import { PartnerDot } from "../ui/status";
import { TopBar, useWorkspace } from "./workspace";

const SIDES: { side: Side; title: string }[] = [
  { side: "left", title: "First partner" },
  { side: "right", title: "Second partner" },
];

export function WorkspaceHome() {
  const { guides, open } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const chosen = { left: params.get("left") ?? undefined, right: params.get("right") ?? undefined };
  const ready = chosen.left && chosen.right && chosen.left !== chosen.right;

  const choose = (side: Side, id: string) =>
    setParams(
      (current) => {
        current.set(side, id);
        return current;
      },
      { replace: true, preventScrollReset: true },
    );

  const compare = () => {
    if (ready) navigate(comparisonPath(chosen.left!, chosen.right!));
  };

  useHotkeys({ "mod+enter": compare });

  return (
    <div className="view">
      <TopBar>
        <span className="crumb current">Compare</span>
      </TopBar>
      <div className="scroller">
        {guides.length === 0 ? (
          <EmptyLibrary onImport={() => open("import")} />
        ) : (
          <div className="home">
            <header className="home-head">
              <h1>Compare two guides</h1>
              <p>
                Choose the guide of each trading partner. Their rules are lined up by segment, position, loop, element
                and qualifier, and every difference keeps the page that states it.
              </p>
            </header>
            <div className="pickers">
              {SIDES.map(({ side, title }) => (
                <Picker
                  key={side}
                  side={side}
                  title={title}
                  guides={guides}
                  chosen={chosen[side]}
                  taken={chosen[side === "left" ? "right" : "left"]}
                  onChoose={(id) => choose(side, id)}
                />
              ))}
            </div>
            <div className="home-actions">
              <button type="button" className="button primary large" disabled={!ready} onClick={compare}>
                Show where they disagree
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <span className="hint">
                <kbd>{modKey()}</kbd>
                <kbd>↵</kbd>
              </span>
              <button type="button" className="button ghost" onClick={() => open("import")}>
                <Upload size={15} aria-hidden="true" />
                Import a guide
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

type PickerProps = {
  side: Side;
  title: string;
  guides: GuideVersion[];
  chosen?: string;
  taken?: string;
  onChoose: (id: string) => void;
};

function Picker({ side, title, guides, chosen, taken, onChoose }: PickerProps) {
  return (
    <fieldset className="picker" data-side={side}>
      <legend>
        <PartnerDot side={side} size={10} />
        {title}
      </legend>
      {partnersOf(guides).map((partner) => (
        <div key={partner.name} className="picker-partner">
          {partner.versions.map((version) => {
            const id = version.guide.id;
            return (
              <label key={id} className="choice" data-chosen={id === chosen || undefined}>
                <input
                  type="radio"
                  name={`${side}-guide`}
                  value={id}
                  checked={id === chosen}
                  disabled={id === taken}
                  onChange={() => onChoose(id)}
                />
                <span className="choice-name">{partner.name}</span>
                <span className="choice-role">{roleLabel(partner.role)}</span>
                <span className="choice-version">{versionLabel(version)}</span>
                <span className="choice-rules">
                  {version.requirements} rules
                  {version.flagged > 0 && <> · {version.flagged} to read</>}
                </span>
              </label>
            );
          })}
        </div>
      ))}
    </fieldset>
  );
}

function EmptyLibrary({ onImport }: { onImport: () => void }) {
  return (
    <div className="empty">
      <div className="empty-art" aria-hidden="true">
        <span className="sheet" data-side="left" />
        <span className="sheet" data-side="right" />
      </div>
      <h1>The library is empty</h1>
      <p>
        Import the PDF implementation guide of a trading partner. The extraction service reads every page and keeps the
        page and line of each rule, so every difference can be checked against the guide.
      </p>
      <button type="button" className="button primary large" onClick={onImport}>
        <Upload size={16} aria-hidden="true" />
        Import a guide
      </button>
    </div>
  );
}
