import { useState } from "react";
import type { DragEvent } from "react";
import type { GuideVersion } from "./api";

export type Side = "left" | "right";
export type Choice = { id: string } | { file: File };

export const UPLOAD_FIELDS = ["partner", "partner_role", "transaction_set", "version", "revision_date"] as const;

export const fieldName = (side: Side, field: (typeof UPLOAD_FIELDS)[number]) => `${side}-${field}`;

type Props = {
  side: Side;
  guides: GuideVersion[];
  choice: Choice | undefined;
  taken: Choice | undefined;
  problem: string | undefined;
  onChoose: (choice: Choice | undefined) => void;
  onProblem: (problem: string) => void;
};

function FileDetails({ side, file, onRemove }: { side: Side; file: File; onRemove: () => void }) {
  return (
    <div className="file">
      <p>
        <strong>{file.name}</strong>
        <button type="button" onClick={onRemove}>
          Choose another
        </button>
      </p>
      <label className="wide">
        Whose guide is it?
        <input name={fieldName(side, "partner")} placeholder="Company name" required autoFocus />
      </label>
      <label>
        Company role
        <select name={fieldName(side, "partner_role")} defaultValue="shipper">
          <option value="shipper">Shipper</option>
          <option value="3pl">3PL</option>
          <option value="carrier">Carrier</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label>
        Guide date
        <input type="date" name={fieldName(side, "revision_date")} />
      </label>
      <label>
        Message
        <input name={fieldName(side, "transaction_set")} defaultValue="214" pattern="[0-9]{3}" title="Three digits" required />
      </label>
      <label>
        X12 version
        <input name={fieldName(side, "version")} defaultValue="004010" pattern="[0-9]{6}" title="Six digits" required />
      </label>
    </div>
  );
}

export function GuideSlot({ side, guides, choice, taken, problem, onChoose, onProblem }: Props) {
  const [dragging, setDragging] = useState(false);
  const chosenID = choice && "id" in choice ? choice.id : undefined;
  const takenID = taken && "id" in taken ? taken.id : undefined;

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (file.type === "application/pdf") onChoose({ file });
    else onProblem(`${file.name} is not a PDF. Choose the guide as a PDF file.`);
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files[0]);
  };

  return (
    <fieldset
      className={`slot ${side}`}
      data-dragging={dragging}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <legend>{side === "left" ? "First partner" : "Second partner"}</legend>
      {choice && "file" in choice ? (
        <FileDetails side={side} file={choice.file} onRemove={() => onChoose(undefined)} />
      ) : (
        <div className="pick">
          <label className="drop">
            <input
              type="file"
              accept="application/pdf"
              onChange={(event) => accept(event.target.files?.[0])}
            />
            <span>
              Drop a PDF guide here or <u>choose a file</u>
            </span>
          </label>
          {guides.length > 0 && (
            <div className="stored" role="radiogroup" aria-label="Guides added earlier">
              {guides.map(({ guide, number, requirements }) => (
                <label key={guide.id}>
                  <input
                    type="radio"
                    name={`${side}-guide`}
                    checked={guide.id === chosenID}
                    disabled={guide.id === takenID}
                    onChange={() => onChoose({ id: guide.id })}
                  />
                  <span>{guide.partner}</span>
                  <span className="muted">{guide.revision_date?.slice(0, 4) ?? `version ${number}`}</span>
                  <span className="muted">{requirements} rules</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
      {problem && (
        <p role="alert" className="problem">
          {problem}
        </p>
      )}
    </fieldset>
  );
}
