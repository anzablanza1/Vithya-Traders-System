# V2 Raw Vasy API Extraction — Recheck findings and plan

Date: 2026-12-06 | Branch: `v2-development` | Status: **PROPOSED — awaiting owner approval. No code written, no API calls made.**
Proposed codename: **Noyyal** (owner may change). Register prefix for this work: `RX-###`.

Reads with: `docs/V2_API_ARCHITECTURE_PROBE_2026-12-06.md` (scope and owner decisions), `docs/ERP_INTEGRATION.md`, `docs/platform-v2/PRINCIPLES.md`.

## 1. Scope (unchanged from the probe document)
- Read-only. Only GET calls and POST report/list calls that are documented as reads.
- Do not touch: Vasy data, the FTP → Hostinger → Supabase loader, production Supabase tables, the existing V1 Apps Script projects and their triggers.
- Output: one independent Google spreadsheet file per dataset (split by FY / branch when large) plus the complete original JSON response text, stored separately. Sheets are inspection views; the JSON files are the lossless source.
- No dedup, filtering, renaming, type coercion, joins or calculations.
- Date scope: FY25-26 and FY26-27 to the pull date; FY24-25 sales only. Current full snapshots of masters and stock. All branches.
- The final V2 database design stays OPEN (O1) until the extraction has been audited.

## 2. Recheck findings (2026-12-06)

### 2.1 Proven V1 callers recovered (source on this branch)
| Dataset | V1 file | Method + path | Body / query | List key | Page | Pace used in V1 |
|---|---|---|---|---|---|---|
| Sales item register | `apps-script/Salesitems.js`, `salesapibackfill.js`, `sales automation.js`, `FTPfailover.js` | POST `/api/v1/report/sales-item-register/invoice` | `branch_list, from_date, to_date, limit, offset` (snake_case) | `response.salesItemRegisterData`, `response.totalCount` | 500 | 20 s, backoff 45/90/150 s |
| Purchase item register | `apps-script/purchase register.js`, `purchaseprobe.js` | POST `/api/v1/report/purchase-item-register` | `dateFrom, dateTo, branchList:'', categoryIds…dueToDate:'', limit, offset` (camelCase) | `response.items`, `response.totalCount` | 500 | 30 s, backoff 60–300 s |
| Sales invoice list | `apps-script/SalesInvoiceSync.js`, `salesorderlist.js` | POST `/api/v1/sales/get-all-sales-orders` | `branch_list, from_date, to_date, limit, offset` | `response.salesDataListDTOList` | **100** (500 rejected) | 20 s |
| Products with inventory | `VasyApiPull.js`, `livestock.js` | GET `/api/v1/product/products-inventory` | `branchId, limit, offset[, fromDate, toDate]` | `response.items`, `response.totalCount` | 1000 | 13 s |
| Product details | `automation.js`, `cost pull.js` | GET `/api/v1/product/details` | `productIds` (max **10** per call), branch | — verify | 10 ids | 13 s |
| Branch list | `VasyApiPull.js` `discoverBranches()` | GET `/api/v1/branch` | — | `response[]` (`branchId`, `branchName`) | — | — |
| Tax master | `VasyApiPull.js` `vpTestConnection()` | GET `/api/v1/master/tax` | — | `response[]` | — | — |
| Customers | `customer master.js` | GET `/api/v1/customers` | `branch_id, limit, offset` | verify | ~50 | negotiated |
| Sales by id | `receipts link.js`, `receivables model.js` | GET `/api/v1/sales/{id}` | — | incl. `receipt[]` | 1 | ~4/min |

Common: base `https://api.vasyerp.com`, header `api-token`, token in Script Property `VASY_API_TOKEN`, `status:false` in a 200 reply is an error, dates ISO 8601 UTC.

### 2.2 Things that differ from older docs (resolved by reading source / public docs)
1. **Sales vs purchase body naming differs** — sales uses `branch_list/from_date/to_date`, purchase uses `branchList/dateFrom/dateTo`. Both proven.
2. **Purchase V1 sends `branchList: ''` (all branches) and 2015→2030 dates.** The nightly `refreshPurchaseRegister` re-pulls the full history when its cursor is 0. V2 will use explicit FY windows and record branch per row.
3. **Sales day windows:** the version verified "to the rupee" against the Vasy register is day-aligned `yyyy-MM-ddT00:00:00Z` → `yyyy-MM-ddT23:59:59Z` (`salesapibackfill.js`). `Salesitems.js` used `1st T00:00Z → next 1st T00:00Z`, which can overlap at month edges. V2 uses the verified pattern and tests the boundary.
4. **Date-filter meaning is not the same everywhere** (must be tested, not assumed):
   - Invoice list: `from_date` filters on when the record **changed** (`SalesInvoiceSync.js`: a 30-day pull returned 498 older invoices).
   - Products-inventory: `ERP_INTEGRATION.md` says period; `VasyApiPull.js`/`automation.js` say product **edit date**. Conflict → test.
   - Sales item register: behaves as sale-date period (matched the register by day). Confirm once.
5. **Public docs (docs.vasyerp.com/llms.txt) list 41 entries = 33 read + 8 write/verify**, matching the probe document. Order Status is a read (GET `/api/v1/sales/order-status/{salesId}?branch_id=`) but is meant for API-created orders — sample only.
6. **Rate limit per public docs is "more than 5 requests from one IP" → 429, retry after 60 s.** Apps Script calls leave from shared Google IPs, so our budget is shared with the live V1 jobs and possibly others. Conservative pacing (≥ 20 s) and backoff are mandatory.
7. **Live V1 load on the same token:** `pullStock` every 30 min (≈ 14 calls each), nightly chain 01:00–06:30 and 22:00–23:30 (`docs/ERP_INTEGRATION.md`, `apps-script/WHAT_IS_LIVE.txt`). `WHAT_IS_LIVE.txt` is undated → confirm with `whatIsLive()` before the first run.
8. **Second branch:** project memory records branch `31373` as the CRI entity; not in Git. Confirm with `/api/v1/branch`.
9. **Customers list bug:** the first ~600 records are unreachable through paging (learnings). Recovery path exists (`customer recovery backfill.js`, contact by id). Record, do not "fix" in this phase.
10. **V1 kept only selected columns** (sales 29 of ~53, purchase 43, products 22). V2 must store every field.

