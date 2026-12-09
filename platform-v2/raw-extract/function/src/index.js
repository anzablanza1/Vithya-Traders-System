// Vithya Traders V2 — raw Vasy API extractor (codename Noyyal) — Neon Function "vtextract"
// v0.7: /refresh-stock?key=<STOCK_REFRESH_KEY> starts an on-demand Stock Summary pull (sql/009); that key can do nothing else.
// v0.6: one priority-ordered worker for the scheduler, shared call clock, identical replies not stored twice (sql/007).
// v0.5: nightly/weekly sync queued by raw.enqueue_scheduled() (sql/005). v0.3 (RX-035): queue runner. Read-only. Stores every Vasy reply byte-for-byte in raw.responses.
// Routes (all except "/" need ?key=<RUN_KEY>):
//   /ping              connectivity test, no token
//   /docs              copy Vasy's public API docs into raw.api_docs
//   /run?stage=<name>  process raw.queue items of that stage (responds at once, works up to ~12.5 min)
//   /status            queue + run counts
import { createHash, randomUUID } from 'node:crypto';
import { waitUntil } from '@neon/functions';
import { sql } from './db.js';

const VERSION = 'noyyal-0.7-stock-refresh';
const VASY_BASE = 'https://api.vasyerp.com';
const MIN_GAP_MS = 20000;            // >= 20 s between Vasy calls (proven safe pace in V1)
const RUN_BUDGET_MS = 12.5 * 60000;  // stop starting new calls after 12.5 min (hard limit 15 min)
const MAX_ATTEMPTS = 3;

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errText = (e) => String((e && e.message) || e);
// Neon's HTTP SQL text output returns booleans as 't'/'f'.
const isTrue = (v) => v === true || v === 't' || v === 'true';

async function setting(key) {
  const r = await sql('select value from secure.settings where key = $1', [key]);
  return r.length ? r[0].value : null;
}

// ---------- reply analysis (facts only, no transformation) ----------
function analyse(text) {
  const out = { api_status: null, api_code: null, api_message: null, total_count: null, row_count: null };
  let j;
  try { j = JSON.parse(text); } catch { return out; }
  if (j && typeof j === 'object' && !Array.isArray(j)) {
    if ('status' in j) out.api_status = String(j.status);
    if ('code' in j) out.api_code = String(j.code);
    if ('message' in j) out.api_message = String(j.message).slice(0, 500);
    const r = j.response;
    if (Array.isArray(r)) out.row_count = r.length;
    else if (r && typeof r === 'object') {
      for (const k of ['totalCount', 'total', 'totalRecords', 'count', 'recordsTotal']) {
        if (r[k] != null && !isNaN(Number(r[k]))) { out.total_count = Number(r[k]); break; }
      }
      for (const v of Object.values(r)) if (Array.isArray(v)) { out.row_count = v.length; break; }
    }
  } else if (Array.isArray(j)) out.row_count = j.length;
  return out;
}

// ---------- one Vasy call ----------
async function callVasy(item, token) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(item.query || {})) qs.append(k, String(v));
  const url = VASY_BASE + item.path + (qs.toString() ? '?' + qs.toString() : '');
  const headers = { 'api-token': token, Accept: 'application/json' };
  const init = { method: item.method, headers, signal: AbortSignal.timeout(120000) };
  if (item.method === 'POST') { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(item.body || {}); }
  const t0 = Date.now();
  const res = await fetch(url, init);
  const text = await res.text();
  return { http: res.status, text, ms: Date.now() - t0 };
}

async function msSinceLastCall() {
  // every Vasy call stamps raw.call_clock (also calls whose identical reply is not stored again)
  const r = await sql(`select (extract(epoch from (now() - greatest(
        (select last_call from raw.call_clock where id = 1),
        (select max(fetched_at) from raw.responses)))) * 1000)::bigint as ms`);
  return r[0].ms == null ? 999999 : Number(r[0].ms);
}
const stampCall = () => sql('update raw.call_clock set last_call = now() where id = 1');

