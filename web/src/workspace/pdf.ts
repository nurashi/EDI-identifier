import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { pdfURL } from "../api";
import { findText } from "./page-text";
import type { Box, TextPiece } from "./page-text";

export type RenderedPage = { canvas: HTMLCanvasElement; number: number; total: number; marks: Box[]; missing: string[] };

let library: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | undefined;

function pdfjs() {
  library ??= Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]).then(
    ([pdf, worker]) => {
      pdf.GlobalWorkerOptions.workerSrc = worker.default;
      return pdf;
    },
  );
  return library;
}

const documents = new Map<string, Promise<PDFDocumentProxy>>();

function open(guide: string): Promise<PDFDocumentProxy> {
  let file = documents.get(guide);
  if (!file) {
    file = pdfjs().then((pdf) => pdf.getDocument({ url: pdfURL(guide) }).promise);
    file.catch(() => documents.delete(guide));
    documents.set(guide, file);
  }
  return file;
}

export async function renderPage(
  guide: string,
  page: number,
  width: number,
  fragments: string[],
  signal: AbortSignal,
): Promise<RenderedPage> {
  const file = await open(guide);
  signal.throwIfAborted();
  const number = Math.min(Math.max(page, 1), file.numPages);
  const proxy = await file.getPage(number);
  signal.throwIfAborted();
  const viewport = proxy.getViewport({ scale: width / proxy.getViewport({ scale: 1 }).width });
  const ratio = window.devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width * ratio);
  canvas.height = Math.floor(viewport.height * ratio);
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;
  const task = proxy.render({ canvas, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] });
  signal.addEventListener("abort", () => task.cancel());
  await task.promise;

  const content = await proxy.getTextContent();
  signal.throwIfAborted();
  const pieces: TextPiece[] = content.items.flatMap((item) =>
    "str" in item
      ? [
          {
            str: item.str,
            x: item.transform[4],
            y: item.transform[5],
            width: item.width,
            height: item.height || Math.hypot(item.transform[2], item.transform[3]),
          },
        ]
      : [],
  );
  const { boxes, missing } = findText(pieces, fragments);
  const marks = boxes.map(({ x, y, width: wide, height }) => {
    const [left, top] = viewport.convertToViewportPoint(x, y + height * 0.95) as [number, number];
    const [right, bottom] = viewport.convertToViewportPoint(x + wide, y - height * 0.3) as [number, number];
    return {
      x: Math.min(left, right),
      y: Math.min(top, bottom),
      width: Math.abs(right - left),
      height: Math.abs(bottom - top),
    };
  });
  return { canvas, number, total: file.numPages, marks, missing };
}
