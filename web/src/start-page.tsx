import { useState } from "react";
import type { FormEvent } from "react";
import { useLoaderData, useNavigate, useRevalidator } from "react-router";
import { comparisonPath, importGuide, listGuides } from "./api";
import type { Side } from "./api";
import { Example } from "./example";
import { fieldName, GuideSlot, UPLOAD_FIELDS } from "./guide-slot";
import type { Choice } from "./guide-slot";

const SIDES: Side[] = ["left", "right"];

export const loadGuides = () => listGuides();

async function guideID(side: Side, choice: Choice, form: FormData): Promise<string> {
  if ("id" in choice) return choice.id;
  const upload = new FormData();
  upload.set("file", choice.file);
  for (const field of UPLOAD_FIELDS) upload.set(field, form.get(fieldName(side, field)) ?? "");
  return (await importGuide(upload)).guide.id;
}

export function StartPage() {
  const guides = useLoaderData<typeof loadGuides>();
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  const [choices, setChoices] = useState<Partial<Record<Side, Choice>>>({});
  const [problems, setProblems] = useState<Partial<Record<Side, string>>>({});
  const [reading, setReading] = useState(false);
  const { left, right } = choices;

  const choose = (side: Side, choice: Choice | undefined) => {
    setChoices((all) => ({ ...all, [side]: choice }));
    setProblems((all) => ({ ...all, [side]: undefined }));
  };

  const compare = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!left || !right) return;
    const form = new FormData(event.currentTarget);
    setReading(true);
    const results = await Promise.allSettled([guideID("left", left, form), guideID("right", right, form)]);
    setReading(false);
    const [leftID, rightID] = results.map((r) => (r.status === "fulfilled" ? r.value : undefined));
    if (leftID && rightID && leftID !== rightID) {
      await navigate(comparisonPath(leftID, rightID));
      return;
    }
    results.forEach((result, i) => {
      const side = SIDES[i]!;
      if (result.status === "fulfilled") choose(side, { id: result.value });
      else setProblems((all) => ({ ...all, [side]: `This guide could not be read: ${result.reason.message}.` }));
    });
    if (leftID && leftID === rightID) {
      choose("right", undefined);
      setProblems({ right: "Both PDFs are the same guide. Choose another one here." });
    }
    await revalidate();
  };

  return (
    <div className="start">
      <section className="intro">
        <div>
          <h1>One message, two partners, different rules</h1>
          <p>
            Trucking companies report shipments in a standard format, X12 EDI. Every partner then publishes a PDF guide
            with rules of its own, and a message that one accepts can be rejected by the next. Choose two guides to see
            each field where they disagree, with the page that says so.
          </p>
        </div>
        <Example />
      </section>
      <form onSubmit={compare}>
        <div className="slots">
          {SIDES.map((side) => (
            <GuideSlot
              key={side}
              side={side}
              guides={guides}
              choice={choices[side]}
              taken={choices[side === "left" ? "right" : "left"]}
              problem={problems[side]}
              onChoose={(choice) => choose(side, choice)}
              onProblem={(problem) => setProblems((all) => ({ ...all, [side]: problem }))}
            />
          ))}
        </div>
        <div className="action">
          <button type="submit" className="primary" disabled={!left || !right || reading}>
            {reading ? "Reading the guides" : "Show where they disagree"}
          </button>
        </div>
      </form>
    </div>
  );
}
