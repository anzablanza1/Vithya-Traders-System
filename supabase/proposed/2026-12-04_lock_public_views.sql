-- PROPOSED — NOT APPLIED. Needs the owner's OK (request R107, 4 Dec 2026).
-- Problem (Supabase security advisor, 4 Dec 2026): 41 views in schema public run as their creator (SECURITY DEFINER behaviour)
-- and the public roles anon / authenticated hold SELECT, INSERT, UPDATE, DELETE on them. Anyone who has the project URL and the
-- public ("anon") key can therefore read — and for simple views even change — sales, customer, receivable, cost and stock data,
-- because the views skip the row-level security that protects the underlying tables.
-- Who uses the database today (edge logs, last 24 h on 4 Dec 2026): ONLY the service_role key (Apps Script + Hostinger FTP loader).
-- The service role bypasses row-level security, so nothing that runs today is affected by this change.
begin;
-- 1. every view in public runs with the rights of the person asking, not the creator
do $$ declare v record; begin
  for v in select table_name from information_schema.views where table_schema = 'public' loop
    execute format('alter view public.%I set (security_invoker = true)', v.table_name);
  end loop; end $$;
-- 2. the public key gets nothing in schema public (tables and views); new objects too
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
commit;
-- Check afterwards: Supabase → Advisors → Security should show no "Security Definer View" items,
-- and the nightly loads (erp_snapshot, stock_live, purchase_bill_data, sales) should keep their loaded_at dates moving.
-- Undo (only if something that used the public key breaks): grant select on <view> to anon; alter view <view> set (security_invoker = false);
