# V2 data coverage and long-term sync plan (draft for owner, 2026-12-09)

Goal (owner): extract **all** data Vasy makes available, keep it in our own database, transform it for dashboards, and design the core so that a V3 in-house ERP (billing etc.) can later replace Vasy.

## 1. Where Vasy data can come from

| Source | What it gives | Limits |
|---|---|---|
| **Vasy API** (33 read endpoints, all registered in `raw.endpoints`; 8 write endpoints excluded) | Sales lines, invoices, purchase lines, products (+ details), stock, stock summary, transfers, consumption/production, customers, suppliers, transporters, masters (category, sub-category, brand, sub-brand, department, tax, users, branch, recipe, additional charges, city/state/country), single invoice / product / variant / contact by ID | Fixed fields per endpoint (we cannot ask for more columns); page-size limits; rate limit (we keep ≥ 20 s between calls ⇒ max ~180 calls/hour, ~4,300/day); no push / webhook; no receipts, payments, ledgers, returns, adjustments |
| **FTP export** (daily files → Supabase) | Sales lines (`sales_data`), invoices (`sales_invoice`), **cash and bank receipts, cash payments, credit notes, expenses, purchase returns, material inward, stock adjustments, product consumption, customer opening balances**, purchase bills, customers, suppliers, vendors | Snapshot per day; later edits to old documents are not re-sent (seen in §17 of the extraction plan) |
| Manual Vasy report downloads | Anything else on screen (ledgers, GST reports…) | Manual |

**Consequence for decision O1:** the API is primary for sales, purchases, products, prices and stock. **FTP stays the only automatic source for money and adjustment documents** (receipts, payments, credit notes, expenses, returns, inwards, adjustments, opening balances). FTP therefore cannot be retired fully unless Vasy adds API endpoints for these. Action: ask Vasy which further reports can be added to the FTP export or API (ledgers, journals, sales returns, purchase orders, delivery challans).

## 2. Does the API pull "everything"?
Each call returns **every field Vasy puts in that report**, and we store the reply exactly as received (no columns dropped, no changes). What we cannot control is which fields a report contains. Example: the product list and stock list have no sub-category; only `product_details` (10 products per call; 20 fails with HTTP 500, probed 2026-12-09) has sub-category, sub-brand, purchase price, landing cost, margin and variant data. So "all data" = all reports × all their pages × the detail endpoints where the lists are thin.

Current state (2026-12-09 08:00 IST): Neon `vt-raw-api` 70 MB, 2,300+ stored replies. Complete history for sales lines (Apr 2024 → now, both branches), purchase lines, invoices (list), transfers, consumption-production; full masters; stock snapshot. Running now: `products-detail-full` (1,414 calls, all 14,139 products' details incl. sub-category), finishes ~16:00 IST. Not yet pulled in bulk: `sales_by_id` (full invoice detail: addresses, payment split, created/modified time), `subcategory`/`subbrand` per parent, `variant_details`, `contact_by_id`.

## 3. Keeping up with changes

| Data | How we catch changes | Frequency (proposed) |
|---|---|---|
| Sales bills | Invoice list filters on **last-changed date** → re-pull changed bills; registers re-pulled for last 7 days nightly, 60 days weekly | nightly (+ intraday for today) |
| Purchase bills | No change-date feed. Whole purchase history is small (~13k lines ≈ 27 calls) → **re-pull full history weekly**, last 7 days nightly | nightly + weekly full |
| Products, **prices** | `products_inventory?fromDate=` returns only products **edited** in the window (probe: 37 products in 7 days, 0 so far today) → fetch their `product_details` → keep every version = price history (purchase price, landing cost, MRP, selling price) | hourly in shop hours, ~2 calls |
| Stock | Full snapshot nightly (30 calls) + today's movements intraday (see §4) | every 15 min in shop hours |
| Customers / suppliers | No change filter (customers have `lastModifiedOn` in the reply) → full refresh | weekly |
| Masters (category, brand, tax…) | Full refresh | weekly |

## 4. "Live" stock
Vasy has no push, so stock can be **near-live (≈ 15 min behind)**, not instant:
- Morning base = last night's full stock snapshot.
- Every 15 min (08:30–21:30 IST): today's sales lines, purchase lines and transfers (≈ 3–5 small calls) → `stock now = base − sold + bought ± transferred`.
- Nightly snapshot corrects anything the formula misses (manual stock adjustments arrive only via FTP/snapshot).
Cost: ≈ 20 calls/hour (≈ 11% of the safe rate). Identical replies are not stored twice (to build: dedupe by sha256 per request).
In V3 (own billing) stock becomes truly live because the sale is written in our own database.

## 5. Rate-limit budget (safe pace ≥ 20 s/call ≈ 4,300 calls/day)
| Job | Calls/day (avg) |
|---|---|
| Nightly sync | ~45 |
| Weekly sync (÷ 7) | ~60 |
| Intraday stock + price feed | ~280 |
| **Total** | **~385 (~9 %)** |
One-off backfills (like today's 1,414-call product details) run in the spare capacity. A single queue with one worker guarantees calls never overlap.

## 6. Storage
- Raw replies are compressed ~6.7×. Measured: stock snapshot ~2 MB/night stored; 7-day registers ~0.5 MB; weekly 60-day registers + masters ~6 MB.
- Estimate with §3–4: **~100–120 MB/month** before retention. Neon free tier = 0.5 GB → full in ~3–4 months.
- Retention proposal (owner to approve): keep every reply 30 days; after that keep only replies whose content changed (sha256), daily stock snapshots → month-end only, superseded register pages pruned once the clean layer holds them. Expected steady growth ~15–25 MB/month.
- Long term: one paid Postgres for raw + core + app (Neon or Supabase, both plain Postgres, moving is easy). Decide when the V2 app starts; stay on free tiers until then.

## 7. Transform → core → app (V2) → own ERP (V3)
1. **Raw** (now): every reply as received, API + FTP.
2. **Clean**: typed tables per document type, latest version wins, IST dates, product IDs (not item codes), GST / Non-GST lanes.
3. **Core model — designed as the future ERP schema**: products & variants (with price history), parties (customers, suppliers), documents (sales, purchase, returns, receipts, payments, transfers, adjustments) with lines, stock ledger, branches. Vasy is just the first *feeder* into it.
4. **Apps (V2)**: dashboards + purchase workflow on the core model.
5. **V3**: our own billing writes into the same core tables; the Vasy feeder is switched off branch by branch.

## 8. FTP read-only access (owner approved 2026-12-09)
Supabase role `vt_ftp_reader` created: LOGIN, SELECT on the 24 public tables only, read-only transactions, 60 s statement timeout, max 3 connections, bypasses RLS for reading (tables have RLS on with no policies). Password set by the owner (08:13 IST). Neon side: `postgres_fdw` server `ftp_supabase` (Supabase session pooler, ap-northeast-1, SSL), user mapping for `neondb_owner` (password entered by the owner, 08:16 IST), foreign tables in schema `ftp` (20 FTP tables). SQL: `supabase/v2-access/vt_ftp_reader.sql`, `platform-v2/raw-extract/sql/006_ftp_crosscheck.sql`.
