import { Form, useNavigation } from "react-router";
import type { ImportResult } from "./guides-page";

function Outcome({ result }: { result: ImportResult }) {
  if ("error" in result) {
    return (
      <p role="alert" className="notice error">
        The guide was not imported: {result.error}.
      </p>
    );
  }
  const { guide, number } = result.version;
  return (
    <p role="status" className="notice">
      {result.created ? "Imported" : "This PDF is already stored"} as {guide.partner}, version {number}.
    </p>
  );
}

export function ImportForm({ result }: { result: ImportResult | undefined }) {
  const importing = useNavigation().state === "submitting";
  const imported = result && "version" in result ? result.version.guide.id : undefined;
  return (
    <section>
      <h2>Import a guide</h2>
      <Form method="post" encType="multipart/form-data" key={imported} className="import">
        <label className="wide">
          PDF file
          <input type="file" name="file" accept="application/pdf" required />
        </label>
        <label>
          Partner
          <input name="partner" required />
        </label>
        <label>
          Partner role
          <select name="partner_role" defaultValue="shipper">
            <option value="shipper">Shipper</option>
            <option value="3pl">3PL</option>
            <option value="carrier">Carrier</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Transaction set
          <input name="transaction_set" defaultValue="214" pattern="[0-9]{3}" title="Three digits" required />
        </label>
        <label>
          X12 version
          <input name="version" defaultValue="004010" pattern="[0-9]{6}" title="Six digits" required />
        </label>
        <label>
          Revision
          <input name="revision" />
        </label>
        <label>
          Revision date
          <input type="date" name="revision_date" />
        </label>
        <label className="wide">
          Public link
          <input type="url" name="url" placeholder="https://" />
        </label>
        <button type="submit" disabled={importing}>
          {importing ? "Reading the PDF" : "Import guide"}
        </button>
        {result && !importing && <Outcome result={result} />}
      </Form>
    </section>
  );
}
