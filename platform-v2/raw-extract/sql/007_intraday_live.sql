-- 007  Intraday sync + near-live stock + price history (owner approved 2026-12-09 08:21 IST)
-- Queue priority, unchanged-reply dedupe support, intraday schedule, product-change feed, live.* tables.

-- ---------- queue priority (lower runs first) ----------
alter table raw.queue add column if not exists priority int not null default 100;
create index if not exists queue_pending_prio_idx on raw.queue (priority, id) where status = 'pending';
create or replace function raw.queue_priority() returns trigger language plpgsql as $$
begin
  if new.priority = 100 then
    if new.parent_id is not null then
      select priority into new.priority from raw.queue where id = new.parent_id;   -- next pages keep their parent's priority
    end if;
    if coalesce(new.priority, 100) = 100 then
      new.priority := case
        when new.stage like 'intraday-%'        then 10
        when new.stage like 'snapshot-%'        then 15
        when new.stage like 'product-changes-%' then 20
        when new.stage like 'nightly-%'         then 50
        when new.stage like 'weekly-%'          then 60
        else 100 end;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists queue_priority_trg on raw.queue;
create trigger queue_priority_trg before insert on raw.queue for each row execute function raw.queue_priority();

-- ---------- call clock (every Vasy call, stored or not) and unchanged-reply marker ----------
create table if not exists raw.call_clock (id int primary key default 1 check (id = 1), last_call timestamptz not null);
insert into raw.call_clock values (1, now()) on conflict (id) do nothing;
-- last_seen_at: set when the same request later returned an identical reply (body not stored again)
alter table raw.responses add column if not exists last_seen_at timestamptz;

-- ---------- intraday schedule ----------
-- Main every 15 min, CRI hourly, 08:30–21:30 IST. Today's sales / purchase / transfer lines + products edited today.
create or replace function raw.enqueue_intraday(ts timestamptz) returns int language plpgsql as $$
declare
  ist timestamp := ts at time zone 'Asia/Kolkata';
  d date := ist::date;
  st text := 'intraday-' || to_char(ist, 'YYYYMMDD-HH24MI');
  f_day text := (d - 1)::text || 'T18:30:00Z';         -- IST day start
  t_day text := d::text || 'T18:29:59Z';               -- IST day end
  br text; n int := 0;
begin
  foreach br in array case when extract(minute from ist) < 15 then array['21024', '31373'] else array['21024'] end loop
    n := n + raw.q(st, 'sales_item_register', 'POST', '/api/v1/report/sales-item-register/invoice', null,
                   raw.body_sales(f_day, t_day, br, 500), 'body', 'intraday sales lines today, branch ' || br);
    n := n + raw.q(st, 'purchase_item_register', 'POST', '/api/v1/report/purchase-item-register', null,
                   raw.body_purchase(f_day, t_day, br), 'body', 'intraday purchase lines today, branch ' || br);
    n := n + raw.q(st, 'stock_transfer_register', 'POST', '/api/v1/report/stock-transfer-item-register', null,
                   jsonb_build_object('limit', 500, 'offset', 0, 'status', '', 'fromDate', f_day, 'toDate', t_day, 'branchId', br,
                                      'toBranch', 0, 'fromBranch', 0, 'documentNumber', ''), 'body', 'intraday stock transfers today, branch ' || br);
  end loop;
  n := n + raw.q(st, 'products_inventory', 'GET', '/api/v1/product/products-inventory',
                 jsonb_build_object('limit', 1000, 'offset', 0, 'branchId', '21024', 'fromDate', f_day, 'toDate', t_day), null, 'query',
                 'intraday products edited today (price / name / category changes)');
  return n;
end $$;

-- ---------- live layer ----------
create schema if not exists live;
comment on schema live is 'Near-live views built from raw replies: product master (incl. sub-category), price history, stock now. Rebuildable from raw.';