### 2.3 Technical risks for "lossless"
- `JSON.parse` loses integers above 2^53 and the null / missing / "" distinction once written to a cell → the raw response text file is the source of truth; sheet projection documents this.
- Sheets limits: 10M cells per file, 50,000 characters per cell → split files by FY/branch; long nested JSON in a cell gets a pointer to the raw file instead of being cut.
- Formula / date coercion in Sheets → write with the Sheets API `valueInputOption: RAW`, never `setValues`.
- Apps Script: ~30 min per manual run, shorter for triggers → resumable checkpoints after the raw file is saved.

## 3. Volume estimate (to be replaced by real counts in Stage 1)
| Group | Approx. calls | Notes |
|---|---|---|
| Masters (branch, dept, category, sub-cat, brand, sub-brand, tax, charges, users, country/state/city, transporters, suppliers, recipes) | 20–60 | some depend on parent IDs |
| Customers | ~40 | + paging-bug check |
| Products list / products-inventory / variant list / stock summary | 50–150 | per branch |
| Sales item register FY24-25…FY26-27 | ~600 | ~300k lines |
| Purchase register FY25-26…FY26-27 | ~60–100 | count first |
| Invoice list | ~450 | 100 per page |
| Stock transfer, consumption-production | small | probably empty |
| **Per-record lookups** (sales by id, product details, variant details, contact by id/mobile) | **1,400 – 40,000+** | **sample only until owner decides** |

Core extraction ≈ 1,300–1,500 calls ≈ 8–10 hours of API time at a safe pace, spread over several sessions.

## 4. Plan (each stage needs owner go-ahead before the next)

**Stage 0 — Set-up (owner + Claude, no API calls)**
- RX-001: new standalone Apps Script project "VT Raw Extract (Noyyal)" — separate from every V1 project.
- RX-002: Script Properties in that project only: `VASY_BASE_URL`, `VASY_API_TOKEN` (owner types it in; never in chat or Git), output Drive folder id.
- RX-003: one Drive folder `VT_V2_RAW` (owner-only), with sub-folders per dataset; a `CONTROL` spreadsheet (Registry, Queue, Run log, Completeness).
- RX-004: run the existing `whatIsLive()` in the V1 project (read-only) to confirm current triggers; pick our run windows away from them.

**Stage 1 — Discovery sample (≈ 40–60 calls, read-only)**
- RX-010: branch list → confirm all branch IDs.
- RX-011: one small call per endpoint (limit 1–5) for all 33 read entries: HTTP status, `status/message/code`, top-level keys, list key, `totalCount`, field names/types, empty vs error. Raw reply saved.
- RX-012: date-semantics tests (sales register day boundary; invoice list change-date; products-inventory date meaning; stock summary period) on tiny windows.
- RX-013: limits — product details batch size, customers page size, products page size.
- Output: `ENDPOINT_CATALOGUE` committed to Git (no data, no token) + a sample report for the owner.

**Stage 2 — Masters and snapshots (≈ 150–250 calls)**
- Full pull of every master list, customers, suppliers, products list, products-inventory, variant list, stock summary — per branch. One file per dataset.

**Stage 3 — Transaction registers (≈ 1,100–1,200 calls, resumable over several sessions)**
- Purchase register by FY and branch, sales item register by FY/month and branch, invoice list, stock transfer, consumption-production.
- Files split per FY (and per branch if needed). Page coverage checked: sum of rows = `totalCount` for every window.

**Stage 4 — Audit (no API calls)**
- Completeness report per dataset; field schema per dataset; independent comparison with FTP tables in Supabase (read-only queries) — findings only, nothing changed.

**Stage 5 — Owner decisions** on per-record lookups (sales by id for `receipt[]`, product details batch history) and on the V2 storage design (O1).

## 5. Extractor design (one engine, not 33 scripts)
- Endpoint registry (JSON in the CONTROL sheet): name, method, path, param template, list key, page size, dependency, enabled flag, allow-listed as read.
- Queue of work units: endpoint × branch × date window × offset.
- Per call: save raw response text to Drive **first** → then write the sheet projection → then checkpoint. Log run id, endpoint, branch, window, sanitised params, offset, HTTP code, row count, SHA-256 of the body, file id, status.
- Paging ends only when rows reached `totalCount` **and** an empty/short page is seen; any mismatch is logged as an error, never skipped.
- Pace ≥ 20 s between calls, 429 backoff 60/120/180/240/300 s, stop cleanly and resume later.
- Hard allow-list: the engine refuses any path not in the read list (no create/update/verify endpoints).
- Each dataset spreadsheet tabs: `RAW_DATA`, `RAW_RESPONSE_INDEX`, `FIELD_SCHEMA`, `PULL_LOG`, `ERROR_LOG`.

