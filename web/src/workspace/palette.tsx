import { CornerDownLeft, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { Dialog } from "../ui/dialog";

export type Command = {
  id: string;
  group: string;
  label: string;
  detail?: string;
  keywords?: string;
  icon?: LucideIcon;
  run: () => void;
};

function rank(command: Command, words: string[]): number {
  const label = command.label.toLowerCase();
  const text = `${label} ${command.detail ?? ""} ${command.keywords ?? ""} ${command.group}`.toLowerCase();
  if (!words.every((word) => text.includes(word))) return -1;
  return words.reduce((score, word) => score + (label.startsWith(word) ? 3 : label.includes(word) ? 2 : 1), 0);
}

export function filterCommands(commands: Command[], query: string): Command[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return commands;
  return commands
    .map((command, index) => ({ command, index, score: rank(command, words) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ command }) => command);
}

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listID = useId();
  const matches = useMemo(() => filterCommands(commands, query), [commands, query]);
  const groups = useMemo(() => Map.groupBy(matches, ({ group }) => group), [matches]);
  const current = matches[Math.min(active, matches.length - 1)];

  const run = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    command.run();
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    if (event.key in moves) {
      event.preventDefault();
      setActive((index) => (index + moves[event.key]! + matches.length) % Math.max(matches.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(current);
    }
  };

  const optionID = (command: Command) => `${listID}-${command.id}`;

  return (
    <Dialog label="Command palette" onClose={onClose} placement="top" className="palette">
      <div className="palette-input">
        <Search size={16} aria-hidden="true" />
        <input
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listID}
          aria-activedescendant={current ? optionID(current) : undefined}
          aria-label="Type a command or search"
          placeholder="Type a command or search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={keyDown}
        />
      </div>
      <div className="palette-list" id={listID} role="listbox" aria-label="Commands">
        {matches.length === 0 && <p className="palette-empty">Nothing matches “{query}”.</p>}
        {[...groups].map(([group, items]) => (
          <div key={group} role="group" aria-label={group} className="palette-group">
            <p className="palette-group-name" aria-hidden="true">
              {group}
            </p>
            {items.map((command) => {
              const Icon = command.icon;
              const selected = command === current;
              return (
                <div
                  key={command.id}
                  id={optionID(command)}
                  role="option"
                  aria-selected={selected}
                  className="palette-option"
                  onMouseMove={() => setActive(matches.indexOf(command))}
                  onClick={() => run(command)}
                >
                  {Icon && <Icon size={16} aria-hidden="true" />}
                  <span className="palette-label">{command.label}</span>
                  {command.detail && <span className="palette-detail">{command.detail}</span>}
                  {selected && <CornerDownLeft size={14} className="palette-enter" aria-hidden="true" />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Dialog>
  );
}