create table if not exists live.product (
  product_id bigint primary key, variant_id bigint, item_code text, product_name text, product_type text,
  department text, category text, sub_category text, brand text, sub_brand text, hsn text, measurement text, tax_rate numeric,
  purchase_price numeric, landing_cost numeric, mrp numeric, selling_price numeric, margin numeric,
  vasy_updated_at timestamptz, fetched_at timestamptz, response_id bigint
);
create table if not exists live.price_history (
  product_id bigint, item_code text, purchase_price numeric, landing_cost numeric, mrp numeric, selling_price numeric,
  vasy_updated_at timestamptz, seen_at timestamptz, response_id bigint,
  primary key (product_id, seen_at)
);
create table if not exists live.stock_snapshot (
  branch_id text, product_id bigint, item_code text, qty numeric, as_of timestamptz, response_id bigint,
  primary key (branch_id, product_id)
);
create table if not exists live.stock_movement (
  branch_id text, doc_type text, doc_no text, line_no int, item_code text, qty_delta numeric, moved_at timestamptz, response_id bigint,
  primary key (branch_id, doc_type, doc_no, line_no)
);
create index if not exists stock_movement_item_idx on live.stock_movement (branch_id, item_code, moved_at);
create table if not exists live.refresh_state (name text primary key, last_response_id bigint not null default 0, refreshed_at timestamptz);
insert into live.refresh_state(name) values ('products'), ('snapshot'), ('movements') on conflict do nothing;

