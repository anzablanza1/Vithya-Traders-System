-- V2: read-only Supabase role for the Neon (vt-raw-api) daily FTP vs API cross-check.
-- Owner approved 2026-12-09. Applied 2026-12-09 by Claude via Supabase MCP. Password is set by the owner only.
create role vt_ftp_reader with login bypassrls nocreatedb nocreaterole noinherit connection limit 3;
alter role vt_ftp_reader set default_transaction_read_only = on;
alter role vt_ftp_reader set statement_timeout = '60s';
grant usage on schema public to vt_ftp_reader;
grant select on all tables in schema public to vt_ftp_reader;   -- existing tables only; new tables need an explicit grant
comment on role vt_ftp_reader is 'V2 (Neon vt-raw-api) daily FTP vs API cross-check. SELECT only, read-only transactions. Password set by owner.';

-- Owner step (Supabase > SQL Editor), choose your own strong password:
--   alter role vt_ftp_reader with password '<your password>';
-- To remove access later:
--   drop owned by vt_ftp_reader; drop role vt_ftp_reader;
