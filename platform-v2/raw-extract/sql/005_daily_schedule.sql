-- 005  Daily / weekly API sync schedule (decision O1, 2026-12-09: API primary, FTP as daily cross-check)
-- Read-only Vasy calls only: the function's allow-list still checks every queued call.
-- The Neon Function's /tick calls raw.enqueue_scheduled() every 5 minutes; it queues work once per IST day after 23:00 IST.
-- Switch off without redeploying:  update secure.settings set value='0' where key='DAILY_SYNC';

insert into secure.settings(key, value) values ('DAILY_SYNC', '1') on conflict (key) do nothing;

create table if not exists raw.schedule_log (
  day        date not null,          -- IST business day
  kind       text not null,          -- 'nightly' | 'weekly' | 'monthly'
  stage      text not null,
  items      int  not null,
  queued_at  timestamptz not null default now(),
  primary key (day, kind)
);

-- one queue item
create or replace function raw.q(p_stage text, p_endpoint text, p_method text, p_path text, p_query jsonb, p_body jsonb, p_paginate text, p_note text)
returns int language sql as $$
  insert into raw.queue(stage, endpoint, method, path, query, body, paginate, note)
  values (p_stage, p_endpoint, p_method, p_path, coalesce(p_query, '{}'::jsonb), p_body, p_paginate, p_note);
  select 1;
$$;

-- request bodies (same shapes as Stage 3, proven against Vasy)
create or replace function raw.body_sales(p_from text, p_to text, p_branch text, p_limit int)
returns jsonb language sql immutable as $$
  select jsonb_build_object('limit', p_limit, 'offset', 0, 'from_date', p_from, 'to_date', p_to, 'branch_list', p_branch);
$$;
create or replace function raw.body_purchase(p_from text, p_to text, p_branch text)
returns jsonb language sql immutable as $$
  select jsonb_build_object('dateFrom', p_from, 'dateTo', p_to, 'branchList', p_branch, 'categoryIds', '', 'subCategoryIds', '', 'brandIds', '',
    'subBrandIds', '', 'productIds', '', 'productType', '', 'departmentIds', '', 'contactId', '', 'createdByIds', '', 'shippingFromDate', '',
    'shippingToDate', '', 'dueFromDate', '', 'dueToDate', '', 'limit', 500, 'offset', 0);
$$;

-- Nightly: last 7 days of bills (catches edits), invoices changed in the last 2 days, transfers/production, current stock
create or replace function raw.enqueue_nightly(d date) returns int language plpgsql as $$
declare
  st text := 'nightly-' || to_char(d, 'YYYYMMDD');
  f_utc text := (d - 7)::text || 'T00:00:00Z';     -- whole UTC days, as in Stage 3
  t_utc text := d::text || 'T23:59:59Z';
  f_chg text := (d - 1)::text || 'T00:00:00Z';     -- change-date window, overlaps the previous night
  f_ist text := (d - 8)::text || 'T18:30:00Z';     -- IST-midnight windows for transfer / production reports
  t_ist text := d::text || 'T18:29:59Z';
  br text; n int := 0;
begin
  foreach br in array array['21024', '31373'] loop
    n := n + raw.q(st, 'sales_item_register', 'POST', '/api/v1/report/sales-item-register/invoice', null,
                   raw.body_sales(f_utc, t_utc, br, 500), 'body', 'nightly sales lines last 7 days, branch ' || br);
    n := n + raw.q(st, 'purchase_item_register', 'POST', '/api/v1/report/purchase-item-register', null,
                   raw.body_purchase(f_utc, t_utc, br), 'body', 'nightly purchase lines last 7 days, branch ' || br);
    n := n + raw.q(st, 'sales_list', 'POST', '/api/v1/sales/get-all-sales-orders', null,
                   raw.body_sales(f_chg, t_utc, br, 100), 'body', 'nightly invoices changed in last 2 days, branch ' || br);
    n := n + raw.q(st, 'stock_transfer_register', 'POST', '/api/v1/report/stock-transfer-item-register', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'status', '', 'fromDate', f_ist, 'toDate', t_ist, 'branchId', br,
                                      'toBranch', 0, 'fromBranch', 0, 'documentNumber', ''), 'body', 'nightly stock transfers last 7 days, branch ' || br);
    n := n + raw.q(st, 'consumption_production', 'POST', '/api/v1/report/consumption-production-report', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'dateFrom', f_ist, 'dateTo', t_ist, 'branchList', br, 'moduleName', jsonb_build_array('bom', 'mc'),
                                      'brandIds', '', 'recipeIds', '', 'productIds', '', 'categoryIds', '', 'subBrandIds', '', 'departmentIds', '', 'subCategoryIds', ''),
                   'body', 'nightly consumption-production last 7 days, branch ' || br);
    n := n + raw.q(st, 'products_inventory', 'GET', '/api/v1/product/products-inventory',
                   jsonb_build_object('limit', 1000, 'offset', 0, 'branchId', br), null, 'query', 'nightly stock snapshot, branch ' || br);
  end loop;
  return n;