create or replace function live.refresh() returns text language plpgsql as $$
declare w bigint; mx bigint; out text := ''; n int;
begin
  select max(id) into mx from raw.responses;

  -- 1. product master + price history from product_details replies
  select last_response_id into w from live.refresh_state where name = 'products';
  with src as (
    select x.id rid, x.fetched_at, e
      from raw.responses x, jsonb_array_elements(x.body::jsonb->'response') e
     where x.endpoint = 'product_details' and x.http_status = 200 and x.api_status = 'true'
       and jsonb_typeof(x.body::jsonb->'response') = 'array' and x.id > w and x.id <= mx
  ), latest as (
    select distinct on ((e->>'productId')::bigint) (e->>'productId')::bigint pid, rid, fetched_at, e, e->'productVariantDetails'->0 v
      from src order by (e->>'productId')::bigint, rid desc
  ), up as (
    insert into live.product as p
    select pid, (v->>'productVariantId')::bigint, coalesce(v->>'itemCode', e->>'itemCode'), e->>'productName', e->>'productType',
           e->>'department', e->>'category', nullif(e->>'subCategory', ''), e->>'brand', nullif(e->>'subBrand', ''), e->>'hsnCode',
           v->>'measurement', raw.num(e->>'taxRate'),
           raw.num(v->>'purchasePrice'), raw.num(v->>'landingCost'), raw.num(v->>'mrp'), raw.num(v->>'sellingPrice'), raw.num(v->>'margin'),
           (e->>'updatedDate')::timestamptz, fetched_at, rid
      from latest
    on conflict (product_id) do update set variant_id = excluded.variant_id, item_code = excluded.item_code, product_name = excluded.product_name,
      product_type = excluded.product_type, department = excluded.department, category = excluded.category, sub_category = excluded.sub_category,
      brand = excluded.brand, sub_brand = excluded.sub_brand, hsn = excluded.hsn, measurement = excluded.measurement, tax_rate = excluded.tax_rate,
      purchase_price = excluded.purchase_price, landing_cost = excluded.landing_cost, mrp = excluded.mrp, selling_price = excluded.selling_price,
      margin = excluded.margin, vasy_updated_at = excluded.vasy_updated_at, fetched_at = excluded.fetched_at, response_id = excluded.response_id
      where p.response_id < excluded.response_id
    returning p.*
  )
  insert into live.price_history
  select u.product_id, u.item_code, u.purchase_price, u.landing_cost, u.mrp, u.selling_price, u.vasy_updated_at, u.fetched_at, u.response_id
    from up u
   where not exists (select 1 from live.price_history h
                      where h.product_id = u.product_id
                        and h.seen_at = (select max(seen_at) from live.price_history h2 where h2.product_id = u.product_id)
                        and h.purchase_price is not distinct from u.purchase_price and h.landing_cost is not distinct from u.landing_cost
                        and h.mrp is not distinct from u.mrp and h.selling_price is not distinct from u.selling_price)
  on conflict do nothing;
  get diagnostics n = row_count; out := out || 'price rows ' || n || '; ';
  update live.refresh_state set last_response_id = mx, refreshed_at = now() where name = 'products';

  -- 2. stock snapshot from full products_inventory pulls (no fromDate); each page's fetch time is its as-of time
  select last_response_id into w from live.refresh_state where name = 'snapshot';
  insert into live.stock_snapshot as s
  select distinct on (x.branch_id, (e->>'productId')::bigint) x.branch_id, (e->>'productId')::bigint, e->>'itemCode', raw.num(e->>'qty'), x.fetched_at, x.id
    from raw.responses x, jsonb_array_elements(x.body::jsonb->'response'->'items') e
   where x.endpoint = 'products_inventory' and x.http_status = 200 and x.api_status = 'true'
     and x.request_params->'query'->>'fromDate' is null and x.id > w and x.id <= mx
   order by x.branch_id, (e->>'productId')::bigint, x.id desc
  on conflict (branch_id, product_id) do update set item_code = excluded.item_code, qty = excluded.qty, as_of = excluded.as_of, response_id = excluded.response_id
     where s.response_id < excluded.response_id;
  get diagnostics n = row_count; out := out || 'snapshot rows ' || n || '; ';
  update live.refresh_state set last_response_id = mx, refreshed_at = now() where name = 'snapshot';

  -- 3. stock movements: sales (-), purchases (+ qty + free), transfers (- from, + to). A bill seen again replaces its lines.
  select last_response_id into w from live.refresh_state where name = 'movements';
  drop table if exists mv;
  create temp table mv on commit drop as
  select x.branch_id, 'sale'::text doc_type, e->>'salesNo' doc_no,
         (row_number() over (partition by x.id, e->>'salesNo' order by ord))::int line_no, e->>'itemCode' item_code,
         -raw.num(e->>'qty') qty_delta, (e->>'salesDate')::timestamptz moved_at, x.id rid
    from raw.responses x, jsonb_array_elements(x.body::jsonb->'response'->'salesItemRegisterData') with ordinality t(e, ord)
   where x.endpoint = 'sales_item_register' and x.http_status = 200 and x.api_status = 'true' and x.id > w and x.id <= mx
     and x.fetched_at > now() - interval '3 days' and x.window_from::timestamptz > now() - interval '10 days'
  union all
  select x.branch_id, 'purchase', e->>'voucherNo', (row_number() over (partition by x.id, e->>'voucherNo' order by ord))::int, e->>'itemCode',
         coalesce(raw.num(e->>'qty'), 0) + coalesce(raw.num(e->>'freeQty'), 0), to_date(e->>'billDate', 'DD/MM/YYYY')::timestamp at time zone 'Asia/Kolkata', x.id
    from raw.responses x, jsonb_array_elements(x.body::jsonb->'response'->'items') with ordinality t(e, ord)
   where x.endpoint = 'purchase_item_register' and x.http_status = 200 and x.api_status = 'true' and x.id > w and x.id <= mx
     and x.fetched_at > now() - interval '3 days' and x.window_from::timestamptz > now() - interval '10 days'
  union all
  select b.branch_id, 'transfer-' || b.dir, e->>'documentNumber', (row_number() over (partition by x.id, e->>'documentNumber' order by ord))::int, e->>'itemCode',
         case b.dir when 'out' then -raw.num(e->>'quantity') else raw.num(e->>'quantity') end,
         case b.dir when 'out' then (e->>'transferDate')::timestamptz else (e->>'transferInDate')::timestamptz end, x.id
    from raw.responses x, jsonb_array_elements(x.body::jsonb->'response'->'items') with ordinality t(e, ord),
         lateral (values ('out', case e->>'fromLocation' when 'Vithya Traders_Main branch' then '21024' when 'Vithya Traders-cri' then '31373' end),
                         ('in',  case e->>'toLocation'   when 'Vithya Traders_Main branch' then '21024' when 'Vithya Traders-cri' then '31373' end)) b(dir, branch_id)
   where x.endpoint = 'stock_transfer_register' and x.http_status = 200 and x.api_status = 'true' and x.id > w and x.id <= mx
     and x.fetched_at > now() - interval '3 days' and x.window_from::timestamptz > now() - interval '10 days' and b.branch_id is not null
     and (b.dir = 'out' or e->>'transferInDate' is not null);
  -- keep only the newest reply per document
  delete from mv m using (select branch_id, doc_type, doc_no, max(rid) rid from mv group by 1, 2, 3) k
   where m.branch_id = k.branch_id and m.doc_type = k.doc_type and m.doc_no = k.doc_no and m.rid < k.rid;
  delete from live.stock_movement s using (select distinct branch_id, doc_type, doc_no from mv) k
   where s.branch_id = k.branch_id and s.doc_type = k.doc_type and s.doc_no = k.doc_no;
  insert into live.stock_movement select branch_id, doc_type, doc_no, line_no, item_code, qty_delta, moved_at, rid from mv
    on conflict do nothing;
  get diagnostics n = row_count; out := out || 'movement rows ' || n;
  update live.refresh_state set last_response_id = mx, refreshed_at = now() where name = 'movements';
  delete from live.stock_movement where moved_at < now() - interval '10 days';
  return out;
