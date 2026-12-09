-- 006  Daily FTP vs API cross-check (decision O1, 2026-12-09). Read-only on both sides; results go to raw.crosscheck.
-- FTP side: foreign tables in schema ftp (postgres_fdw server ftp_supabase, Supabase role vt_ftp_reader, read-only).
-- API side: the latest complete API pull that covers the whole IST day.
-- Runs automatically from 04:00 IST (FTP files land ~02:30 IST) for the previous 7 IST days, once the previous night's
-- nightly stage has finished. Manual run:  select * from raw.crosscheck_day('2026-12-08');

create or replace function raw.num(t text) returns numeric language sql immutable as $$
  select case when btrim(t) ~ '^-?[0-9]+(\.[0-9]+)?([eE][-+]?[0-9]+)?$' then btrim(t)::numeric end;
$$;

create table if not exists raw.crosscheck (
  id          bigserial primary key,
  checked_at  timestamptz not null default now(),
  bill_day    date not null,              -- IST bill date
  doc_type    text not null,              -- 'sales' | 'purchase'  (Main branch 21024; FTP has no CRI data)
  api_pull_at timestamptz,                -- when the API pull used was fetched (null = no API pull covers the day)
  ftp_bills int, api_bills int, ftp_lines int, api_lines int,
  ftp_amount numeric, api_amount numeric,
  only_ftp    text[],                     -- bill numbers in FTP but not in the API pull
  only_api    text[],                     -- bill numbers in the API pull but not in FTP
  differ      jsonb,                      -- {bill: {ftp:[lines, amount], api:[lines, amount]}} for bills in both with different lines/amount
  result      text not null               -- 'match' | 'differ' | 'no api pull'
);
create index if not exists crosscheck_day_idx on raw.crosscheck (bill_day, doc_type, checked_at desc);

-- API pulls: pages of one request on one day form one pull
create or replace view raw.api_pulls as
select endpoint, branch_id,
       window_from::timestamptz as wf, window_to::timestamptz as wt,
       md5(endpoint || coalesce((request_params->'body') - 'offset', (request_params->'query') - 'offset')::text) as pull_key,
       (fetched_at at time zone 'Asia/Kolkata')::date as pulled_day,
       min(fetched_at) as pulled_at, count(*) as pages,
       max(total_count) as total_count, sum(row_count) as rows,
       bool_and(http_status = 200 and api_status = 'true') as all_ok,
       array_agg(id order by page_offset) as response_ids
  from raw.responses
 where endpoint in ('sales_item_register', 'purchase_item_register') and window_from is not null
 group by 1, 2, 3, 4, 5, 6;

create or replace function raw.crosscheck_day(d date) returns setof raw.crosscheck language plpgsql as $$
declare
  day_start timestamptz := d::timestamp at time zone 'Asia/Kolkata';
  day_end   timestamptz := (d + 1)::timestamp at time zone 'Asia/Kolkata' - interval '1 second';
  ddmmyyyy  text := to_char(d, 'DD/MM/YYYY');
  p record; rid bigint;
begin
  foreach rid in array array[1, 2] loop   -- 1 = sales, 2 = purchase
    select * into p from raw.api_pulls
     where endpoint = case rid when 1 then 'sales_item_register' else 'purchase_item_register' end
       and branch_id = '21024' and all_ok and rows >= coalesce(total_count, 0)
       and wf <= day_start and wt >= day_end
     order by pulled_at desc limit 1;

    if not found then
      return query insert into raw.crosscheck(bill_day, doc_type, result)
        values (d, case rid when 1 then 'sales' else 'purchase' end, 'no api pull') returning *;
      continue;
    end if;

    return query
    with api as (
      select case rid when 1 then e->>'salesNo' else e->>'voucherNo' end as bill,
             round(raw.num(case rid when 1 then e->>'netAmount' else e->>'totalAmount' end), 2) as amt
        from raw.responses x,
             jsonb_array_elements(case rid when 1 then x.body::jsonb->'response'->'salesItemRegisterData'
                                           else x.body::jsonb->'response'->'items' end) e
       where x.id = any(p.response_ids)
         and case rid when 1 then ((e->>'salesDate')::timestamptz at time zone 'Asia/Kolkata')::date = d
                  else e->>'billDate' = ddmmyyyy end
    ),
    ftp as (
      select voucher_no as bill, round(raw.num(net_amount), 2) as amt from ftp.sales_data where rid = 1 and date = ddmmyyyy
      union all
      select voucher_no, round(raw.num(total_amount), 2) from ftp.purchase_bill_data where rid = 2 and bill_date = ddmmyyyy
    ),
    a as (select bill, count(*) n, sum(amt) s from api group by bill),
    f as (select bill, count(*) n, sum(amt) s from ftp group by bill),
    j as (select coalesce(a.bill, f.bill) bill, a.n an, a.s asum, f.n fn, f.s fsum from a full join f using (bill))
    insert into raw.crosscheck(bill_day, doc_type, api_pull_at, ftp_bills, api_bills, ftp_lines, api_lines, ftp_amount, api_amount,
                               only_ftp, only_api, differ, result)
    select d, case rid when 1 then 'sales' else 'purchase' end, p.pulled_at,
           count(fn)::int, count(an)::int, coalesce(sum(fn), 0)::int, coalesce(sum(an), 0)::int, sum(fsum), sum(asum),
           array_remove(array_agg(case when an is null then bill end order by bill), null),
           array_remove(array_agg(case when fn is null then bill end order by bill), null),
           coalesce(jsonb_object_agg(bill, jsonb_build_object('ftp', jsonb_build_array(fn, fsum), 'api', jsonb_build_array(an, asum)))
                      filter (where an is not null and fn is not null and (an <> fn or abs(asum - fsum) > 1)), '{}'::jsonb),
           case when count(*) filter (where an is null or fn is null or an <> fn or abs(asum - fsum) > 1) = 0 then 'match' else 'differ' end
      from j
    returning *;
  end loop;
end $$;

-- Scheduler: add the morning cross-check to raw.enqueue_scheduled()
create or replace function raw.enqueue_scheduled() returns text language plpgsql as $$
declare
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
  d date := now_ist::date;
  y date := d - 1;
  n int; k int; out text := '';
begin
  if coalesce((select value from secure.settings where key = 'DAILY_SYNC'), '0') <> '1' then return 'daily sync off'; end if;

  -- morning cross-check (from 04:00 IST) of the last 7 IST days, after last night's nightly stage finished
  if now_ist::time >= time '04:00'
     and not exists (select 1 from raw.schedule_log where day = d and kind = 'crosscheck')
     and exists (select 1 from raw.schedule_log where day = y and kind = 'nightly')
     and not exists (select 1 from raw.queue where stage = 'nightly-' || to_char(y, 'YYYYMMDD') and status = 'pending') then
    begin
      for k in 1..7 loop perform raw.crosscheck_day(d - k); end loop;
      insert into raw.schedule_log(day, kind, stage, items) values (d, 'crosscheck', 'crosscheck-' || to_char(d, 'YYYYMMDD'), 14);
      out := 'crosscheck done; ';
    exception when others then
      out := 'crosscheck failed: ' || sqlerrm || '; ';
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
