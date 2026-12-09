-- 008  Live stock on the Stock Summary basis (owner confirmed 2026-12-09 10:17 IST: the Stock Summary figure,
--      = FTP rebuild in live.ledger_ftp_fy, is the stock that matches the shelf; the products-inventory stock list
--      double-counts last year's closing for most items).
-- Base  = Vasy stock_summary report, FY start .. today (opening + in - out), pulled nightly and at 13:00 / 17:00 IST.
-- Now   = base + sales / purchases / transfers from the 15-minute register pulls after the base was fetched.

create or replace function raw.fy_start_utc(d date) returns text language sql immutable as $$
  select ((case when extract(month from d) >= 4 then make_date(extract(year from d)::int, 4, 1)
                else make_date(extract(year from d)::int - 1, 4, 1) end) - 1)::text || 'T18:30:00Z';
$$;

create or replace function raw.body_stock_summary(d date, br text) returns jsonb language sql immutable as $$
  select jsonb_build_object('limit', 500, 'offset', 0, 'fromDate', raw.fy_start_utc(d), 'toDate', d::text || 'T18:29:59Z',
                            'branchList', br, 'brand', '', 'product', '', 'category', '', 'subBrandId', '', 'subCategoryId', '');
$$;

-- nightly: add the stock summary (both branches)
create or replace function raw.enqueue_nightly(d date) returns int language plpgsql as $$
declare
  st text := 'nightly-' || to_char(d, 'YYYYMMDD');
  f_utc text := (d - 7)::text || 'T00:00:00Z';
  t_utc text := d::text || 'T23:59:59Z';
  f_chg text := (d - 1)::text || 'T00:00:00Z';
  f_ist text := (d - 8)::text || 'T18:30:00Z';
  t_ist text := d::text || 'T18:29:59Z';
  br text; n int := 0;
begin
  foreach br in array array['21024', '31373'] loop
    n := n + raw.q(st, 'stock_summary', 'POST', '/api/v1/report/stock-summary', null, raw.body_stock_summary(d, br), 'body', 'nightly stock summary FY to date (live stock base), branch ' || br);
    n := n + raw.q(st, 'sales_item_register', 'POST', '/api/v1/report/sales-item-register/invoice', null, raw.body_sales(f_utc, t_utc, br, 500), 'body', 'nightly sales lines last 7 days, branch ' || br);
    n := n + raw.q(st, 'purchase_item_register', 'POST', '/api/v1/report/purchase-item-register', null, raw.body_purchase(f_utc, t_utc, br), 'body', 'nightly purchase lines last 7 days, branch ' || br);
    n := n + raw.q(st, 'sales_list', 'POST', '/api/v1/sales/get-all-sales-orders', null, raw.body_sales(f_chg, t_utc, br, 100), 'body', 'nightly invoices changed in last 2 days, branch ' || br);
    n := n + raw.q(st, 'stock_transfer_register', 'POST', '/api/v1/report/stock-transfer-item-register', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'status', '', 'fromDate', f_ist, 'toDate', t_ist, 'branchId', br, 'toBranch', 0, 'fromBranch', 0, 'documentNumber', ''),
                   'body', 'nightly stock transfers last 7 days, branch ' || br);
    n := n + raw.q(st, 'consumption_production', 'POST', '/api/v1/report/consumption-production-report', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'dateFrom', f_ist, 'dateTo', t_ist, 'branchList', br, 'moduleName', jsonb_build_array('bom', 'mc'),
                                      'brandIds', '', 'recipeIds', '', 'productIds', '', 'categoryIds', '', 'subBrandIds', '', 'departmentIds', '', 'subCategoryIds', ''),
                   'body', 'nightly consumption-production last 7 days, branch ' || br);
    n := n + raw.q(st, 'products_inventory', 'GET', '/api/v1/product/products-inventory', jsonb_build_object('limit', 1000, 'offset', 0, 'branchId', br), null, 'query',
                   'nightly stock list (batch stock, kept for comparison), branch ' || br);
  end loop;
  return n;
end $$;

-- intraday: add the stock summary at the 13:00 and 17:00 IST slots (catches adjustments made during the day)
create or replace function raw.enqueue_intraday(ts timestamptz) returns int language plpgsql as $$
declare
  ist timestamp := ts at time zone 'Asia/Kolkata';
  d date := ist::date;
  st text := 'intraday-' || to_char(ist, 'YYYYMMDD-HH24MI');
  f_day text := (d - 1)::text || 'T18:30:00Z';
  t_day text := d::text || 'T18:29:59Z';
  br text; n int := 0;
begin
  foreach br in array case when extract(minute from ist) < 15 then array['21024', '31373'] else array['21024'] end loop
    if extract(hour from ist) in (13, 17) and extract(minute from ist) < 15 then
      n := n + raw.q(st, 'stock_summary', 'POST', '/api/v1/report/stock-summary', null, raw.body_stock_summary(d, br), 'body', 'intraday stock summary (live stock base), branch ' || br);
    end if;
    n := n + raw.q(st, 'sales_item_register', 'POST', '/api/v1/report/sales-item-register/invoice', null, raw.body_sales(f_day, t_day, br, 500), 'body', 'intraday sales lines today, branch ' || br);
    n := n + raw.q(st, 'purchase_item_register', 'POST', '/api/v1/report/purchase-item-register', null, raw.body_purchase(f_day, t_day, br), 'body', 'intraday purchase lines today, branch ' || br);
    n := n + raw.q(st, 'stock_transfer_register', 'POST', '/api/v1/report/stock-transfer-item-register', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'status', '', 'fromDate', f_day, 'toDate', t_day, 'branchId', br, 'toBranch', 0, 'fromBranch', 0, 'documentNumber', ''),
                   'body', 'intraday stock transfers today, branch ' || br);
  end loop;
  n := n + raw.q(st, 'products_inventory', 'GET', '/api/v1/product/products-inventory',
                 jsonb_build_object('limit', 1000, 'offset', 0, 'branchId', '21024', 'fromDate', f_day, 'toDate', t_day), null, 'query',
                 'intraday products edited today (price / name / category changes)');
  return n;
