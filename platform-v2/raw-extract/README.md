# Raw Vasy API extract (V2, codename Noyyal)

Read-only extraction of Vasy API data, stored exactly as received.

- Store: Neon Postgres project **vt-raw-api** (`jolly-term-53386198`, region aws-ap-southeast-1 Singapore, PG 18), database `neondb`, schema `raw`.
- Runner: a separate, standalone Apps Script project (to be created) using a NEW Vasy API token. No V1 project is touched.
- SQL: `sql/001_raw_schema.sql` (tables), `sql/002_extractor_role.sql` (least-privilege role).
- Secrets (Vasy token, Neon connection string) live only in that Apps Script project's Script Properties — never in Git or chat.

Plan and decisions: `docs/platform-v2/RAW_EXTRACTION_PLAN.md`.
