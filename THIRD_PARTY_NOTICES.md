# Third-party notices

EDI-identifier is released under the MIT License (`LICENSE`). It uses the following third-party software, each under its own licence.

| Component | Used for | Licence |
|---|---|---|
| Go toolchain and standard library | Backend, command line | BSD-3-Clause |
| Gin, go-playground/validator, pgx | REST API, request validation, PostgreSQL access | MIT |
| PostgreSQL (`postgres` image) | Guide store | PostgreSQL License |
| Python and its standard library (`python` image) | Extraction service | PSF-2.0 |
| Poppler `pdftotext` (`poppler-utils`) | Text layer of the PDFs | GPL-2.0 or GPL-3.0; run as a separate program, not linked |
| React, React DOM, React Router | Web viewer | MIT |
| PDF.js (`pdfjs-dist`) | Source pages in the viewer | Apache-2.0 |
| Lucide (`lucide-react`) | Icons | ISC |
| Inter, Overpass, Overpass Mono (Fontsource) | Typography | SIL Open Font License 1.1 |
| TypeScript | Web viewer | Apache-2.0 |
| Vite, Vitest, Testing Library, jsdom, openapi-typescript | Build, tests and API types of the viewer | MIT |
| check-jsonschema, openapi-spec-validator | Contract checks in CI | Apache-2.0 |
| Graphviz | Architecture diagrams | EPL-1.0 |

## Implementation guides

The partner implementation guides are the copyright of their publishers. The repository does not contain their PDFs. It keeps the source URL, the SHA-256 of each PDF, page numbers and short excerpts as evidence, with the source cited. CI downloads the development guides from the publishers, or from the Web Archive when a publisher refuses the runner, and checks their SHA-256.
