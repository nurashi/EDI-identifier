import { X } from "lucide-react";
import { modKey } from "../keys";
import { Dialog } from "../ui/dialog";

const SHORTCUTS = (mod: string) => [
  { keys: [mod, "K"], action: "Open the command palette" },
  { keys: ["/"], action: "Search elements" },
  { keys: ["J"], action: "Next element" },
  { keys: ["K"], action: "Previous element" },
  { keys: ["P"], action: "Show or hide the source pages" },
  { keys: ["Esc"], action: "Close the pages, the inspector or the search" },
  { keys: [mod, "↵"], action: "Compare the chosen guides" },
  { keys: ["?"], action: "Show these shortcuts" },
];

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  return (
    <Dialog label="Keyboard shortcuts" onClose={onClose} className="help">
      <header className="dialog-head">
        <h2>Keyboard shortcuts</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close" data-autofocus>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <dl className="shortcuts">
        {SHORTCUTS(modKey()).map(({ keys, action }) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>
              {keys.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
