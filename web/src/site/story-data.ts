export type Side = "left" | "right";

export type Element = "AT701" | "AT702" | "AT707";

export type SheetRow = { page: number } | { text: string; element: Element };

export type Sheet = { partner: string; pages: string; rows: SheetRow[] };

export const MESSAGE = ["AT7", "X6", "NS", "", "", "20170530", "2210", "LT"];

export const FAILING = new Set(["NS", "LT"]);

export const SHEETS: Record<Side, Sheet> = {
  left: {
    partner: "C.H. Robinson",
    pages: "pages 21–22",
    rows: [
      { page: 21 },
      { text: "AT701 1650 Shipment Status Code X ID 2/2 Used", element: "AT701" },
      { text: "All valid standard codes are used. (Total Codes: 42)", element: "AT701" },
      { text: "AT702 1651 Shipment Status or Appointment X ID 2/2 Used", element: "AT702" },
      { text: "User Note 1: NS - Normal Status or any Late Reason Code if necessary", element: "AT702" },
      { text: "All valid standard codes are used. (Total Codes: 86)", element: "AT702" },
      { page: 22 },
      { text: "AT707 623 Time Code X ID 2/2 Used", element: "AT707" },
      { text: "Code List Summary (Total Codes: 51, Included: 1)", element: "AT707" },
      { text: "LT Local Time", element: "AT707" },
    ],
  },
  right: {
    partner: "Domtar",
    pages: "pages 17–20",
    rows: [
      { page: 17 },
      { text: "AT701 1650 Shipment Status Code ID 2/2", element: "AT701" },
      { text: "A3 Shipment Returned to Shipper", element: "AT701" },
      { text: "CD Carrier Departed Delivery Location", element: "AT701" },
      { page: 18 },
      { text: "AT702 1651 Shipment Status or Appointment Reason Code ID 2/2", element: "AT702" },
      { text: "A1 Missed Delivery", element: "AT702" },
      { text: "AZ Alternate Carrier Delivered", element: "AT702" },
      { page: 19 },
      { text: "B1 Consignee Closed", element: "AT702" },
      { text: "T7 Insufficient Delivery Time", element: "AT702" },
      { page: 20 },
      { text: "AT707 623 Time Code ID 2/2", element: "AT707" },
      { text: "CT Central Time ET Eastern Time MT Mountain Time PT Pacific Time", element: "AT707" },
    ],
  },
};

export const ELEMENTS: Element[] = ["AT701", "AT702", "AT707"];

export const DIFFERING = new Set<Element>(["AT702", "AT707"]);

export const TOKENS: Record<Side, Record<Element, string>> = {
  left: { AT701: "all 42 codes · p. 21", AT702: "all 86 codes · p. 21", AT707: "LT only · p. 22" },
  right: { AT701: "38 codes · p. 17–18", AT702: "70 codes · p. 18–19", AT707: "CT ET MT PT · p. 20" },
};

export type SpineRow = { items: string[]; at7?: boolean };

export const SPINE: SpineRow[] = [
  { items: ["ST", "B10", "L11", "MAN"] },
  { items: ["N1", "N3", "N4", "G61", "G62", "L11"] },
  { items: ["MS3"] },
  { items: ["LX"] },
  { items: ["AT7"], at7: true },
  { items: ["MS1", "MS2"] },
  { items: ["L11", "L11 QN", "L11 VT", "L11 LH,LL", "L11 LK,LQ"] },
  { items: ["K1", "AT8"] },
  { items: ["SE"] },
];

export const LOOPS = [
  { id: "0100", from: 1, to: 1 },
  { id: "0200", from: 3, to: 7 },
  { id: "0205", from: 4, to: 5 },
];

export const STORY =
  "The status update AT7*X6*NS***20170530*2210*LT~, the example on page 26 of the C.H. Robinson guide, fits C.H. Robinson’s code lists but breaks Domtar’s guide. EDI-identifier reads both PDFs, aligns their AT7 rules segment by segment and shows that Domtar does not list NS (AT702, pages 18–19) or LT (AT707, page 20).";