// ---------- queue runner ----------
async function runStage(stage, runId, anyStage = false) {
  const started = Date.now();
  const token = await setting('VASY_API_TOKEN');
  let calls = 0, stopReason = 'queue empty';
  if (!token) stopReason = 'no VASY_API_TOKEN';
  if ((await setting('EXTRACT_PAUSED')) === '1') return finish(runId, 0, 'paused by EXTRACT_PAUSED', 'stopped');
  while (token) {
    if (Date.now() - started > RUN_BUDGET_MS) { stopReason = 'time budget reached'; break; }
    const next = await sql(
      `select q.id, q.stage, q.endpoint, q.method, q.path, q.query, q.body, q.attempts, q.paginate, e.path_pattern, e.method as reg_method, e.enabled, e.read_only
         from raw.queue q join raw.endpoints e using (endpoint)
        where q.status = 'pending' and ($2::boolean or q.stage = $1) order by q.priority, q.id limit 1`, [stage, anyStage]);
    if (!next.length) break;
    const it = next[0];
    it.query = typeof it.query === 'string' ? JSON.parse(it.query) : it.query;
    it.body = it.body == null ? null : (typeof it.body === 'string' ? JSON.parse(it.body) : it.body);
    it.attempts = Number(it.attempts);

    // allow-list: registered, enabled, read-only, same method, path matches the registered pattern
    const allowed = isTrue(it.enabled) && isTrue(it.read_only) && it.method === it.reg_method && new RegExp(it.path_pattern).test(it.path);
    if (!allowed) {
      await sql("update raw.queue set status='skipped', note=coalesce(note,'')||' [blocked by allow-list]', done_at=now() where id=$1", [it.id]);
      await sql('insert into raw.errors(run_id, endpoint, request_params, stage, message) values ($1,$2,$3::jsonb,$4,$5)',
        [runId, it.endpoint, JSON.stringify({ path: it.path, query: it.query, body: it.body }), stage, 'blocked by allow-list']);
      continue;
    }

    const wait = MIN_GAP_MS - (await msSinceLastCall());
    if (wait > 0) await sleep(wait);

    const params = { path: it.path, query: it.query, body: it.body };
    const reqKey = sha256(it.method + ' ' + it.path + ' ' + JSON.stringify(it.query) + ' ' + JSON.stringify(it.body));
    // attempt number is per identical request across ALL runs/queue items (same request may be queued again later)
    const prev = await sql('select coalesce(max(attempt), 0)::int as n from raw.responses where request_key = $1', [reqKey]);
    const attempt = Number(prev[0].n) + 1;
    const itemAttempt = it.attempts + 1;
    let r;
    try { r = await callVasy(it, token); await stampCall(); }
    catch (e) {
      await stampCall();
      await sql('insert into raw.errors(run_id, endpoint, request_params, stage, message) values ($1,$2,$3::jsonb,$4,$5)',
        [runId, it.endpoint, JSON.stringify(params), stage, 'fetch failed: ' + errText(e)]);
      await sql("update raw.queue set attempts=$2, status=case when $2 >= $3 then 'error' else 'pending' end where id=$1", [it.id, itemAttempt, MAX_ATTEMPTS]);
      calls++;
      continue;
    }
    calls++;
    const a = analyse(r.text);
    const bodySha = sha256(r.text);
    // identical reply to the last stored reply of the same request: do not store the body again, just mark it as seen
    if (r.http === 200 && a.api_status !== 'false') {
      const last = await sql('select id, body_sha256 from raw.responses where request_key = $1 order by id desc limit 1', [reqKey]);
      if (last.length && last[0].body_sha256 === bodySha) {
        await sql('update raw.responses set last_seen_at = now() where id = $1', [last[0].id]);
        await sql("update raw.queue set attempts=$2, last_http=$3, response_id=$4, status='done', done_at=now(), note=coalesce(note,'')||' [unchanged]' where id=$1",
          [it.id, itemAttempt, r.http, last[0].id]);
        if (it.paginate) await enqueueNextPage(it, a);
        await sql('update raw.runs set calls=$2 where run_id=$1', [runId, calls]);
        if ((await setting('EXTRACT_PAUSED')) === '1') { stopReason = 'paused by EXTRACT_PAUSED'; break; }
        continue;
      }
    }
    const ins = await sql(
      `insert into raw.responses (run_id, endpoint, branch_id, window_from, window_to, page_offset, page_limit, request_params, request_key, attempt,
                                  http_status, api_status, api_code, api_message, total_count, row_count, body, body_sha256, body_bytes, elapsed_ms)
       values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) returning id`,
      [runId, it.endpoint,
       pick(it, ['branch_id', 'branchId', 'branch_list', 'branchList']),
       pick(it, ['from_date', 'fromDate', 'dateFrom']), pick(it, ['to_date', 'toDate', 'dateTo']),
       num(pick(it, ['offset'])), num(pick(it, ['limit'])),
       JSON.stringify(params), reqKey, attempt, r.http, a.api_status, a.api_code, a.api_message, a.total_count, a.row_count,
       r.text /* stored exactly as received */, bodySha, Buffer.byteLength(r.text, 'utf8'), r.ms]);
    const respId = ins[0].id;

    if (r.http === 429) {
      await sql('update raw.queue set attempts=$2, last_http=$3, response_id=$4 where id=$1', [it.id, itemAttempt, r.http, respId]);
      stopReason = 'HTTP 429 from Vasy — stopped, will resume next run';
      break;
    }
    const ok = r.http === 200 && a.api_status !== 'false';
    // Vasy answers a rejected request with HTTP 200 + status:false (e.g. page limit too big): retrying the same request cannot help
    const status = ok ? 'done' : (itemAttempt >= MAX_ATTEMPTS || r.http === 200 || (r.http >= 400 && r.http < 500) ? 'error' : 'pending');
    await sql('update raw.queue set attempts=$2, last_http=$3, response_id=$4, status=$5, done_at=case when $5 in (\'done\',\'error\') then now() else null end where id=$1',
      [it.id, itemAttempt, r.http, respId, status]);
    if (ok && it.paginate) await enqueueNextPage(it, a);
    await sql('update raw.runs set calls=$2 where run_id=$1', [runId, calls]);
    if ((await setting('EXTRACT_PAUSED')) === '1') { stopReason = 'paused by EXTRACT_PAUSED'; break; }
  }
  await sql("update raw.runs set finished_at=now(), calls=$2, status=$3, notes=$4 where run_id=$1",
    [runId, calls, stopReason.startsWith('HTTP 429') || stopReason === 'time budget reached' ? 'stopped' : (token ? 'completed' : 'failed'), stopReason]);
}

