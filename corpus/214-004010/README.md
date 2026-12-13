# Pilot corpus: X12 214, release 004010

Three public truckload shipment-status guides, normalized by hand into `schema/guide.schema.json`.

| File | Partner | Revision | Pages | Requirements |
|---|---|---|---|---|
| `guides/chr-214.json` | C.H. Robinson | 1.7 Final, 2022-09-13 | 32 | 45 |
| `guides/kbx-214.json` | KBX Technology Solutions | change log to 2023-11-09 | 30 | 43 |
| `guides/domtar-214.json` | Domtar Industries | 2008-09-24 | 23 | 30 |

The PDFs are not stored here. Each guide file records the source URL and the SHA-256 of the copy that was read.

## Scope

- The header segment `B10` and the header reference `L11` at 030.
- Every segment of the status loops 0200 and 0205 that a guide defines: `LX`, `AT7`, `MS1`, `MS2`, `L11` at 150, `K1`, `AT8`, with their elements.
- Not in the pilot: the envelope (`ISA`, `GS`, `GE`, `IEA`), `ST` and `SE`, the party loop 0100, `MAN` and `MS3`.

## Held-out guides

Three further public 214/004010 guides, normalized by hand in the same scope. They are kept out of `guides/` and out of extractor development, so that the evaluation measures how the extractor handles guides it was not written against.

| File | Partner | Revision | Pages | Requirements |
|---|---|---|---|---|
| `held-out/infor-nexus-214.json` | Infor Nexus | change log to 19.6, 2019-09-17 | 32 | 31 |
| `held-out/fca-us-214.json` | FCA US | STARS 214, 2023-03-16 | 294 | 48 |
| `held-out/aafes-214.json` | Army and Air Force Exchange Service | 214V4010, 2009-02-26 | 18 | 28 |

`edi evidence -pdfs pdfs corpus/214-004010/held-out/*.json` checks them the same way as the pilot guides. The FCA US server does not send its intermediate certificate, so `curl` fails with `unable to get local issuer certificate`; download that file with `curl -k` and rely on the SHA-256 check.

## Reproduce

From the repository root, with Go and `pdftotext` (poppler) installed:

```sh
go -C backend build -o ../edi ./cmd/edi
guides="corpus/214-004010/guides/chr-214.json corpus/214-004010/guides/kbx-214.json corpus/214-004010/guides/domtar-214.json"

# Download the PDFs from the URLs in the guide files into pdfs/<guide id>.pdf, then:
./edi evidence -pdfs pdfs $guides
./edi align $guides
./edi diff $guides

# Extract a guide from its PDF and compare the result with the hand-normalized record:
python3 -m extractor extract pdfs/chr-214.pdf --meta corpus/214-004010/guides/chr-214.json -o chr-214.json
python3 -m extractor evaluate chr-214.json corpus/214-004010/guides/chr-214.json
```

`evidence` verifies the SHA-256 and the page count of every PDF, then checks that every excerpt fragment occurs on the page it cites. `align` pairs the requirements of every two guides by structural key and lists those found in one guide only. `diff` compares each aligned pair in five categories (usage, codes, repetition, syntax rules, free-text conditions) and gives every finding with the pages of both PDFs; `-all` also lists matching pairs, `-json` writes the reports to a file and `-csv` writes the findings as a table. `extractor` recognises two common guide layouts, writes every value with its page and excerpt, and flags free-text notes it does not classify for review; `evaluate` reports recall, precision and per-field accuracy against the hand-normalized file. CI runs all of these in the `pilot` job and checks the extracted files against the schema and the PDFs.

