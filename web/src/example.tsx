const FIELDS = [
  { number: "01", label: "Status", value: "X6", meaning: "En route" },
  { number: "02", label: "Reason", value: "NS", meaning: "Normal", rejected: true },
  { number: "05", label: "Date", value: "20170530", meaning: "30 May 2017" },
  { number: "06", label: "Time", value: "2210", meaning: "22:10" },
  { number: "07", label: "Time code", value: "LT", meaning: "Local time", rejected: true },
];

export function Example() {
  return (
    <figure className="example">
      <p className="raw" aria-label="The message as it is sent">
        AT7*X6*<mark>NS</mark>***20170530*2210*<mark>LT</mark>~
      </p>
      <ol>
        {FIELDS.map(({ number, label, value, meaning, rejected }) => (
          <li key={number} className={rejected ? "box differ" : "box"}>
            <span className="number">{number}</span>
            <span className="label">{label}</span>
            <strong>{value}</strong>
            <span className="meaning">{meaning}</span>
          </li>
        ))}
      </ol>
      <figcaption>
        A status update from <b className="ink-left">C.H. Robinson</b>’s own guide, page 26. The code lists of{" "}
        <b className="ink-right">Domtar</b> contain neither NS nor LT, so the same message breaks its rules twice.
      </figcaption>
    </figure>
  );
}
