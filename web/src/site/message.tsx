const ELEMENTS = [
  { id: "AT701", label: "Status", value: "X6", meaning: "En route" },
  { id: "AT702", label: "Reason", value: "NS", meaning: "Normal", rejected: true },
  { id: "AT703", value: "" },
  { id: "AT704", value: "" },
  { id: "AT705", label: "Date", value: "20170530", meaning: "30 May 2017" },
  { id: "AT706", label: "Time", value: "2210", meaning: "22:10" },
  { id: "AT707", label: "Time code", value: "LT", meaning: "Local time", rejected: true },
];

export function Message() {
  return (
    <figure className="message">
      <p className="message-raw" aria-label="AT7*X6*NS***20170530*2210*LT~, a shipment status segment as it is sent">
        <span className="message-tag">AT7</span>
        {ELEMENTS.map(({ id, value, rejected }) => (
          <span key={id} className="message-element" data-rejected={rejected || undefined}>
            <span className="message-sep">*</span>
            {value}
          </span>
        ))}
        <span className="message-sep">~</span>
      </p>
      <dl className="message-read">
        {ELEMENTS.filter(({ label }) => label).map(({ id, label, value, meaning, rejected }) => (
          <div key={id} data-rejected={rejected || undefined}>
            <dt>
              <code>{id}</code> {label}
            </dt>
            <dd>
              <code>{value}</code> {meaning}
            </dd>
          </div>
        ))}
      </dl>
      <figcaption className="message-verdicts">
        <p data-side="left">
          This status update is the example on page 26 of <strong>C.H. Robinson</strong>’s own guide.
        </p>
        <p data-side="right">
          <strong>Domtar</strong> lists neither <code>NS</code> nor <code>LT</code> in its code lists, so the same
          segment breaks its rules twice.
        </p>
      </figcaption>
    </figure>
  );
}
