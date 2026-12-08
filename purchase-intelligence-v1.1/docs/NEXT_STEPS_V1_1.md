# Purchase Intelligence V1.1 — status, decisions and to-do list

Last updated: **8 Dec 2026 (night)**. This is the one page that says what is pending and who does it.
A new chat: read `START_HERE_V1_1.md`, then this page. R-numbers are in `OWNER_REQUEST_REGISTER_V1_1.md`.

## 1. Exact status

| What | State |
|---|---|
| LIVE dashboard | **V1.1.14 · Vaigai** — owner, 4 Dec 2026: "updated the latest file and it is working fine" |
| LIVE Apps Script | server **2.10** (LiveApi 7.2 file) · **products 1.5** (Code + ProductsApi: Supabase only, no master sheet) |
| What V1.1.14 contains | V1.1.10 (R95–R97) · V1.1.11 (R98 close with result + reason, C1 C2 C7) · V1.1.12 (R102–R106) · V1.1.13 (R99 PO History, C3 scorecard, C4 monthly review, R100 old-code list, 16 close reasons) · V1.1.14 (R108 master sheet retired) |
| Staff deployment version number | **not reported yet** for V1.1.14 (last known: version 7 = V1.1.6; V1.1.9c = the next new version, number not recorded) |
| Git | branch `purchase-v1.1-transition` — source = what is LIVE; registers marked ✅ LIVE 4 Dec 2026 |
| Tests | `tests/run_all.sh`: self-tests 42 + 54, server product tests, dashboard t28–t48 all pass, 3,346 buttons pressed, 0 problems |
| Supabase | report `../../docs/SUPABASE_HEALTH_CHECK_2026-12-04.md`. Nightly Vasy / FTP loads healthy. **Nothing changed in Supabase** by V1.1 work. Security fix prepared, NOT applied |

## 2. Decisions already taken (do not ask again)

- Product data (R110, 8 Dec): the Products tab holds only Vasy codes; old codes are mapped (Old Code Map) and shown as "Vasy code — was <old code>"; PO sheets are not rewritten; one frozen backup of the old list; no one else uses the old master sheet; Step 2 approved (purchase sheet may read the V2 store read-only).
- Supabase / Vasy is the product truth. The Google master sheet is **no longer read** (R108, 4 Dec). Products never bought since 1 Apr 2024 have no cost (typed in the PO); MRP 0 in Vasy shows "no MRP in Vasy".
- Restructuring Supabase (stale main-system tables, one-time analytics tables, refreshing sku_master) is a **V2 decision** (owner, 4 Dec).
- Close a PO: Cancelled = nothing shipped · Closed short = some came. Blocked while goods are in transit, arrived goods are not on a bill, or a bill is not done in Vasy — Management can override with a note.
- Who: close = Operations, Purchase team, Management · reopen = Purchase team, Management. "Balance back to Requests?" is asked on every short close.
- Close reasons: the full list of 16, grouped. Old closed POs stay "no reason recorded".
- Ideas C1–C7 all approved (C1 C2 C3 C4 C5 C7 built; C6 = R101 still to build).
- Git: every change gets an R-number and a change-register entry, and is pushed as "built and tested, waiting for the owner's LIVE check"; it is marked ✅ LIVE only after the owner confirms.

## 3. Decisions still needed from the owner

| # | Decision | Notes |
|---|---|---|
| D1 | **R107** — lock the 41 Supabase views that anyone with the public key can read (sales, customers, receivables, costs, stock)? | Fix ready: `supabase/proposed/2026-12-04_lock_public_views.sql`. No current script uses the public key, so nothing should break. Say "yes, lock the views" to apply, or "V2" to wait. |
| D2 | **R100** — make the old product codes (listed in Analyse › Product data check › "old code") inactive in Supabase now, or leave it for V2? | Changes Supabase data → needs an explicit OK. |
| D3 | **R109** — scope of "show master rate and batch rates side by side": which screens (Product data check · bill MRP / selling fill · By product · PO Builder)? All batches or only batches still in stock? | Plan first, then build. See §5. |

