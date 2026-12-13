import { BookOpenText, Equal, EqualNot } from "lucide-react";
import type { Side } from "../api";
import type { Status } from "../fields";

export const STATUS_LABEL: Record<Exclude<Status, Side>, string> = {
  differ: "The guides differ",
  review: "A person should read both",
  agree: "Same rules",
};

export function PartnerDot({ side, size = 8 }: { side: Side; size?: number }) {
  return <span className="partner-dot" data-side={side} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function StatusIcon({ status }: { status: Status }) {
  if (status === "left" || status === "right") {
    return (
      <span className="status-icon" data-status={status} aria-hidden="true">
        <PartnerDot side={status} />
      </span>
    );
  }
  const Icon = status === "differ" ? EqualNot : status === "review" ? BookOpenText : Equal;
  return (
    <span className="status-icon" data-status={status} aria-hidden="true">
      <Icon size={14} strokeWidth={2} />
    </span>
  );
}
