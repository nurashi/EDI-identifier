type SegmentInfo = { name: string; purpose: string };

const SEGMENTS: Record<string, SegmentInfo> = {
  ISA: { name: "Interchange Control Header", purpose: "who sends the transmission and to whom" },
  GS: { name: "Functional Group Header", purpose: "opens a group of messages of one kind" },
  ST: { name: "Transaction Set Header", purpose: "starts the message" },
  B10: {
    name: "Beginning Segment for Transportation Carrier Shipment Status Message",
    purpose: "which shipment and which carrier",
  },
  L11: { name: "Business Instructions and Reference Number", purpose: "reference numbers of the shipment" },
  MAN: { name: "Marks and Numbers", purpose: "labels on the freight" },
  N1: { name: "Name", purpose: "a company involved in the shipment" },
  N3: { name: "Address Information", purpose: "its street address" },
  N4: { name: "Geographic Location", purpose: "its city, state and postal code" },
  G61: { name: "Contact", purpose: "whom to call" },
  G62: { name: "Date/Time", purpose: "a planned or actual date" },
  MS3: { name: "Interline Information", purpose: "the carriers of the move and their order" },
  LX: { name: "Assigned Number", purpose: "starts a block of status details" },
  AT7: { name: "Shipment Status Details", purpose: "what happened, why and when" },
  MS1: { name: "Equipment, Shipment, or Real Property Location", purpose: "where the shipment is" },
  MS2: { name: "Equipment or Container Owner and Type", purpose: "which truck or trailer" },
  K1: { name: "Remarks", purpose: "a free-text remark" },
  AT8: { name: "Shipment Weight, Packaging and Quantity Data", purpose: "weight and number of pieces" },
  SE: { name: "Transaction Set Trailer", purpose: "ends the message" },
  GE: { name: "Functional Group Trailer", purpose: "ends the group" },
  IEA: { name: "Interchange Control Trailer", purpose: "ends the transmission" },
};

export function segmentInfo(segment: string): SegmentInfo {
  return SEGMENTS[segment] ?? { name: "", purpose: "" };
}
