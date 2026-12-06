CREATE TABLE IF NOT EXISTS guides (
    id              text PRIMARY KEY,
    partner         text NOT NULL,
    partner_role    text NOT NULL CHECK (partner_role IN ('shipper', '3pl', 'carrier', 'other')),
    transaction_set text NOT NULL CHECK (transaction_set ~ '^[0-9]{3}$'),
    x12_version     text NOT NULL CHECK (x12_version ~ '^[0-9]{6}$')
);

CREATE TABLE IF NOT EXISTS guide_versions (
    id            text PRIMARY KEY,
    guide_id      text NOT NULL REFERENCES guides (id),
    number        integer NOT NULL CHECK (number > 0),
    revision      text NOT NULL,
    revision_date date,
    source_url    text NOT NULL,
    sha256        text NOT NULL UNIQUE CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    pages         integer NOT NULL CHECK (pages > 0),
    requirements  jsonb NOT NULL,
    imported_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (guide_id, number)
);
