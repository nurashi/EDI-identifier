import { EqualNot } from "lucide-react";
import type { CSSProperties } from "react";

type Line = { text?: string; width?: number };

const LEFT_PAGE: Line[] = [
  { width: 52 },
  { width: 80 },
  { width: 68 },
  { text: "AT701  1650  Shipment Status Code  X  ID 2/2  Used" },
  { text: "All valid standard codes are used. (Total Codes: 42)" },
  { width: 74 },
  { width: 58 },
  { width: 84 },
  { width: 46 },
  { width: 70 },
  { width: 62 },
  { width: 76 },
  { width: 40 },
];

const RIGHT_PAGE: Line[] = [
  { width: 56 },
  { text: "AT701  1650  Shipment Status Code  X  ID 2/2" },
  { text: "AF   Carrier Departed Pick-up Location with Shipment" },
  { text: "AG   Estimated Delivery" },
  { text: "AR   Rail Arrival at Destination Intermodal Ramp (IM)" },
  { text: "CD   Carrier Departed Delivery Location" },
  { text: "K1   Arrived at Customs" },
  { text: "P1   Departed Terminal Location (LTL)" },
  { text: "PR   U.S. Customs Hold at In-Bond Location" },
  { text: "RA   Carrier Arrived at Rail Ramp (IM)" },
  { text: "RD   Carrier Departed Rail Ramp (IM)" },
  { text: "RL   Rail Departure from Origin Intermodal Ramp (IM)" },
];

function Page({
  side,
  partner,
  page,
  lines,
}: {
  side: "left" | "right";
  partner: string;
  page: number;
  lines: Line[];
}) {
  return (
    <div className="paper" data-side={side}>
      <div className="paper-head">
        <span>{partner}</span>
        <span>Truckload 214 · page {page}</span>
      </div>
      <div className="paper-body">
        {lines.map((line, i) =>
          line.text ? (
            <p key={i} className="paper-line" style={{ "--i": i } as CSSProperties}>
              {line.text}
            </p>
          ) : (
            <span key={i} className="paper-rule" style={{ "--w": `${line.width}%` } as CSSProperties} />
          ),
        )}
      </div>
    </div>
  );
}

export function HeroStage() {
  return (
    <figure className="stage">
      <div className="stage-frame" aria-hidden="true">
        <Page side="left" partner="C.H. Robinson" page={21} lines={LEFT_PAGE} />
        <Page side="right" partner="KBX" page={18} lines={RIGHT_PAGE} />
        <svg className="stage-links" viewBox="0 0 1200 640" preserveAspectRatio="none">
          <path data-side="left" d="M 520 214 C 600 214, 610 420, 540 512" />
          <path data-side="right" d="M 680 250 C 600 250, 590 420, 660 512" />
        </svg>
      </div>
      <figcaption className="stage-finding">
        <span className="stage-status">
          <EqualNot size={15} aria-hidden="true" />
          The guides differ
        </span>
        <span className="stage-element">
          <code>AT701</code> Shipment Status Code, its codes
        </span>
        <span className="stage-values">
          <span data-side="left">C.H. Robinson accepts all 42 standard codes</span>
          <b>p. 21</b>
          <span data-side="right">KBX lists 16 of them</span>
          <b>p. 18</b>
        </span>
      </figcaption>
    </figure>
  );
}