function pick(it, keys) {
  for (const src of [it.query || {}, it.body || {}]) for (const k of keys) if (src[k] != null && src[k] !== '') return String(src[k]);
  return null;
}
function num(v) { return v == null || isNaN(Number(v)) ? null : Number(v); }


// ---------- paging: after a full page, queue the next offset (same stage, same request otherwise) ----------
async function enqueueNextPage(it, a) {
  const src = it.paginate === 'body' ? (it.body || {}) : (it.query || {});
  const limit = Number(src.limit), offset = Number(src.offset || 0);
  if (!limit || a.row_count == null || a.row_count < limit) return;          // short or empty page = last page
  const next = offset + limit;
  if (a.total_count != null && next >= a.total_count) return;               // Vasy's own total reached
  const q2 = it.paginate === 'query' ? { ...it.query, offset: next } : it.query;
  const b2 = it.paginate === 'body' ? { ...it.body, offset: next } : it.body;
  await sql(`insert into raw.queue(stage, endpoint, method, path, query, body, paginate, parent_id, note)
             select $1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8,'auto next page offset '||$9
             where not exists (select 1 from raw.queue where stage=$1 and endpoint=$2 and path=$4 and query=$5::jsonb and body is not distinct from $6::jsonb)`,
    [it.stage, it.endpoint, it.method, it.path, JSON.stringify(q2), b2 == null ? null : JSON.stringify(b2), it.paginate, it.id, String(next)]);
}

async function finish(runId, calls, note, status) {
  await sql('update raw.runs set finished_at=now(), calls=$2, status=$3, notes=$4 where run_id=$1', [runId, calls, status, note]);
}

// ---------- scheduled tick: pick the oldest stage with pending work; quiet 01:00-03:30 IST ----------
function inQuietWindowIST(d = new Date()) {
  const ist = new Date(d.getTime() + 330 * 60000);
  const m = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return m >= 60 && m < 210;
}
async function tick() {
  if (inQuietWindowIST()) return { skipped: 'quiet window 01:00-03:30 IST (V1 jobs share the token)' };
  if ((await setting('EXTRACT_PAUSED')) === '1') return { skipped: 'EXTRACT_PAUSED=1' };
  let schedule;
  try { schedule = (await sql('select raw.enqueue_scheduled() as r'))[0].r; }   // queues the nightly/weekly sync once per IST day after 23:00
  catch (e) { schedule = 'schedule error: ' + errText(e); }
  const s = await sql("select stage from raw.queue where status='pending' order by priority, id limit 1");
  if (!s.length) return { skipped: 'queue empty', schedule };
  return { schedule, ...(await startRun(s[0].stage, true)) };
}

