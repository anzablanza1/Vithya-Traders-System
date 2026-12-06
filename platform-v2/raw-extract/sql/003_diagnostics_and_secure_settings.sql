-- RX-032/RX-033 · 2026-12-07
create table if not exists raw.diagnostics (id bigint generated always as identity primary key, at timestamptz not null default now(), kind text not null, result jsonb not null);

-- Private settings read only by the vtextract function (owner role). Not granted to anyone else.
create schema if not exists secure;
revoke all on schema secure from public;
create table if not exists secure.settings (key text primary key, value text not null, updated_at timestamptz not null default now());
revoke all on secure.settings from public;
-- Keys: RUN_KEY (random, guards the function URL; set by Claude), VASY_API_TOKEN (entered by the owner in the Neon SQL Editor).
-- Values are never committed to Git.
