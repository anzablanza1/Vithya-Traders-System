// Vithya Traders V2 — raw Vasy API extractor (codename Noyyal) — Neon Function "vtextract"
// RX-032 v0.1: connectivity test only. Makes NO authenticated Vasy call and reads no token.
import { sql } from './db.js';

const VERSION = 'noyyal-0.1-ping';

async function ping() {
  const out = { version: VERSION, at: new Date().toISOString() };
  try { out.db = (await sql('select now()::text as db_now, current_user as db_user'))[0]; }
  catch (e) { out.db_error = String(e && e.message || e); }
  // Vasy reachability WITHOUT a token: a 403 here proves the network path works.
  const t0 = Date.now();
  try {
    const res = await fetch('https://api.vasyerp.com/api/v1/branch', { method: 'GET' });
    const txt = await res.text();
    out.vasy_no_token = { http: res.status, ms: Date.now() - t0, body_start: txt.slice(0, 160) };
  } catch (e) {
    out.vasy_no_token = { error: String(e && e.message || e), ms: Date.now() - t0 };
  }
  try { out.egress_ip = (await (await fetch('https://api.ipify.org?format=json')).json()).ip; }
  catch (e) { out.egress_ip = 'unknown'; }
  if (out.db) await sql('insert into raw.diagnostics(kind, result) values ($1, $2::jsonb)', ['ping', JSON.stringify(out)]);
  return out;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/ping') return Response.json(await ping());
    return new Response('VT raw extract (Noyyal) ' + VERSION, { status: 200 });
  },
};
