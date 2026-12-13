import { CircleAlert, FileText, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { ApiError, importGuide } from "../api";
import type { GuideVersion } from "../api";
import { Dialog } from "../ui/dialog";

export type Problem = { title: string; detail?: string };

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? "" : "."}`;

export function problemOf(error: unknown): Problem {
  if (!(error instanceof ApiError)) {
    return { title: "The server could not be reached", detail: "Check that the system is running, then try again." };
  }
  switch (error.status) {
    case 422:
      return {
        title: "This PDF could not be read as a guide",
        detail: `${sentence(error.message)} The extractor reads X12 guides with selectable text in the layouts it knows.`,
      };
    case 502:
      return {
        title: "The extraction service is not running",
        detail: "Start the whole system with Docker Compose, then try again.",
      };
    case 504:
      return {
        title: "Reading this PDF took longer than 90 seconds",
        detail: "Try again. A very long guide may need to be split.",
      };
    case 413:
      return {
        title: "This file is larger than 32 MB",
        detail: "Guides are usually under 5 MB. Check that this is the right file.",
      };
    default:
      return { title: "The guide could not be imported", detail: sentence(error.message) };
  }
}

const size = (bytes: number) =>
  bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

type Props = { onClose: () => void; onImported: (version: GuideVersion) => void };

export function ImportDialog({ onClose, onImported }: Props) {
  const [file, setFile] = useState<File>();
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [started, setStarted] = useState<number>();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (started === undefined) return;
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [started]);

  const accept = (chosen: File | undefined) => {
    if (!chosen) return;
    if (chosen.type !== "application/pdf" && !chosen.name.toLowerCase().endsWith(".pdf")) {
      setProblem({ title: `${chosen.name} is not a PDF`, detail: "Choose the guide as a PDF file." });
      return;
    }
    setProblem(undefined);
    setFile(chosen);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files[0]);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) return;
    const form = new FormData(event.currentTarget);
    form.set("file", file);
    setProblem(undefined);
    setElapsed(0);
    setStarted(Date.now());
    try {
      onImported(await importGuide(form));
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setStarted(undefined);
    }
  };

  const reading = started !== undefined;

  return (
    <Dialog label="Import a guide" onClose={() => !reading && onClose()} className="import">
      <form onSubmit={submit} aria-busy={reading}>
        <header className="dialog-head">
          <div>
            <h2>Import a guide</h2>
            <p className="dialog-lede">
              The extraction service reads the PDF, keeps the page and line of every rule, and adds the guide to the
              library.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={reading} aria-label="Close">
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {file ? (
          <div className="file-chosen">
            <FileText size={18} aria-hidden="true" />
            <span className="file-name">{file.name}</span>
            <span className="file-size">{size(file.size)}</span>
            {!reading && (
              <button type="button" className="text-button" onClick={() => setFile(undefined)}>
                Choose another
              </button>
            )}
          </div>
        ) : (
          <label
            className="dropzone"
            data-dragging={dragging || undefined}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
          >
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="visually-hidden"
              data-autofocus
              aria-label="Guide PDF"
              onChange={(event) => accept(event.target.files?.[0])}
            />
            <Upload size={20} aria-hidden="true" />
            <span className="dropzone-title">Drop the PDF guide here</span>
            <span className="dropzone-hint">or click to choose a file · X12 guides with selectable text</span>
          </label>
        )}

        {file && (
          <fieldset className="fields" disabled={reading}>
            <label className="field wide">
              <span>Whose guide is it?</span>
              <input name="partner" placeholder="Company name" required autoFocus />
            </label>
            <label className="field">
              <span>Company role</span>
              <select name="partner_role" defaultValue="shipper">
                <option value="shipper">Shipper</option>
                <option value="3pl">3PL</option>
                <option value="carrier">Carrier</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="field">
              <span>Guide date</span>
              <input type="date" name="revision_date" />
            </label>
            <label className="field">
              <span>Transaction set</span>
              <input name="transaction_set" defaultValue="214" pattern="[0-9]{3}" title="Three digits" required />
            </label>
            <label className="field">
              <span>X12 version</span>
              <input name="version" defaultValue="004010" pattern="[0-9]{6}" title="Six digits" required />
            </label>
            <label className="field wide">
              <span>Where it was published</span>
              <input type="url" name="url" placeholder="https://" />
            </label>
          </fieldset>
        )}

        {problem && (
          <div className="problem" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <div>
              <p className="problem-title">{problem.title}</p>
              {problem.detail && <p>{problem.detail}</p>}
            </div>
          </div>
        )}

        <footer className="dialog-foot">
          {reading ? (
            <div className="progress" role="status">
              <span className="progress-bar" aria-hidden="true" />
              <span>Reading every page and checking each excerpt against it. A long guide takes up to 90 seconds.</span>
              <span className="progress-time">{elapsed} s</span>
            </div>
          ) : (
            <>
              <button type="button" className="button" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="button primary" disabled={!file}>
                Import
              </button>
            </>
          )}
        </footer>
      </form>
    </Dialog>
  );
}