end $$;

-- Weekly (Sunday night): last 60 days of bills again, plus masters
create or replace function raw.enqueue_weekly(d date) returns int language plpgsql as $$
declare
  st text := 'weekly-' || to_char(d, 'YYYYMMDD');
  f60 text := (d - 60)::text || 'T00:00:00Z';
  t_utc text := d::text || 'T23:59:59Z';
  fy_from text := (case when extract(month from d) >= 4 then make_date(extract(year from d)::int, 4, 1)
                        else make_date(extract(year from d)::int - 1, 4, 1) end - 1)::text || 'T18:30:00Z';
  t_ist text := d::text || 'T18:29:59Z';
  br text; ep text; n int := 0;
begin
  foreach br in array array['21024', '31373'] loop
    n := n + raw.q(st, 'sales_item_register', 'POST', '/api/v1/report/sales-item-register/invoice', null,
                   raw.body_sales(f60, t_utc, br, 500), 'body', 'weekly sales lines last 60 days, branch ' || br);
    n := n + raw.q(st, 'purchase_item_register', 'POST', '/api/v1/report/purchase-item-register', null,
                   raw.body_purchase(f60, t_utc, br), 'body', 'weekly purchase lines last 60 days, branch ' || br);
    n := n + raw.q(st, 'customers', 'GET', '/api/v1/customers', jsonb_build_object('limit', 50, 'offset', 0, 'branch_id', br), null, 'query', 'weekly master, branch ' || br);
    n := n + raw.q(st, 'suppliers', 'GET', '/api/v1/contact/suppliers', jsonb_build_object('limit', 100, 'offset', 0, 'branchId', br), null, 'query', 'weekly master, branch ' || br);
    n := n + raw.q(st, 'transporters', 'GET', '/api/v1/contact/transport', jsonb_build_object('limit', 50, 'offset', 0, 'branchId', br), null, 'query', 'weekly master, branch ' || br);
    n := n + raw.q(st, 'recipe', 'GET', '/api/v1/recipe', jsonb_build_object('branchId', br), null, null, 'weekly master, branch ' || br);
    n := n + raw.q(st, 'additional_charges', 'GET', '/api/v1/master/additional-charges', jsonb_build_object('branch_id', br), null, null, 'weekly master, branch ' || br);
    n := n + raw.q(st, 'stock_summary', 'POST', '/api/v1/report/stock-summary', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'fromDate', fy_from, 'toDate', t_ist, 'branchList', br,
                                      'brand', '', 'product', '', 'category', '', 'subBrandId', '', 'subCategoryId', ''), 'body', 'weekly stock summary FY to date, branch ' || br);
  end loop;
  n := n + raw.q(st, 'products', 'GET', '/api/v1/products', jsonb_build_object('limit', 100, 'offset', 0), null, 'query', 'weekly master');
  n := n + raw.q(st, 'category', 'GET', '/api/v1/category', jsonb_build_object('limit', 500, 'offset', 0), null, null, 'weekly master (Vasy returns all categories in one reply)');
  foreach ep in array array['branch', 'brand', 'department', 'tax', 'users'] loop
    n := n + raw.q(st, ep, 'GET', (select case ep when 'branch' then '/api/v1/branch' when 'brand' then '/api/v1/brand'
                                             when 'department' then '/api/v1/department' when 'tax' then '/api/v1/master/tax'
                                             else '/api/v1/user' end), null, null, null, 'weekly master');
  end loop;
  -- first Sunday of the month: the second product list as well
  if extract(day from d) <= 7 then
    n := n + raw.q(st, 'productlist', 'GET', '/api/v1/productlist', jsonb_build_object('limit', 100, 'offset', 0), null, 'query', 'monthly master (first Sunday)');
  end if;
  return n;
end $$;

-- Called by every /tick. Queues each IST day's work once, from 23:00 IST.
create or replace function raw.enqueue_scheduled() returns text language plpgsql as $$
declare
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
  d date := now_ist::date;
  n int;
begin
  if coalesce((select value from secure.settings where key = 'DAILY_SYNC'), '0') <> '1' then return 'daily sync off'; end if;
  if now_ist::time < time '23:00' then return 'before 23:00 IST'; end if;
  if exists (select 1 from raw.schedule_log where day = d and kind = 'nightly') then return 'already queued for ' || d; end if;
  n := raw.enqueue_nightly(d);
  insert into raw.schedule_log(day, kind, stage, items) values (d, 'nightly', 'nightly-' || to_char(d, 'YYYYMMDD'), n);
  if extract(isodow from d) = 7 then
    n := raw.enqueue_weekly(d);
    insert into raw.schedule_log(day, kind, stage, items) values (d, 'weekly', 'weekly-' || to_char(d, 'YYYYMMDD'), n);
  end if;
  return 'queued for ' || d;
end $$;
