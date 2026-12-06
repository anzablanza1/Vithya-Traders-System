-- Vithya Traders V2 — raw Vasy API store (Neon project vt-raw-api, database neondb)
-- RX-030 · 2026-12-07 · codename Noyyal
-- Purpose: keep every Vasy API reply EXACTLY as received (lossless), plus the facts
-- needed to prove completeness. No business logic, no transformation.
-- One row in raw.responses = one HTTP call (one page). The body is stored as text
-- (byte-for-byte), compressed by Postgres (lz4). JSON is read through views later.

create schema if not exists raw;

-- 1. Endpoint registry: the ONLY calls the extractor may make (read-only allow-list).
create table if not exists raw.endpoints (
  endpoint        text primary key,              -- short name, e.g. 'sales_item_register'
  method          text not null check (method in ('GET','POST')),
  path            text not null,                 -- e.g. '/api/v1/report/sales-item-register/invoice'
  param_style     text,                          -- 'query' | 'json_body'
  param_template  jsonb not null default '{}'::jsonb, -- fixed params; {branch},{from},{to},{limit},{offset} are filled per call
  list_key        text,                          -- path to the list inside "response", e.g. 'salesItemRegisterData'
  total_key       text,                          -- e.g. 'totalCount'
  page_size       int,
  min_gap_ms      int not null default 20000,
  read_only       boolean not null default true check (read_only),  -- write endpoints can never be registered
  enabled         boolean not null default false,
  depends_on      text,                          -- e.g. 'branch' for per-branch calls
  source_ref      text,                          -- V1 file or docs slug the contract came from
  notes           text,
  created_at      timestamptz not null default now()
);

-- 2. Runs: one row per extractor execution.
create table if not exists raw.runs (
  run_id       uuid primary key,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  runner       text,                -- e.g. 'apps-script:VT Raw Extract'
  stage        text,                -- 'stage1-sample', 'stage2-masters', ...
  status       text not null default 'running' check (status in ('running','completed','stopped','failed')),
  calls        int not null default 0,
  notes        text
);

-- 3. Responses: every call, success or not, stored before any checkpoint moves.
create table if not exists raw.responses (
  id             bigint generated always as identity primary key,
  run_id         uuid not null references raw.runs(run_id),
  endpoint       text not null references raw.endpoints(endpoint),
  branch_id      text,
  window_from    text,                -- exactly as sent (ISO UTC string) or null
  window_to      text,
  page_offset    int,
  page_limit     int,
  request_params jsonb not null,      -- sanitised: never contains the token
  request_key    text not null,       -- sha256 of method+path+params: same request = same key
  attempt        int not null default 1,
  http_status    int not null,
  api_status     text,                -- body.status as text ('true'/'false'/null)
  api_code       text,
  api_message    text,
  total_count    bigint,              -- body.response.<total_key> if present
  row_count      int,                 -- length of the list if present
  body           text compression lz4,-- the reply, byte-for-byte
  body_sha256    text not null,
  body_bytes     int not null,
  elapsed_ms     int,
  fetched_at     timestamptz not null default now(),
  unique (request_key, attempt)       -- retries are kept as new attempts, never overwritten
);
create index if not exists responses_endpoint_idx on raw.responses (endpoint, branch_id, window_from, page_offset);
create index if not exists responses_run_idx on raw.responses (run_id);

-- 4. Errors that happen outside an HTTP reply (timeouts, parse problems, budget stops).
create table if not exists raw.errors (
  id           bigint generated always as identity primary key,
  run_id       uuid references raw.runs(run_id),
  endpoint     text,
  request_params jsonb,
  stage        text,
  message      text not null,
  at           timestamptz not null default now()
);

comment on schema raw is 'V2 raw layer: Vasy API replies exactly as received. Read-only extraction. No transformation. RX-030.';
comment on table raw.responses is 'One row per Vasy API call. body = exact reply text (lz4-compressed). Never updated or deleted by the extractor.';

-- 5. Least-privilege role for the extractor (created separately via Neon; password set by the owner in the Neon console).
--    It can insert replies and logs, update its own run rows, and read the registry. It cannot delete or alter anything.
-- grant usage on schema raw to vt_extractor;
-- grant select on raw.endpoints to vt_extractor;
-- grant select, insert on raw.responses, raw.errors to vt_extractor;
-- grant select, insert, update on raw.runs to vt_extractor;
