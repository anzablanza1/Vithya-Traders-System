-- 010_stock_summary_guard.sql
-- 9 Dec 2026. Vasy's stock_summary API ignores the fromDate/toDate we send and returns
-- whatever period was last run on the Stock Summary screen in Vasy (shared state).
-- Seen live: identical requests returned this FY (10,826 items) at 11:40, the 2025-26
-- report (9,397) at 13:00 and the 2024-25 report (4,108) at 13:06, right after the owner
-- ran those reports in Vasy. A wrong-period reply must never become the live stock base.
--
-- Guard: every stock_summary reply is checked once and the verdict kept in
-- raw.stock_summary_check. Only replies that pass feed live.stock_base.
--   Main branch (21024): openingStock must equal the FY opening posted on 1 Apr (from FTP,
--     frozen in live.fy_opening) for >= 97% of items where either is non-zero.
--     Good replies score 99.6-100%; the 2025-26 reply scored 88%, the 2024-25 reply 5-9%.
--   Other branches (no FTP opening): totalCount must be within 3% of the last accepted
--     reply for that branch and FY window.

create table if not exists live.fy_opening (
  branch_id text not null,
  fy_start  date not null,
  item_code text not null,
  opening   numeric not null,
  primary key (branch_id, fy_start, item_code)
);

-- freeze this FY's opening for Main from FTP (type 'new' entries dated 1 Apr)
insert into live.fy_opening (branch_id, fy_start, item_code, opening)
select '21024', date '2026-04-01', item_code,
       sum(coalesce(raw.num(in_qty),0) - coalesce(raw.num(out_qty),0))
  from ftp.stock_adjustment_data
 where location ilike '%main%' and type = 'new'
   and to_date(stock_transaction_date, 'DD/MM/YYYY') = date '2026-04-01'
 group by item_code
on conflict (branch_id, fy_start, item_code) do update set opening = excluded.opening;

create table if not exists raw.stock_summary_check (
  response_id  bigint primary key,
  branch_id    text,
  total_count  bigint,
  items        int,
  compared     int,
  matched      int,
  ok           boolean not null,
  reason       text,
  checked_at   timestamptz default now()
);

create or replace function raw.check_stock_summary(p_id bigint)
returns boolean language plpgsql as $$
declare x record; v_fy date; v_items int; v_cmp int; v_match int; v_prev bigint; v_ok boolean; v_reason text;
begin
  select id, branch_id, total_count, body, request_params into x from raw.responses where id = p_id;
  v_fy := (((x.request_params->'body'->>'fromDate')::timestamptz) at time zone 'Asia/Kolkata')::date;
  select count(*),
         count(*) filter (where raw.num(e->>'openingStock') <> 0 or coalesce(o.opening,0) <> 0),
         count(*) filter (where (raw.num(e->>'openingStock') <> 0 or coalesce(o.opening,0) <> 0)
                            and abs(raw.num(e->>'openingStock') - coalesce(o.opening,0)) < 0.01)
    into v_items, v_cmp, v_match
    from jsonb_array_elements(x.body::jsonb->'response'->'items') e
    left join live.fy_opening o on o.branch_id = x.branch_id and o.fy_start = v_fy and o.item_code = e->>'itemCode';

  if exists (select 1 from live.fy_opening where branch_id = x.branch_id and fy_start = v_fy) and v_cmp >= 20 then
    v_ok := v_match::numeric / v_cmp >= 0.97;
    v_reason := format('opening match %s/%s', v_match, v_cmp);
  else
    select c.total_count into v_prev from raw.stock_summary_check c
     where c.branch_id = x.branch_id and c.ok and c.response_id < p_id
     order by c.response_id desc limit 1;
    v_ok := v_prev is null or abs(x.total_count - v_prev) <= 0.03 * v_prev;
    v_reason := format('totalCount %s vs last accepted %s', x.total_count, coalesce(v_prev::text,'none'));
  end if;

  if coalesce(v_items, 0) = 0 then v_ok := false; v_reason := 'no items'; end if;
  insert into raw.stock_summary_check (response_id, branch_id, total_count, items, compared, matched, ok, reason)
  values (p_id, x.branch_id, x.total_count, v_items, v_cmp, v_match, coalesce(v_ok, false), v_reason)
  on conflict (response_id) do update set ok = excluded.ok, reason = excluded.reason, checked_at = now();
  return v_ok;
end $$;

create or replace function live.refresh_stock_base()
returns integer language plpgsql as $$
declare w bigint; mx bigint; n int; r record;
begin
  select max(id) into mx from raw.responses;
  select last_response_id into w from live.refresh_state where name = 'stockbase';
  -- judge each new reply once, oldest first
  for r in select x.id from raw.responses x
            where x.endpoint = 'stock_summary' and x.http_status = 200 and x.api_status = 'true'
              and x.id > w and x.id <= mx
              and not exists (select 1 from raw.stock_summary_check c where c.response_id = x.id)
            order by x.id loop
    perform raw.check_stock_summary(r.id);
  end loop;
  insert into live.stock_base as b
  select distinct on (x.branch_id, e->>'itemCode') x.branch_id, e->>'itemCode', (e->>'productId')::bigint, (e->>'productVariantId')::bigint, e->>'productName',
         raw.num(e->>'openingStock'), raw.num(e->>'inQty'), raw.num(e->>'outQty'),
         raw.num(e->>'openingStock') + raw.num(e->>'inQty') - raw.num(e->>'outQty'), x.fetched_at, x.request_params->'body'->>'fromDate', x.id
    from raw.responses x
    join raw.stock_summary_check c on c.response_id = x.id and c.ok
    cross join lateral jsonb_array_elements(x.body::jsonb->'response'->'items') e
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

-- one-off repair on 9 Dec 2026: drop the base rows that came from wrong-period replies,
-- then rebuild from every accepted reply
--   delete from live.stock_base;
--   update live.refresh_state set last_response_id = 0 where name = 'stockbase';
--   select live.refresh_stock_base();
