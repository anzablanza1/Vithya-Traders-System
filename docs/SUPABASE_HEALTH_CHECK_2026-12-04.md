# Supabase health check — 4 Dec 2026 (request R107)

Owner asked (30 Nov 2026): "what to do for supabase restart? inspect everything once again." Read-only inspection of project
`kssydapdfmkfufrqhwzp` on 4 Dec 2026 06:08 UTC. Nothing was changed.

## 1. What is fresh (loads every night)

| Table | Loaded by | Last load (UTC) |
|---|---|---|
| purchase_bill_data, sales_data, material_inward_data, cash/bank receipts, stock_adjustment_data | Hostinger FTP loader (≈21:00) | 3 Dec 21:00 |
| erp_snapshot (14,230 Vasy products), stock_live | main Apps Script `refreshErpSnapshot`, `nightlyStock` (≈21:34) | 3 Dec 21:34 |
| sales_invoice | `nightlyInvoiceSync` | 3 Dec 23:00 |
| sales_ftp_gap | FTP fail-over (only when FTP is late) | 1 Dec |
| vendor_data | FTP (file only when vendors change) | 28 Nov |

The latest purchase bill date in Supabase is 3 Dec 2026.

## 2. The tables that "stopped on 23 Sep" — there is nothing to restart

`sku_master`, `sku_alias_map`, `supplier_master`, `inventory_sku_analytics`, `inventory_sku_monthly_demand`,
`purchase_sku_analytics`, `purchase_sku_supplier_analytics`, `analytics_refresh_log` were all written once, between
20:51 and 21:10 UTC on 23 Sep 2026, by a separate pre-freeze chat (see `supabase/pre-v2-scaffolding/README.md`). No job,
trigger, pg_cron schedule or Edge Function was ever set up to refresh them (pg_cron is not installed; the only SQL
function, `refresh_po_analytics`, rebuilds the empty `po_*` prototype). They are documented as Platform V2 *design
candidates*, not approved models.

What the purchase dashboard needs from them:
- Products 1.3 / 1.4 read Vasy data directly (erp_snapshot, stock_live, purchase_bill_data — all fresh).
- `sku_master` only pairs w / wo codes, and every pair is simply `CODE` / `CODE/` (0 irregular pairs), so Vasy data can do it alone.
- 412 Vasy codes are missing from `sku_alias_map`; 396 of them were created after 23 Sep. Products 1.3+ already includes them.

**Recommendation:** do not restart or rebuild these tables for the purchase dashboard. Rebuilding them on a schedule is a
Platform V2 decision (Inventory work), to be specified there.

## 3. Other stale tables (main system, not purchase)

| Table | Last load | Why |
|---|---|---|
| customer_master | 31 Aug | `nightlyCustomers` refreshes the Customers sheet; the push to Supabase (`syncCustomersToSupabase`) has no trigger |
| customer_ledger_snapshot, customer_invoice_outstanding | 27 Sep | manual upload of the two Vasy outstanding reports (`loadBothReports`) |
| receipt_register | 4 Sep | manual (`syncReceiptsToSupabase` after `importReceipts`) |
| expense_register_data | 12 Oct | FTP expense file — check with Vasy whether it is still exported |
| product_data | 10 Oct | FTP ProductData deliberately disabled (see hostinger notes 21 Nov) |
| vt_ftp_document_shrink_audit | 11 rows | documents that came back smaller — still to be reviewed |

## 4. Security — needs a decision

Supabase's security advisor reports **35 critical "Security Definer View"** items; in total 41 views in `public` are readable
(and simple ones writable) with the public "anon" key, which bypasses the row-level security on the tables underneath:
customer 360, receivables, invoices, sales, purchase, stock, latest cost, reconciliation and others.
- No page in the repository contains the anon key, and in the last 24 h every request used the service-role key — so the
  risk is that the anon key is known to someone, not an observed leak.
- Fix prepared, **not applied**: `supabase/proposed/2026-12-04_lock_public_views.sql` (views run as the caller; the anon /
  authenticated roles lose their grants in `public`). Nothing in use today is affected. Waiting for the owner's OK.
- Also reported (warning): 5 helper functions without a fixed search_path (`vt_date`, `vt_doc_no`, `vt_month`, `vt_num`,
  `vt_party_name`) — low risk, fix together with the above in V2 clean-up.
- The FTP-writing functions (`vt_ftp_replace_document*`) are callable by the service role only — fine.

## Owner decisions — 4 Dec 2026 (afternoon)

- The owner will review this report himself. **Restructuring Supabase is a V2 decision** and will be worked on with V2 (stale main-system tables, one-time analytics tables, sku_master refresh).
- The security fix in `supabase/proposed/2026-12-04_lock_public_views.sql` is still **not applied** — it waits for an explicit owner OK.
- Products: erp_snapshot has every Vasy product (14,240 codes), so the purchase sheet's connection to the old Google master sheet is removed (R108, V1.1.14 / products 1.5).
- Vasy keeps a master rate and batch rates for the same product; Supabase today holds one MRP + one selling per code and no batch rates for most products. Showing both is separate work (R109).
