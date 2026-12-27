export type TextPiece = { str: string; x: number; y: number; width: number; height: number };

export type Box = { x: number; y: number; width: number; height: number };

export type Found = { boxes: Box[]; missing: string[] };

const squash = (text: string) => text.normalize("NFKC").replace(/\s+/g, "");

export function fragmentsOf(excerpts: string[]): string[] {
  const lines = excerpts.flatMap((excerpt) => excerpt.split(" / ")).map((line) => line.trim());
  return [...new Set(lines.filter((line) => squash(line).length > 0))];
}

function readingOrder(pieces: TextPiece[]): TextPiece[] {
  const lines: TextPiece[][] = [];
  const sorted = pieces.filter(({ str }) => squash(str)).toSorted((a, b) => b.y - a.y || a.x - b.x);
  for (const piece of sorted) {
    const line = lines.at(-1);
    const first = line?.[0];
    if (line && first && Math.abs(first.y - piece.y) <= Math.max(first.height, piece.height) / 2) {
      line.push(piece);
    } else {
      lines.push([piece]);
    }
  }
  return lines.flatMap((line) => line.toSorted((a, b) => a.x - b.x));
}

export function findText(pieces: TextPiece[], fragments: string[]): Found {
  const ordered = readingOrder(pieces);
  const owners: { piece: number; index: number }[] = [];
  let text = "";
  ordered.forEach(({ str }, piece) => {
    [...str].forEach((char, index) => {
      for (const part of squash(char)) {
        text += part;
        owners.push({ piece, index });
      }
    });
  });

  const spans = new Map<number, [number, number]>();
  const missing: string[] = [];
  for (const fragment of fragments) {
    const target = squash(fragment);
    const start = target ? text.indexOf(target) : -1;
    if (start < 0) {
      missing.push(fragment);
      continue;
    }
    for (const { piece, index } of owners.slice(start, start + target.length)) {
      const [from, to] = spans.get(piece) ?? [index, index];
      spans.set(piece, [Math.min(from, index), Math.max(to, index)]);
    }
  }

  const boxes = [...spans].map(([piece, [from, to]]) => {
    const { x, y, width, height, str } = ordered[piece]!;
    const length = [...str].length;
    return { x: x + (width * from) / length, y, width: (width * (to + 1 - from)) / length, height };
  });
  return { boxes, missing };
}