end $$;

-- stock now = snapshot qty + movements after that product's snapshot time
create or replace view live.stock_now as
with seen as (
  select branch_id, max(coalesce(last_seen_at, fetched_at)) last_check
    from raw.responses where endpoint = 'sales_item_register' and fetched_at > now() - interval '1 day' group by branch_id
), mv as (
  select m.branch_id, m.item_code, s.product_id, sum(m.qty_delta) moved
    from live.stock_movement m join live.stock_snapshot s on s.branch_id = m.branch_id and s.item_code = m.item_code and m.moved_at > s.as_of
   group by 1, 2, 3
)
select s.branch_id, s.product_id, s.item_code, p.product_name, p.category, p.sub_category,
       s.qty as snapshot_qty, s.as_of as snapshot_at, coalesce(mv.moved, 0) as moved_since,
       s.qty + coalesce(mv.moved, 0) as qty_now,
       greatest(s.as_of, seen.last_check) as as_of
  from live.stock_snapshot s
  left join live.product p using (product_id)
  left join mv on mv.branch_id = s.branch_id and mv.product_id = s.product_id
  left join seen on seen.branch_id = s.branch_id;

-- ---------- products edited today -> fetch their details (sub-category, prices), 10 per call ----------
create or replace function raw.enqueue_product_changes() returns int language plpgsql as $$
declare st text := 'product-changes-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYYMMDD-HH24MI'); n int;
begin
  with changed as (
    select distinct on ((e->>'productId')::bigint) (e->>'productId')::bigint pid, (e->>'updatedDate')::timestamptz upd
      from raw.responses x, jsonb_array_elements(x.body::jsonb->'response'->'items') e
     where x.endpoint = 'products_inventory' and x.request_params->'query'->>'fromDate' is not null
       and x.http_status = 200 and coalesce(x.last_seen_at, x.fetched_at) > now() - interval '1 day'
     order by (e->>'productId')::bigint, x.id desc
  ), need as (
    select c.pid from changed c left join live.product p on p.product_id = c.pid
     where (p.fetched_at is null or p.fetched_at < c.upd)
       and not exists (select 1 from raw.queue q where q.endpoint = 'product_details' and q.status = 'pending'
                          and (',' || (q.query->>'productIds') || ',') like '%,' || c.pid || ',%')
  ), b as (select pid, (row_number() over (order by pid) - 1) / 10 g from need)
  insert into raw.queue(stage, endpoint, method, path, query, note)
  select st, 'product_details', 'GET', '/api/v1/product/details',
         jsonb_build_object('branchId', '21024', 'productIds', string_agg(pid::text, ',' order by pid)), 'details of products edited today'
    from b group by g;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- scheduler (called by every /tick) ----------