## 6. Owner decisions
Recorded 2026-12-06 (owner answers):
- **D-RX-A — DECIDED:** completely separate Apps Script project. Claude's recommendation, pending owner confirmation: ONE extractor project (bound to a CONTROL spreadsheet) that creates and writes all dataset spreadsheets — not one project per sheet, so pacing, queue, log and token live in one place.
- **D-RX-B — DECIDED:** a NEW Vasy API token for extraction only. Note: public docs say the 429 limit is per IP, so a new token gives separate revocation/audit but may not give separate rate budget — test in Stage 1.
- **D-RX-C — EXPLAINED, awaiting answer:** per-record lookups sampled only.
- **D-RX-D — OPEN:** separate project does NOT separate (a) the Vasy rate limit (shared on Vasy's side) or (b) the Google account's daily trigger-runtime quota (per account, shared with V1 jobs if the same Google account runs it). Options: run under a different Google account, or cap extractor runtime per day.
- **D-RX-E — OPEN (raised by owner):** Google Sheets is only the inspection view for this probe; the final V2 platform (fast app, not Sheets) is decided after data verification under O1. Pipeline stages kept separate: Extract → Raw store → Validate → Transform/staging → Core model → Serve (app). Owner asked whether something other than Sheets can hold the extraction: options are listed in the chat of 2026-12-06 and must be chosen before Stage 2.

Original decision list:
- D-RX-A: Run in a new standalone Apps Script project (recommended) — yes/no.
- D-RX-B: Token — reuse the current token, or ask Vasy for a separate read-only token for extraction.
- D-RX-C: Per-record lookups — sample only for now (recommended).
- D-RX-D: Run windows — daytime 07:00–21:30 between `pullStock` runs (recommended), or nights only.

## 7. Git recording
Code: `platform-v2/raw-extract/` (Apps Script source). Docs: this file, `ENDPOINT_CATALOGUE.md`, `RAW_EXTRACTION_LOG.md` (RX register, one line per run/decision). Commit after each stage; no data, tokens or response bodies in Git.

## 8. Owner request: freeze V1 and stop all V1 Vasy API calls (2026-12-06) — RECHECK
Owner statement: the only live dashboard is Purchase Intelligence V1.1, and it uses the purchase register from Supabase (FTP).

Verified from `purchase-v1.1-transition` source (`purchase-intelligence-v1.1/apps-script/`) and a read-only Supabase query:
- V1.1 makes **no direct Vasy API calls** (no `vasyerp` / `api-token` in its server or frontend).
- V1.1 reads four Supabase tables: `purchase_bill_data` (FTP — confirmed), `sku_master` (static, 8,208 rows), **`erp_snapshot`** and **`stock_live`**.
- `erp_snapshot` (14,240 rows, source API, last load 2026-12-06 03:04 IST) and `stock_live` (7,333 rows, source API, last load 2026-12-06 03:04 IST) are **filled by the V1 BI Apps Script API jobs** (`refreshErpSnapshot` + `pullStock` → sheets → pushed by `FTPfailover.js` at 03:00).
- `sales_invoice` (41,547 rows, last load 2026-12-06 04:30 IST) is API-only (`nightlyInvoiceSync`); invoices are not on FTP. Receivables views depend on it.

Consequence if every V1 API trigger is stopped: V1.1 keeps working, but product names/MRP/selling/GST/HSN (erp_snapshot) and stock (stock_live) freeze at the last load; products created in Vasy afterwards will not appear from erp_snapshot; invoice/receivable data stops updating; FTP-outage failover stops. Purchase register cost stays current (FTP).

Options presented to owner (decision D-RX-F, OPEN):
1. Stop everything; accept frozen product/stock data in V1.1 until V2 supplies it.
2. Stop everything except one daily product + stock refresh (~30 calls/day) so V1.1 stays current.
3. Stop everything; refresh product/stock manually on demand.
Before any trigger is removed: run `whatIsLive()` in the V1 BI project, commit its output to Git, then remove triggers so they can be reinstalled exactly.

## 9. Storage decision and set-up (2026-12-07)
- **D-RX-E — DECIDED:** raw store = **Neon free Postgres**, project `vt-raw-api` (owner-created). Reasons: separate from the live Supabase (FTP + V1.1 can never be filled up by the trial), same technology (Postgres) as the future app, Claude can read it through the Neon connector. Google Sheets is not used for the raw layer. Supabase free plan allows only one project for the owner; MongoDB rejected (second technology, data is relational).
- Storage design: one row per API call in `raw.responses` with the exact reply text (`body`, lz4-compressed), request facts, `totalCount`, row count, sha256, HTTP/API status. Registry `raw.endpoints` (read-only allow-list, `read_only` can only be true), `raw.runs`, `raw.errors`. Retries are new attempts, never overwrites. JSON will be read through views later (no exploded copies).
- **RX-030 DONE:** schema `raw` created in Neon (`platform-v2/raw-extract/sql/001_raw_schema.sql`).
- **RX-031 DONE:** role `vt_extractor` (insert/select only; update on runs) — `sql/002_extractor_role.sql`.
- Write path from Apps Script to Neon: Neon's HTTP SQL endpoint (used by the serverless driver). To be proven by the Stage 0 connection test before any Vasy call.
- Supersedes §5 "independent spreadsheet file per dataset" and the CONTROL spreadsheet: registry, queue and logs live in Neon.

## 10. Runner decision and connectivity test (2026-12-07)
- **D-RX-G — DECIDED:** runner = **Neon Function `vtextract`** on project vt-raw-api, branch production. Claude deploys/updates it through the Neon connector; source in `platform-v2/raw-extract/function/`. Apps Script not used. GitHub Actions rejected (not reachable from Claude's tools; repo was public). Hostinger not touched.
- Function talks to Postgres over Neon's HTTP SQL endpoint (no bundled driver → ~1 KB deployments). `DATABASE_URL` is injected by Neon (owner role). `vt_extractor` role is currently unused.
- **RX-032 DONE — connectivity test** (`/ping`, deployment 1, 2026-12-07 00:54 IST): DB read/write OK; `GET https://api.vasyerp.com/api/v1/branch` without token → HTTP 400 "Bad Request" in 230 ms (server reachable from Neon); egress IP **18.142.99.112** (AWS Singapore). Logged in `raw.diagnostics`.
- **RX-033 DONE:** `secure.settings` (owner-only) holds `RUN_KEY` (guards the function URL) and will hold `VASY_API_TOKEN`, entered by the owner in the Neon SQL Editor. Claude never reads the token value.
- Repo visibility: found **public** on 2026-12-07; owner approved making it private; Claude's GitHub proxy refuses settings changes, so the owner changes it in GitHub Settings.

## 11. Engine and Stage 1 log (2026-12-07)
- RX-034: `raw.queue` + `raw.endpoints` registry seeded with the **33 read-only** calls from docs.vasyerp.com (41 documented; the 8 write/verify calls are deliberately not registered). `raw.api_docs` holds a copy of Vasy's public API docs (fetched by the function; docs site is blocked from Claude's workspace). SQL: `platform-v2/raw-extract/sql/004_queue_and_registry.sql`.
- RX-035: function `vtextract` v0.3 queue runner: allow-list check (registered, enabled, read_only, same method, path regex), >= 20 s between Vasy calls (measured from the last stored reply), 12.5 min budget per invocation, stops on HTTP 429, reply stored byte-for-byte with sha256 before the queue item moves. Route `/run?stage=` (guarded by RUN_KEY).
- Bugs found and fixed the same day: v0.3 allow-list compared booleans to `'true'` but Neon HTTP SQL returns `'t'` → first call blocked, no Vasy call made (v0.3.1). v0.3.1 numbered attempts per queue item, so a re-queued identical request collided with the unique (request_key, attempt) → one Vasy reply was received but NOT stored (v0.3.2 numbers attempts per identical request across runs). Deployment 4/5 briefly ran a mixed build due to a copy error; deployment 6 replaced it.
- Token: the first new token was rejected by Vasy (403 "Unauthorized. API token is Invalid Or Expired"). Owner replaced it with the token already used by the V1 Apps Script project (2026-12-07 21:00 IST). Shared token = shared rate budget with the 2 remaining V1 triggers (01:00–03:00 IST).
- **Stage 1a DONE:** `GET /api/v1/branch` → HTTP 200, 2 branches: **21024 "Vithya Traders_Main branch"**, **31373 "Vithya Traders-cri"**.
- Stage 1b queued: 32 sample calls (limit 5): 8 global masters + 12 per-branch endpoints x 2 branches; transaction samples use 2 Nov 2026 (one business day). Stage 1c (calls that need IDs from 1b: subbrand, subcategory, state, city, contact by id/mobile, product by id/details, variant details, sales by id, order status, shipping details) follows.

## 12. Stage 2 (owner: "Go stage 2", 2026-12-07 21:40 IST)
- RX-036: function v0.4 (`noyyal-0.4-paging-tick`): automatic paging (next offset queued after a full page until Vasy's totalCount; short or empty page = last page), pause switch `secure.settings.EXTRACT_PAUSED='1'`, scheduled route `POST /tick` accepted only with Neon's `X-Neon-Trigger-Invocation-Id` header. It picks the oldest stage with pending work and skips **01:00–03:30 IST** (the 2 remaining V1 triggers share the token).
- RX-037: Neon schedule `vt-raw-extract-tick` (trigger-c2618727-…) every 5 minutes (UTC cron `*/5 * * * *`). A run lasts at most ~12.5 min, and a tick while a run is active does nothing.
- Queue: **stage2a** = all masters and snapshots, both branches (branch, brand, category, department, tax, users, country, state, cities for all 45 states, additional charges, recipes, transporters, customers, suppliers, products, productlist, products_inventory, stock summary FY26-27). **stage2b** = 36 count checks (limit 1) for sales item register, sales list, purchase register, stock summary, stock transfer and consumption × FY24-25 / FY25-26 / FY26-27-to-date × 2 branches. **stage2c** = 437 calls: sub-brands per brand (49) and sub-categories per category (388).
- First run (16:18–16:30 UTC): 37 calls. Undocumented page limits found (see ENDPOINT_CATALOGUE.md) → category / productlist / products re-queued at 100 per page.
- To pause: `update secure.settings set value='1' where key='EXTRACT_PAUSED';` in the Neon SQL Editor (or disable the trigger in Neon Console → Functions → vtextract → Manage Triggers).

## 13. Stage 2 result (finished 2026-12-08 ~06:30 IST, checked 12:00 IST)
- 33 runs in total, 988 stored replies, **0 HTTP 429**, 0 crashes. 9 non-OK replies, all explained: 1 rejected token, 1 timeout (retried OK), and 7 from the 3 oversized page tries (500/200/500) that were superseded at limit 100. Neon DB 15 MB; replies compress 5.8x (35 MB text → 6 MB).
- Completeness (rows received vs Vasy totalCount, distinct IDs): customers 2,141 + 108 ✔, suppliers 748 (x2 branches, same list) ✔, products 14,143 ✔, productlist 14,143 ✔, stock summary FY26-27 10,821 + 426 ✔, transporters 3 ✔.
- category ignores limit/offset: every page returns all 389 (389 distinct) ✔.
- products_inventory returns 14,137 of totalCount 14,143 per branch. The 6 not returned are all **inactive**: five V4/V6 motor bodies (SemiFinished, made inactive Jun 2025) and 12 MM RUBBER T BUSH DOL (inactive since May 2026). All 6 are present in `products` → nothing lost.
- Stage 2c: sub-brands for 49 brands and sub-categories for 388 categories all answered (contents to be reviewed in the audit).
- **Register sizes (Stage 2b, totalCount):**

| register | branch | FY24-25 | FY25-26 | FY26-27 to 7 Dec |
|---|---|---|---|---|
| sales item register (lines) | 21024 | 57,571 | 132,341 | 113,914 |
| sales item register (lines) | 31373 | 270 | 1,093 | 673 |
| sales list (invoices, change-date filter) | 21024 | 17,078 | 20,424 | 22,207 |
| sales list (invoices) | 31373 | 118 | 383 | 276 |
| purchase item register (lines) | 21024 | 1,112 | 5,933 | 5,260 |
| purchase item register (lines) | 31373 | 393 | 242 | 44 |
| stock summary | both | "Data not found" | "Data not found" | 10,821 / 426 |
| stock transfer register | both | none | none | 3 / 3 |
| consumption-production | 21024 | 0 | 2 | 3 |

- Cross-checks against V1: FY25-26 sales lines **132,341 = V1 sheet Sales_Items_2526 (132,341)** exactly. FY24-25 57,571 vs Supabase `sales_history` API-2425 57,564 (+7 lines in Vasy now). Customers 2,141 vs the old Supabase `customer_master` 1,784 (the V1 paging bug lost about 360).
- Stock summary has data for the current FY only; earlier FYs reply "Data not found".
- Engine note: a `status:false` reply with HTTP 200 is retried up to 3 times (seen with the oversized-limit replies). To be made non-retryable in the next version.

## 14. Stage 3 started (owner approved 2026-12-08 12:13 IST)
- Owner question "sales lines are already in FTP, why pull?": decided to pull, because (1) FY24-25 is not in FTP, (2) a line-by-line API vs FTP comparison is the evidence for choosing the permanent source, (3) the cost is small (~80 MB stored, ~5 h). It can be dropped after the comparison.
- Queue: stage3a sales item register (Main by calendar month Apr 2024–7 Dec 2026, whole-day UTC windows as proven in V1; CRI by FY), stage3b purchase register (FY x branch), stage3c sales list (Main by month, CRI by FY; change-date filter, limit 100), stage3d stock transfers FY26-27 + consumption-production FY25-26/26-27. Limit 500 per page (100 for sales list); auto-paging.
- First run 2026-12-08 06:45 UTC: pages of 500 lines (~670 KB each) in 1–4 s. FY24-25 monthly totals equal the monthly counts of Supabase `sales_history` source API-2425 (e.g. Sep 2024 12,318, Nov 2024 12,055).

## 15. Permanent setup — proposal for discussion (not decided; O1 stays open until the Stage 4 audit)
Layers, each separate and replaceable:
1. **Collect.** Vasy API extractor (Neon Function, scheduled), plus the existing FTP loader until the audit decides whether FTP stays.
2. **Raw store.** Every reply kept as received (`raw.responses`). Retention: keep every distinct reply (sha256 dedupe), prune exact repeats.
3. **Validate.** Automatic checks after each pull: rows = Vasy totalCount, day/month totals vs previous pull, FTP vs API differences, freshness alerts.
4. **Clean / staging.** Typed tables built from raw by SQL (one row per bill line, per invoice, per product…), last version wins, GST/non-GST lanes, item-code base.
5. **Core model.** Sales, purchases, products, customers, suppliers, stock: the single source for every app.
6. **Apps.** A fast web app (dashboards + purchase workflow) reading the core model, replacing Sheets/HTML files on staff PCs.

Ongoing (incremental) extraction once Stage 3 is verified:
- Masters (products, customers, suppliers, categories…): full refresh nightly (≈200 calls), or changed-only where Vasy supports it.
- Sales/purchase registers: re-pull the last 7 days every night (catches edits), last 60 days weekly, and full months monthly for reconciliation.
- Invoices: `sales_list` filters on **change date**, which suits incremental use: pull "changed since last run" every night.
- Stock: products_inventory nightly (and intraday if the app needs it).

Decisions still needed (after the audit): FTP vs API as primary source (or API primary + FTP cross-check); one database (Neon or Supabase, both Postgres) and when to move to a paid tier; app hosting; per-invoice detail (`sales_by_id`) scope.

## 16. Stage 3 result (finished 2026-12-08 23:22 IST, checked 2026-12-09 06:45 IST)
- Queue: stage3a 630 / stage3b 29 / stage3c 620 / stage3d 4 calls, all done. HTTP 429 blocks: 24 during stage3c (sales list) + 1 during the top-up; every one stopped the run and was retried on the next tick. Neon DB **70 MB** (2,298 replies, 467 MB of reply text, about 6.7x compression).
- **Sales item register: 303,826 lines (Main, 33 months) + 2,036 (CRI, 3 FY) = exactly Vasy's totalCount in every window.**
- **Purchase item register: 12,305 (Main) + 679 (CRI) = exact.** Stock transfers 3 + 3, consumption-production 5 = exact.
- Sales list (invoices): 59,703 + 777 distinct salesIds, 0 duplicates. Three Main windows (Jun, Aug, Nov 2026) ended 1–3 short of their first totalCount: the list filters on **last-changed date**, and invoices edited during the ~10 h pull moved out of their window.
- Top-up stage3e: invoices changed 8 Dec 00:00 → 9 Dec 00:59 UTC (Main 99, CRI 2). Cross-check of every bill in the sales lines against the invoice list found **4 bills skipped by paging** (salesId 108389697 of 4 Jun, 133472121 / 133472681 of 3 Nov, 135196994 of 12 Nov 2026). They were fetched by `sales_by_id`. Every bill in the sales lines now has an invoice record.
- Learning for the permanent setup: paging the change-date invoice list while staff are editing can skip rows. Daily sync must (a) use change-date windows that overlap, and (b) cross-check invoices against sales-line bills and fetch any gap by ID.
- Next: Stage 4 audit (read-only). Compare with FTP `sales_data` / `purchase_bill_data` and Supabase `sales_history` FY24-25, field-by-field shape, then the permanent-setup decision.

## 17. Stage 4 audit — API (Neon) vs FTP (Supabase) vs FY24-25 `sales_history` (read-only, 2026-12-09)
Method: fingerprints computed separately in each database (md5 of a sorted list of bill|lines|amount, or bill|item|qty|amount), compared month by month, then narrowed by hash buckets down to single bills. Nothing was changed in Vasy, FTP or Supabase.

### 17.1 Sales — FTP `sales_data` vs API sales item register (Main branch)
- **All 21 months Apr 2025 – 6 Dec 2026 match exactly at bill level**: same bills, line counts, quantities, amounts (API `salesDate` converted to IST).
- **FTP holds no CRI branch data** (sales or purchases). The API has CRI (2,036 sales lines, 679 purchase lines).
- Item-level fingerprints differ on 10 days (29 Apr; 2, 12, 15, 25, 28 Sep; 1, 14, 23, 29 Oct 2026). Cause: **item codes renamed in Vasy after the sale.** The API shows today's code, FTP the code at the time of sale; product names are identical. Rule for the core model: join on product/variant **IDs** (FTP has `product_id_db_id` / `varient_id_db_id`; API register lines have no productId, so map via the product master or `sales_by_id`), never on item code.
- Cost fields: API `purchasePrice` = per-unit cost = FTP `landing_cost`; FTP `purchase_price` is empty; the API also has `profit`. Tax/taxable differ by paisa only; MRP matches.

### 17.2 Sales — Supabase `sales_history` (source API-2425, V1 importer) vs API, FY24-25
- `sales_history.sales_date` is the **UTC date**. Vasy stamps many bills at 00:00 IST (= 18:30 UTC the previous day; 24,660 Main bills carry this time), so V1 stored those bills **one day early**. Compared on the UTC date, every month Apr 2024 – Mar 2025 matches (bills, lines, quantity, amount); compared on the IST date, May 2024 – Mar 2025 shift by a day at month ends.
- Consequence: `sales_history`'s "31 Mar 2025" is really **1 Apr 2025 (FY25-26)**: 81 VPOS2526/… and VTMINV25-26/… bills. The API has one more bill that day, **VTMINV25-26/3** (7 lines, ₹34,290.80), missing from `sales_history` (created or edited after the V1 pull). This is the 57,564 → 57,571 line difference.
- Item-code fingerprints also differ in Sep and Nov 2024: the same rename effect as 17.1.
- Conclusion: `sales_history` is a correct copy of the API, apart from the one-day date offset and the one missing bill. Any analysis on it must shift dates (+1 day for 00:00 IST bills) or be rebuilt from the raw store.

### 17.3 Purchases — FTP `purchase_bill_data` vs API purchase item register (Main)
Every bill was compared (voucher, line count, total). All match except:
| Cause | Bills | What it means |
|---|---|---|
| **API `billDate` one day early** for bills up to about Jul 2025 (e.g. PUR24-25/138 API 27/06/2024, FTP 28/06/2024; PUR24-25/175, 176, 197, 198 API 31/07/2024, FTP 01/08/2024) | many (moves bills across month ends: explains every FY24-25 and Apr–Jul 2025 monthly difference and the "API-only Mar 2025" bills) | The register's `billDate` string is formatted in UTC. Bills from Aug 2025 onward match FTP dates. FTP dates are the correct IST dates. |
| Bills dated 1 Apr 2024 fell outside the FY24-25 window | PUR24-25/19, 20, 22, 42 | Shown by the API as 31/03/2024. Top-up stage3f fetched them: lines and totals identical to FTP. |
| **Bill edited in Vasy after the FTP export; FTP kept the old copy** | VTMPUR25-26/966 (FTP ₹43,869.29 → API ₹44,224.97), /1090 (55,021.75 → 62,784.75), /1359 (31,253.20 → 37,773.45), /1503 (11,324.00 → 20,388.00); VTMPUR2627/814 (187,426.60 → 188,106.00), /1089 (60,710.01 → 94,770.00) | FTP is a one-time export per day; later edits never reach it. The API shows the current bill. |
| New bills after the API pull | VTMPUR2627/1545 (5 Dec), /1546 (8 Dec) | FTP is newer; next API pull will have them. |
- Earlier hypothesis "FTP has deleted bills" (Aug 2024) is **withdrawn**: those were the date offset.
- API purchase lines carry `purchaseId`, `contactId`, `landingCost` (per unit, incl. tax), `mrp`, `sellingPrice`, `taxableAmount`, `totalBillAmount`. FTP adds `inward_no`, `po_no`, product IDs and additional-charge fields.

### 17.4 What this means for the permanent source (input to decision O1)
1. **The API is complete and current**: every FTP bill is in the API, the API also has CRI and FY24-25, and it reflects later edits. FTP silently keeps stale copies of edited bills.
2. **Dates need one rule**: take sales dates from the `salesDate` timestamp converted to IST; for purchases, the register's `billDate` string is one day early for older bills, so take purchase dates from a timestamp (`purchase_by_id`) or from FTP while it runs.
3. **Item codes change**: link facts to products by ID, keep item code as a label only.
4. Suggested direction (for owner decision): **API primary, FTP as a daily cross-check** until the API sync has run clean for a few weeks, then FTP can be retired.

## 18. Decision O1 — API primary, FTP as daily cross-check (owner, 2026-12-09 07:22 IST)
- **Decided:** the Vasy API is the primary source for the V2 data platform. FTP keeps running unchanged as an independent daily cross-check for a few weeks. If the two keep agreeing (apart from the known differences in §17), FTP can be retired by a later owner decision.
- Still open: database for the long term (Neon / Supabase), app hosting, `sales_by_id` invoice-detail scope, raw retention policy.

### 18.1 Daily API sync (live from 2026-12-09, extractor v0.5 `noyyal-0.5-daily-sync`, SQL `platform-v2/raw-extract/sql/005_daily_schedule.sql`)
How it runs: the existing 5-minute tick now calls `raw.enqueue_scheduled()`. Once per IST day, from 23:00 IST, it queues the work below; the tick then works through it at the safe pace (≥ 20 s between calls, quiet 01:00–03:30 IST, stop on HTTP 429). `raw.schedule_log` records each queued day. Off switch, no redeploy: `secure.settings DAILY_SYNC = '0'` (or `EXTRACT_PAUSED = '1'` to stop all calls).

| When | Stage name | Calls queued (both branches 21024 + 31373) | Approx. calls |
|---|---|---|---|
| Every night | `nightly-YYYYMMDD` | sales item register + purchase item register for the last 7 days (catches edits); invoice list changed in the last 2 days (overlapping); stock transfers + consumption-production last 7 days; products_inventory (current stock) | ~45, ~20 min |
| Sunday night, added | `weekly-YYYYMMDD` | both registers for the last 60 days; customers, suppliers, transporters, recipes, additional charges, stock summary FY-to-date; products, category, branch, brand, department, tax, users; productlist on the first Sunday of the month | ~300–440, finishes by early morning |

Tested before going live: functions queued 12 nightly + 24 weekly items for sample dates; every item passed the extractor's allow-list (enabled, read-only, method and path match); the test items were removed.

Also in v0.5: a Vasy reply of HTTP 200 with `status:false` (request rejected, e.g. page limit too large) is now marked `error` at once instead of being retried 3 times.

Storage note: a nightly stock snapshot is about 2 MB stored; registers and invoices add little. At this rate Neon's free 0.5 GB lasts several months; a retention rule (e.g. keep daily stock snapshots 30 days, then month-ends) must be decided before then.

Next (not built yet): the **validate** layer — after each nightly run, automatic checks (rows = Vasy totalCount, every sales-line bill has an invoice, gaps fetched by `sales_by_id`) and the **FTP cross-check** (needs read-only access from Neon to the Supabase FTP tables, or the comparison run from here on request).

## 19. Probes and coverage review (2026-12-09 07:45–08:05 IST)
- `products_inventory` accepts `fromDate`/`toDate`: it returns only products **edited** in the window (7 days → 37 products; today so far → 0). Usable as a product/price change feed; it does not reflect stock movements.
- `product_details`: 5 and 10 productIds per call work; 20, 50, 100, 300 fail with HTTP 500 "Something went wrong". Replies carry subCategory, subBrand, purchasePrice, landingCost, margin, variants, branch qty, created/updated dates. Product list / stock list have no subCategory.
- Queued `products-detail-full`: 1,414 calls × 10 products (all 14,139 productIds from the products + inventory lists, branch 21024), running from ~08:00 IST.
- FTP has document types the API does not offer at all (receipts, payments, credit notes, expenses, purchase returns, material inward, stock adjustments, opening balances) → see `DATA_COVERAGE_AND_SYNC_PLAN.md`.
- Supabase read-only role `vt_ftp_reader` created (owner approved); password pending from owner.

## 20. Daily FTP vs API cross-check (live from 2026-12-09)
- Link: Neon reads Supabase through `postgres_fdw` (server `ftp_supabase`, Supabase role `vt_ftp_reader`: SELECT only, read-only transactions). FTP tables appear in Neon schema `ftp` (foreign tables, no copy stored). Nothing is written to Supabase.
- `raw.crosscheck_day(d)`: for IST day d, Main branch, compares bill by bill (lines, amount) FTP `sales_data` / `purchase_bill_data` with the **latest complete API pull covering the whole day** (`raw.api_pulls`). Writes one row per day and document type to `raw.crosscheck`: counts, totals, `only_ftp`, `only_api`, `differ` (bills with different lines/amount), `result` = match / differ / no api pull.
- Schedule: `raw.enqueue_scheduled()` runs it from **04:00 IST** (FTP lands ~02:30) for the previous 7 days, once the previous night's `nightly-` stage has finished; logged in `raw.schedule_log` kind `crosscheck`. First automatic run: 10 Dec 2026.
- Test 2026-12-09 on known days reproduced the §17 audit exactly: 16 Sep sales match (116 bills) and purchase flags VTMPUR2627/1089 (FTP 60,710.01 vs API 94,770); 14 Oct both match; 5 Dec sales match, purchase flags VTMPUR2627/1545 (in FTP, created after the API pull).

## 21. Intraday sync, near-live stock, price history (owner: "yes proceed", 2026-12-09 08:21 IST)
Extractor **v0.6 `noyyal-0.6-priority-live`** + SQL `platform-v2/raw-extract/sql/007_intraday_live.sql`.

Engine changes
- **One worker, priority order.** The scheduler's run takes the next pending item of *any* stage by `raw.queue.priority` (lower first): intraday 10 · snapshot 15 · product-changes 20 · nightly 50 · weekly 60 · backfills 100. Next pages inherit the parent's priority (trigger `raw.queue_priority`). Manual `/run?stage=` still runs one stage only.
- **Call clock** `raw.call_clock`: every Vasy call stamps it, so the ≥ 20 s gap holds even for calls whose reply is not stored.
- **Identical replies are not stored twice:** if a reply equals (sha256) the last stored reply of the same request, only `raw.responses.last_seen_at` is updated and the queue item is marked `[unchanged]`. Keeps 15-minute polling cheap in storage.

Schedule (in `raw.enqueue_scheduled()`, every 5-min tick; switches: `secure.settings DAILY_SYNC`, `INTRADAY_SYNC`)
- **Intraday, 08:30–21:30 IST, one slot per 15 min** (`intraday-YYYYMMDD-HHMI`, `raw.intraday_log`): Main — today's sales lines, purchase lines, stock transfers; products edited today (`products_inventory?fromDate=` = price/name/category changes). CRI the same, hourly. A new slot is skipped while the previous one is still pending. ≈ 17–20 calls/hour.
- **Product changes:** products edited today whose stored details are older than Vasy's `updatedDate` → `product_details` in batches of 10 (`product-changes-…`).
- Nightly / weekly / 04:00 cross-check unchanged (§18, §20).

Live layer (schema `live`, rebuildable from raw; `live.refresh()` runs on every tick, incremental by response id)
- `live.product` — latest details per product: item code, name, department, category, **sub-category**, brand, sub-brand, HSN, tax, purchase price, landing cost, MRP, selling price, margin, Vasy updated time.
- `live.price_history` — a row whenever purchase price / landing cost / MRP / selling price differs from the previous one seen.
- `live.stock_snapshot` — latest full stock per branch and product; each page's fetch time is its as-of time.
- `live.stock_movement` — sales (−qty), purchases (+qty + free qty), transfers (− from branch, + to branch) from recent register pulls; a bill seen again replaces its lines; kept 10 days.
- **`live.stock_now`** = snapshot qty + movements after the snapshot time, with an `as_of` time.
- Known limits: stock adjustments, consumption/production and back-dated bills entered after the snapshot are only picked up by the next nightly snapshot; purchases carry a date only (no time); matching is by current item code. ~3,800 Main products already show negative stock in Vasy itself.
- First refresh test: 543 products (263 with sub-category) from the details pull so far, 28,274 snapshot rows (both branches, 7 Dec snapshot), 3,308 December sales lines. A fresh snapshot (`snapshot-20261209`, priority 15) was queued so today's base is current.

## 22. Stock: Vasy has two different stock figures (finding 2026-12-09, KCPL bearing check)
- Supabase `stock_live` / `erp_snapshot` are **not current**: `stock_live` is a copy of the V1 Stock_Live sheet, frozen since the V1 LiveStock trigger was removed; `ftpFailoverCheck` re-pushes it nightly with a fresh `loaded_at`. `erp_snapshot` qty only moves for edited products. Do not use either for stock.
- FTP sends no stock file, but stock can be rebuilt from FTP: **opening = `stock_adjustment_data` rows of type `new` dated 01/04/2026** (Vasy's FY opening carry-forward) + material inward − sales + credit notes (qty is stored negative; add back abs) − purchase returns ± stock adjustments (type `stockadjustment`, Main location), all from 1 Apr 2026. Material inward and purchase bills are the same 12,336 lines: count only one.
- That rebuild equals **Vasy's Stock Summary report** (opening + in − out) for 8,351 of 8,715 non-zero Main items (96%). View: Neon `live.ledger_ftp_fy`.
- The API stock list (`products-inventory` qty, batch stock) is a **different number** for many items. It matches the all-history FTP sum (ignoring the 1 Apr opening entries) for ~7,958 of 10,884 items instead. Example V6 3 SEG REGULAR 11-63L W: Stock Summary 1,181 (7 Dec) → 59 after the 8 Dec adjustment; stock list −909.
- Consequence: the 1 Apr 2026 opening carried into Stock Summary does not equal the batch quantities carried in the stock list. Which one matches the shelf is being checked by a physical count (Sheet "KCPL Bearing stock check 9 Dec 2026"). `live.stock_now` (§21) is built on the stock list and must be revisited once this is decided.

## 23. Live stock moved to the Stock Summary basis (owner confirmed 2026-12-09 10:17 IST)
- Owner checked the "KCPL Bearing stock check" sheet against Vasy: the **Stock Summary / FTP-rebuild figure is the right stock**; the API stock list (`products-inventory`) is wrong.
- Why the stock list is wrong: for 6,420 of the 9,245 Main items where the two differ (69%), **stock list − Stock Summary = last year's closing stock exactly** (all movements before 1 Apr 2026). When Vasy posted the FY 2026-27 opening (`new` entries on 1 Apr 2026), the old batch balances were not cleared, so the batch-based stock list counts last year's closing twice. The remaining items differ for reasons not yet traced (FTP history before Apr 2025 is incomplete).
- Do **not** try to fix this with stock adjustments: an adjustment moves both figures by the same amount (proved on the 8 Dec adjustments), so it would make the correct Stock Summary wrong. It needs a correction of batch stock on Vasy's side (raise with Vasy support).
- `sql/008_stock_summary_live.sql`: `live.stock_base` = latest Vasy `stock_summary` (FY start → today: opening + in − out) per branch and item; `live.stock_now` = base + sales / purchases / transfers from the 15-minute register pulls after the base was fetched; the stock list figure stays beside it as `stock_list_qty` for comparison. Stock summary is pulled nightly (both branches, ~23 calls) and at the 13:00 and 17:00 IST intraday slots, so adjustments made during the day show within a few hours; sales, purchases and transfers within ~15 minutes. `live.refresh()` refreshes the base on every tick.

## 24. Stock base three times a day + on-demand refresh (owner request 2026-12-09 10:37 IST)
- Stock Summary base now pulled at **08:30, 13:00, 17:00 IST and nightly** (both branches). Between bases, sales / purchases / transfers are applied every 15 minutes.
- Stock adjustments have no API report, so they appear at the next base. For adjustments done during the day: **on-demand refresh link** `/refresh-stock?key=<STOCK_REFRESH_KEY>` (extractor v0.7, deployment 11). It queues a Stock Summary pull at priority 15; `live.stock_now` shows Vasy's figure ~10 minutes later. Guarded: no new pull if one is pending or finished less than 10 minutes ago. The key can do nothing else (separate from RUN_KEY). Tested 2026-12-09 10:39 IST: guard message shown correctly.
- SQL notes: `platform-v2/raw-extract/sql/009_stock_refresh.sql`.

## 25. Stock Summary API returns the last period run in Vasy (9 Dec 2026)

**Finding.** Vasy's `stock_summary` API ignores the `fromDate`/`toDate` we send and returns
whatever period was last run on the Stock Summary screen in Vasy. Same request body, same token:
11:40 IST returned this FY (totalCount 10,826); 13:00 returned 9,397 items (the 2025-26 report the
owner had just run); 13:06 returned 4,108 items, exactly the owner's 2024-25 report. The 13:00
base refresh therefore put 2024-25 closings into live stock for ~20 minutes.

**Guard (sql/010_stock_summary_guard.sql).** Every stock_summary reply is judged once
(`raw.stock_summary_check`) before it can feed `live.stock_base`:
- Main (21024): `openingStock` must equal the 1 Apr opening frozen from FTP in `live.fy_opening`
  for >= 97% of items where either is non-zero. Good replies: 99.6-100%. 2025-26 reply: 88%.
  2024-25 reply: 5-9%.
- Other branches: totalCount within 3% of the last accepted reply.
Rejected replies stay in `raw.responses` (raw is never altered) but never reach the base.
`live.stock_base` was rebuilt from accepted replies only; live stock returned to the 11:40 base
plus movements since.

**Owner action.** After running Stock Summary for an older year in Vasy, run it once more for the
current year (1 Apr 2026 to today), so the next 08:30/13:00/17:00 refresh is accepted. Until then
live stock stays correct on the last good base plus sales/purchases since.

**Open.** Branch 31373 has no FTP opening to check; its 13:02 reply (422 vs 426) passed the count
check and may be a wrong period. Low impact; revisit when that branch matters.

## 26. Why the API stock list differs from Stock Summary (9 Dec 2026)

Checked against the owner's Vasy Stock Summary reports for 2024-25 and 2025-26, the FTP stock
adjustments (batch-wise) and product createdDate from products-inventory.
- **One cause:** API − Stock Summary = 2024-25 closing + 2025-26 closing. Holds for 642 of 782
  active items checked (all KCPL bearings + 1 in 16 of the rest) and 120 of 172 bearing SKUs.
  No year-end was ever cleared from the batch stock.
- **Creation date** decides which closings exist: created on/after 1 Apr 2026 → API matches;
  created 2025-26 → one closing doubled; created 2024-25 → both doubled.
- **Exception = split batches:** 136 of the 140 items the rule misses had their 1 Apr 2026 opening
  spread over 2+ batches (bearings: all 52 misses; 70 of 70 single-batch SKUs follow the rule).
- **Backdated +1 openings:** 3,170 'new' entries of +1, dated 1 Apr 2025, keyed 29 Dec 2025 to
  31 Mar 2026 by one user, each opening a new batch. They cause the +1 gap between the 2024-25
  closing and 1 Apr 2025 opening, and items with one are far more likely to have split batches
  (bearings 94/102 vs 8/70).
- **Adjustments** are not a driver (present in every scenario; they move both figures equally).
- Batch-level figures cannot be rebuilt here: the API returns one qty per item, FTP purchases
  have no batch. Needs Vasy's batch-wise stock report.