async function startRun(stage, anyStage = false) {
  const busy = await sql("select run_id from raw.runs where status='running' and started_at > now() - interval '16 minutes' limit 1");
  if (busy.length) return { started: false, reason: 'another run is still active', run_id: busy[0].run_id };
  const runId = randomUUID();
  await sql("insert into raw.runs(run_id, runner, stage, status) values ($1,$2,$3,'running')", [runId, 'neon-function:vtextract ' + VERSION + (anyStage ? ' (queue by priority)' : ''), stage]);
  waitUntil(runStage(stage, runId, anyStage).catch(async (e) => {
    await sql("update raw.runs set finished_at=now(), status='failed', notes=$2 where run_id=$1", [runId, 'crash: ' + errText(e)]);
  }));
  return { started: true, run_id: runId, stage, version: VERSION };
}

async function status() {
  const q = await sql("select stage, status, count(*)::int n from raw.queue group by 1,2 order by 1,2");
  const runs = await sql("select run_id, stage, status, calls, started_at, finished_at, notes from raw.runs order by started_at desc limit 5");
  return { version: VERSION, queue: q, runs };
}

async function ping() {
  const out = { version: VERSION, at: new Date().toISOString() };
  out.db = (await sql('select now()::text as db_now, current_user as db_user'))[0];
  try {
    const res = await fetch(VASY_BASE + '/api/v1/branch');
    out.vasy_no_token = { http: res.status };
  } catch (e) { out.vasy_no_token = { error: errText(e) }; }
  await sql('insert into raw.diagnostics(kind, result) values ($1, $2::jsonb)', ['ping', JSON.stringify(out)]);
  return out;
}

async function copyDocs() {
  const base = 'https://docs.vasyerp.com';
  const idx = await fetch(base + '/llms.txt');
  const idxText = await idx.text();
  const up = 'insert into raw.api_docs(url, title, http_status, content) values ($1,$2,$3,$4) on conflict (url) do update set title=excluded.title, http_status=excluded.http_status, content=excluded.content, fetched_at=now()';
  await sql(up, [base + '/llms.txt', 'llms.txt', idx.status, idxText]);
  const links = [...idxText.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+\.md)\)/g)].map((m) => ({ title: m[1], url: m[2] }));
  let ok = 0, fail = 0;
  for (const l of links) {
    try { const r = await fetch(l.url); await sql(up, [l.url, l.title, r.status, await r.text()]); r.ok ? ok++ : fail++; } catch { fail++; }
    await sleep(300);
  }
  const out = { version: VERSION, links: links.length, ok, fail };
  await sql('insert into raw.diagnostics(kind, result) values ($1, $2::jsonb)', ['docs', JSON.stringify(out)]);
  return out;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('VT raw extract (Noyyal) ' + VERSION);
    if (url.pathname === '/tick' && request.method === 'POST') {
      if (!request.headers.get('x-neon-trigger-invocation-id')) return new Response('forbidden', { status: 403 });
      try { return Response.json(await tick()); } catch (e) { return Response.json({ error: errText(e) }, { status: 500 }); }
    }
    if (url.pathname === '/refresh-stock') {
      const k = await setting('STOCK_REFRESH_KEY');
      if (!k || url.searchParams.get('key') !== k) return new Response('forbidden', { status: 403 });
      try {
        const msg = (await sql('select raw.request_stock_refresh() as r'))[0].r;
        return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stock refresh</title>' +
          '<body style="font-family:system-ui;padding:2rem;font-size:1.2rem">' + msg.replace(/[<>&]/g, '') + '</body>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
      } catch (e) { return new Response('Could not start the refresh: ' + errText(e), { status: 500 }); }
    }
    const runKey = await setting('RUN_KEY');
    if (!runKey || url.searchParams.get('key') !== runKey) return new Response('forbidden', { status: 403 });
    try {
      if (url.pathname === '/ping') return Response.json(await ping());
      if (url.pathname === '/status') return Response.json(await status());
      if (url.pathname === '/run') {
        const stage = url.searchParams.get('stage');
        if (!stage || !/^[a-z0-9_-]{1,40}$/.test(stage)) return new Response('bad stage', { status: 400 });
        return Response.json(await startRun(stage));
      }
      if (url.pathname === '/docs') {
        waitUntil(copyDocs());
        return Response.json({ started: true, version: VERSION });
      }
      return new Response('not found', { status: 404 });
    } catch (e) {
      return Response.json({ version: VERSION, error: errText(e) }, { status: 500 });
    }
  },
};
