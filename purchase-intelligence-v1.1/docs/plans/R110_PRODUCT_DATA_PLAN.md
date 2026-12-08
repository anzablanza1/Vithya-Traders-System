# R110 — Product data from Vasy codes only (plan, 8 Dec 2026)

Status: **🧪 built as V1.1.15 + products 2.0 (step 1), 8 Dec 2026 — waiting for the owner's LIVE check. Owner: "Go. Step 2 - yes" (8 Dec, 22:32). Step 2: `R110_STEP2_REQUEST_FOR_V2.md`.**

## Owner request (8 Dec 2026)
"Redo the product data. Ditch the old codes derived from the master sheet and use only the data in Supabase, with the cost,
MRP and selling price in Supabase. Keep the existing sheet as backup … create a new sheet pulling from Supabase for the purchase
dashboard — or pull product data directly from Supabase? Which is faster and seamless? Or just show the new Vasy code instead of
the old code (searching one product shows 2 products with 2 codes)."

## What was checked (8 Dec 2026, read-only)
- Supabase still has the 4 product tables, all loaded last night (7 Dec): erp_snapshot (14,248 Vasy codes = 7,382 products
  w+wo), purchase_bill_data (12,334 bill lines from 1 Apr 2024), stock_live, sku_master (frozen 23 Sep, 8,208 rows).
- LIVE Products tab (products 1.5, synced 8 Dec): 8,440 products. **1,076 are old codes that Vasy no longer has** — they come
  from sku_master (built from the old master sheet). **524 of them have a Vasy product with the same name** → that is the
  "one product shows as 2 products with 2 codes" in every product search (request form, PO Builder, dashboard search).
- PO Tracking (1,163 lines, 893 products): 1,087 lines use Vasy codes · **21 lines use old codes** (13 have a same-name Vasy
  code, 8 have none) · 55 lines use temporary codes for products not yet in Vasy (expected).
- Rates in Supabase today: MRP + selling = ONE value per code (erp_snapshot); cost = last Vasy purchase bill. Batch rates are
  not in Supabase (R109).

## Options compared
| | A. Products tab rebuilt from Supabase only (recommended) | B. Two product sheets (old kept updating + new) | C. Dashboard reads Supabase directly |
|---|---|---|---|
| Speed | Same as today (fast): the dashboard reads a sheet tab through Apps Script | Same | Browser → Supabase needs a key in the dashboard file (security rule: never) or an open read-only view (the R107 problem); via Apps Script on every load = slower (14,000 codes fetched each time) |
| Works if Supabase is down | Yes — yesterday's list stays | Yes | No |
| Effort / risk | Small: one sync file + a few dashboard spots | Two syncs to maintain; the old one's sources (master sheet, sku_master) never change any more, so "updating" it adds nothing | Large; against the V2 plan (Supabase is being reduced) |

## Proposed design (option A) — V1.1.15 + products 2.0
1. **Products tab = Vasy codes only**: one row per Vasy product (w + wo pair) from erp_snapshot — name, brand, category,
   unit, GST %, HSN, MRP + selling (w / wo), stock (stock_live), cost = last Vasy purchase bill (blank if never bought since
   Apr 2024). sku_master and the old master sheet are not read at all. ≈7,380 rows instead of 8,440.
2. **Backup**: before the first new sync, the current Products tab is copied once to a tab "Products backup 2026-12" (frozen).
3. **Old Code Map** tab (one-time, 524 rows): old code → Vasy code (same name), so old POs / history still find the product.
4. **Dashboard shows the Vasy code** everywhere for those old PO lines (By product, PO window, search), with "was <old code>"
   in small grey — the PO sheet itself is not rewritten (history and audit stay true). The 8 old codes with no Vasy twin
   stay as they are, tagged "not in Vasy".
5. Request form / PO Builder search: only Vasy codes → one product, one code.
6. Product data check: old-code list kept from the Old Code Map; columns for master values removed (tab layout kept).

## Decisions needed from the owner
- **D1** Option A, B or C? (recommended A)
- **D2** Backup: frozen one-time copy (recommended) or keep the old list updating every night?
- **D3** Sub-category: Vasy has no sub-category (sku_master had one for 3,341 products). Use Vasy "department" in that place,
  or leave it blank?
- **D4** Old codes on existing PO lines: show the Vasy code with "was <old code>" (recommended, display only), or rewrite
  the 13 lines in the sheet to the Vasy code?
- **D5** Does anyone or anything else still use the old Google master sheet? (If yes, separate task.)

## Not in this change
- Vasy master rate vs batch rates side by side (R109) — needs Vasy's answer on what the API returns and a batch-rate source.
- V2 builds its own product data from the raw Vasy extract (Neon); this is the small V1.1 fix until then.

## Owner decisions (8 Dec 2026, 21:16)
- D1: **Option A** — Products tab rebuilt from Supabase (Vasy codes) only.
- D2: **Frozen one-time backup** copy of the current Products tab.
- D3: "I want the sub-category to be updated. What's the plan for that?" → plan below.
- D4: **Show the Vasy code with "was <old code>"** (display only; PO sheet not rewritten).
- D5: **No one else uses the old Google master sheet.**

## D3 — sub-category plan (checked 8 Dec 2026)
Facts:
- Vasy does keep a sub-category per product (256 sub-categories). Its bulk product lists (products, productlist,
  products_inventory → erp_snapshot) do NOT include it. It comes only (a) on every purchase bill line (FTP
  purchase_bill_data / API purchase-item-register) and (b) in Vasy's per-product "product details" call (5 products per
  call, ~9 s → ~7 hours for all 14,143 codes once). Seen in the V2 raw store (Neon vt-raw-api, raw.responses).
- Coverage of the 7,364 Vasy products today: latest Vasy bill 2,044 · old sku_master value 3,341 (for codes still in Vasy,
  it matches the Vasy bill on 1,973 of 1,983 = 99.5%) · Vasy product export 83 · any of these 3,431 (47%).
- "product details" also returns the batch lines (purchase price, landing cost, MRP per batch) → the same pull feeds R109.

Step 1 — in V1.1.15 (automatic every night): sub-category = latest Vasy purchase bill → Vasy product export → old sku_master
value (only for codes that still exist in Vasy) → blank. Department (Vasy) is shown too. Product data check gets a
"no sub-category" filter + Excel, so missing ones can be filled in Vasy; whenever a product is bought again its current Vasy
sub-category flows in.
Step 2 — complete and always current, from Vasy itself: the V2 extractor (Neon) pulls "product details" for every product
once (~7 h), then only new / changed products each night (V1 makes no new Vasy calls — V1 API freeze, 6 Dec). The purchase
sheet's nightly sync then reads sub-category (and batch rates for R109) from Neon with a read-only login. Needs: the V2
chat adds the product-details pull; the owner's OK for the purchase sheet to read Neon.
