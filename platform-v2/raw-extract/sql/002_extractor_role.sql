-- RX-031 · 2026-12-07 · Neon project vt-raw-api (jolly-term-53386198), branch production (br-nameless-mode-bi31ltdw)
-- Role vt_extractor was created through the Neon API (access=read_only, schema raw), then:
grant usage on schema raw to vt_extractor;
grant select on raw.endpoints to vt_extractor;
grant select, insert on raw.responses, raw.errors to vt_extractor;
grant select, insert, update on raw.runs to vt_extractor;
grant usage on all sequences in schema raw to vt_extractor;
-- Result: the extractor can add replies/logs and update its own run rows. It cannot delete, truncate or alter anything.
-- The owner resets this role's password in the Neon console and stores the connection string ONLY in Apps Script Script Properties.