end $$;

-- base table: latest Stock Summary line per branch and item for the current FY window
create table if not exists live.stock_base (
  branch_id text, item_code text, product_id bigint, variant_id bigint, product_name text,
  opening numeric, in_qty numeric, out_qty numeric, closing numeric, as_of timestamptz, window_from text, response_id bigint,
  primary key (branch_id, item_code)
);
insert into live.refresh_state(name) values ('stockbase') on conflict do nothing;

create or replace function live.refresh_stock_base() returns int language plpgsql as $$
declare w bigint; mx bigint; n int;
begin
  select max(id) into mx from raw.responses;
  select last_response_id into w from live.refresh_state where name = 'stockbase';
  insert into live.stock_base as b
  select distinct on (x.branch_id, e->>'itemCode') x.branch_id, e->>'itemCode', (e->>'productId')::bigint, (e->>'productVariantId')::bigint, e->>'productName',
         raw.num(e->>'openingStock'), raw.num(e->>'inQty'), raw.num(e->>'outQty'),
         raw.num(e->>'openingStock') + raw.num(e->>'inQty') - raw.num(e->>'outQty'), x.fetched_at, x.request_params->'body'->>'fromDate', x.id
    from raw.responses x cross join lateral jsonb_array_elements(x.body::jsonb->'response'->'items') e
   where x.endpoint = 'stock_summary' and x.http_status = 200 and x.api_status = 'true' and x.id > w and x.id <= mx
     and x.request_params->'body'->>'fromDate' = raw.fy_start_utc((now() at time zone 'Asia/Kolkata')::date)
     and (x.request_params->'body'->>'limit')::int >= 100
   order by x.branch_id, e->>'itemCode', x.id desc
  on conflict (branch_id, item_code) do update set product_id = excluded.product_id, variant_id = excluded.variant_id, product_name = excluded.product_name,
     opening = excluded.opening, in_qty = excluded.in_qty, out_qty = excluded.out_qty, closing = excluded.closing, as_of = excluded.as_of,
     window_from = excluded.window_from, response_id = excluded.response_id
   where b.response_id < excluded.response_id;
  get diagnostics n = row_count;
  update live.refresh_state set last_response_id = mx, refreshed_at = now() where name = 'stockbase';
  return n;
end $$;

-- stock now on the Stock Summary basis; the stock list figure is kept beside it for comparison
drop view if exists live.stock_compare_main;
drop view if exists live.stock_now;
create view live.stock_now as
with mv as (
  select b.branch_id, b.item_code, sum(m.qty_delta) moved
    from live.stock_base b join live.stock_movement m on m.branch_id = b.branch_id and m.item_code = b.item_code and m.moved_at > b.as_of
   group by 1, 2
), seen as (
  select branch_id, max(coalesce(last_seen_at, fetched_at)) last_check
    from raw.responses where endpoint = 'sales_item_register' and fetched_at > now() - interval '1 day' group by branch_id
), items as (
  select branch_id, item_code from live.stock_base
  union select branch_id, item_code from live.stock_snapshot
)
select i.branch_id, coalesce(b.product_id, s.product_id) product_id, i.item_code,
       coalesce(p.product_name, b.product_name) product_name, p.category, p.sub_category,
       coalesce(b.closing, 0) base_qty, b.as_of base_at, coalesce(mv.moved, 0) moved_since,
       coalesce(b.closing, 0) + coalesce(mv.moved, 0) qty_now,
       greatest(b.as_of, seen.last_check) as_of,
       s.qty stock_list_qty, s.as_of stock_list_at
  from items i
  left join live.stock_base b on b.branch_id = i.branch_id and b.item_code = i.item_code
  left join live.stock_snapshot s on s.branch_id = i.branch_id and s.item_code = i.item_code
  left join live.product p on p.product_id = coalesce(b.product_id, s.product_id)
  left join mv on mv.branch_id = i.branch_id and mv.item_code = i.item_code
  left join seen on seen.branch_id = i.branch_id;
comment on view live.stock_now is 'Live stock, Stock Summary basis (FY opening + in - out from Vasy stock_summary, plus register movements since). stock_list_qty = Vasy products-inventory batch stock, which double-counts last year''s closing for most items (finding 2026-12-09).';

-- live.refresh() (sql/007) also refreshes the stock base
do $$
declare def text := pg_get_functiondef('live.refresh()'::regprocedure);
begin
  if position('refresh_stock_base' in def) = 0 then
    execute replace(def, '  return out;' || chr(10) || 'end', '  out := out || ''; stock base '' || live.refresh_stock_base();' || chr(10) || '  return out;' || chr(10) || 'end');
  end if;
end $$;

-- first base now (priority 15), so today's live stock is right before the 13:00 slot
insert into raw.queue(stage, endpoint, method, path, query, body, paginate, note, priority)
select 'snapshot-summary-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYYMMDD-HH24MI'), 'stock_summary', 'POST', '/api/v1/report/stock-summary', '{}'::jsonb,
       raw.body_stock_summary((now() at time zone 'Asia/Kolkata')::date, br), 'body', 'first live stock base (Stock Summary FY to date), branch ' || br, 15
  from (values ('21024'), ('31373')) b(br);