create table if not exists raw.intraday_log (slot timestamptz primary key, items int, queued_at timestamptz default now());

create or replace function raw.enqueue_scheduled() returns text language plpgsql as $$
declare
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
  d date := now_ist::date;
  y date := d - 1;
  v_slot timestamptz := date_trunc('hour', now()) + floor(extract(minute from now()) / 15) * interval '15 minutes';
  n int; k int; out text := '';
begin
  if coalesce((select value from secure.settings where key = 'DAILY_SYNC'), '0') <> '1' then return 'daily sync off'; end if;

  -- live layer refresh (cheap when nothing new)
  begin out := out || 'live: ' || live.refresh() || '; ';
  exception when others then out := out || 'live refresh failed: ' || sqlerrm || '; '; end;

  -- intraday: one slot per 15 min, 08:30-21:30 IST, skipped if the previous slot is still pending
  if coalesce((select value from secure.settings where key = 'INTRADAY_SYNC'), '1') = '1'
     and now_ist::time between time '08:30' and time '21:30'
     and not exists (select 1 from raw.intraday_log l where l.slot = v_slot)
     and not exists (select 1 from raw.queue where stage like 'intraday-%' and status = 'pending') then
    n := raw.enqueue_intraday(v_slot);
    insert into raw.intraday_log(slot, items) values (v_slot, n);
    out := out || 'intraday queued ' || n || '; ';
  end if;

  -- products edited today -> details
  begin n := raw.enqueue_product_changes(); if n > 0 then out := out || 'product-changes ' || n || '; '; end if;
  exception when others then out := out || 'product-changes failed: ' || sqlerrm || '; '; end;

  -- morning cross-check (from 04:00 IST) of the last 7 IST days, after last night's nightly stage finished
  if now_ist::time >= time '04:00'
     and not exists (select 1 from raw.schedule_log where day = d and kind = 'crosscheck')
     and exists (select 1 from raw.schedule_log where day = y and kind = 'nightly')
     and not exists (select 1 from raw.queue where stage = 'nightly-' || to_char(y, 'YYYYMMDD') and status = 'pending') then
    begin
      for k in 1..7 loop perform raw.crosscheck_day(d - k); end loop;
      insert into raw.schedule_log(day, kind, stage, items) values (d, 'crosscheck', 'crosscheck-' || to_char(d, 'YYYYMMDD'), 14);
      out := out || 'crosscheck done; ';
    exception when others then
      out := out || 'crosscheck failed: ' || sqlerrm || '; ';
    end;
  end if;

  if now_ist::time < time '23:00' then return out || 'before 23:00 IST'; end if;
  if exists (select 1 from raw.schedule_log where day = d and kind = 'nightly') then return out || 'already queued for ' || d; end if;
  n := raw.enqueue_nightly(d);
  insert into raw.schedule_log(day, kind, stage, items) values (d, 'nightly', 'nightly-' || to_char(d, 'YYYYMMDD'), n);
  if extract(isodow from d) = 7 then
    n := raw.enqueue_weekly(d);
    insert into raw.schedule_log(day, kind, stage, items) values (d, 'weekly', 'weekly-' || to_char(d, 'YYYYMMDD'), n);
  end if;
  return out || 'queued for ' || d;
end $$;