## 4. Owner to-do list (your side)

0. **Put V1.1.15 live** (R110): paste Code + ProductsApi, run syncProducts once, test on the trial deployment, then staff deployment + dashboard file to every PC; send the version number.
0. **Paste the R110 step 2 request into the V2 chat** (`plans/R110_STEP2_REQUEST_FOR_V2.md`).
1. **Send the staff deployment version number** of the V1.1.14 deployment (Deploy → Manage deployments → staff deployment shows "Version N"). If V1.1.14 was only tested on the trial deployment, update the staff deployment: Edit → New version → Deploy, and give every PC the new dashboard file.
2. Make sure **syncProducts** was run once after pasting products 1.5 (Analyse › Product data check should say "products from Vasy (Supabase)" and Settings › Product source "Supabase only (products 1.5 …)").
3. Optional: delete Script Property **`V11_PRODUCTS_SB`** (no longer read).
4. **Read the Supabase health report** and answer D1 (and D2).
5. **R109 homework**: ask Vasy (a) whether the MRP / selling price their product API gives is the product master rate or the latest batch rate, and (b) whether batch rates can be exported daily (API or FTP report). Answer D3.
6. **R50** Apps Script clean-up: delete the `Untitled` file (debug helper) and archive the old trial deployment if no longer used.
7. **R04** (team): delete PO-31072603 completely in the dashboard (its lot was deleted, the PO was not).
8. Not purchase, for V2 (from the health report): customer_master has not been sent to Supabase since 31 Aug (no trigger); outstanding reports (27 Sep) and receipt register (4 Sep) are manual uploads.

## 5. Build-side to-do list (Claude / developer), in order

0. **R110** — V1.1.15 + products 2.0 built and tested (8 Dec 2026), waiting for the owner's LIVE check. Step 2 (sub-category + batch rates for every product) is requested from the V2 chat: `plans/R110_STEP2_REQUEST_FOR_V2.md`; after V2 delivers, a V1.1 release reads it from Neon (read-only).
1. **R101 (C6)** — closed POs older than 6 months load only when PO History is opened, so the dashboard starts faster. Approved 14 Oct. Needs an Apps Script change (data reply without old closed PO docs + a new route to fetch them) and a dashboard change. Plan → build → tests → deliver.
2. **R109** — after D3 and Vasy's answers: plan the batch-rate source (new nightly Supabase table — needs the owner's OK), then the Products tab / dashboard showing master rate + batch rates. Findings so far are in the R109 register row.
3. **R107 / R100** — only after D1 / D2 say yes: apply in Supabase, commit the SQL under `supabase/` with documentation.
4. Record the staff deployment version number in `CHANGE_REGISTER_V1_1.md` (entries V1.1.10–V1.1.14) and `START_HERE_V1_1.md` when the owner sends it.
5. **R41** — product charge insight should also read V1.1 bill charges.
6. **V1.1-06** — line-level Goods Check / receipt with rejections (replaces the interim "Mark arrived").
7. **V1.1-07** — Vasy validation before upload.
8. **V1.1-08 / 09** — exceptions view; Lot → Shipment wording.
9. Noted, not requested: name / brand / category still prefer the frozen sku_master (23 Sep) over today's Vasy (124 names, ~1,030 brands / categories differ) — fold into R109 or V2. Dashboard labels still say "master" for the product list (e.g. "in master", "not in master") — wording only.

## 6. How a new chat continues

1. Clone the repo, branch `purchase-v1.1-transition`; read `AGENTS.md`, `START_HERE_V1_1.md`, this page.
2. Pick the next item from §5 (or the owner's new request → next free R-number, currently **R111**).
3. Build with a patch script under `patches/v1.1.15/`, add tests, run `tests/run_all.sh`, deliver `N_Name.gs.txt` + the dashboard file, record in both registers, push as "waiting for the owner's LIVE check".
