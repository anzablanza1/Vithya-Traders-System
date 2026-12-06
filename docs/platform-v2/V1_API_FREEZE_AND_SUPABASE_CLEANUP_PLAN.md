# V1 API freeze + Supabase cleanup — plan

Date: 2026-12-06 | Status: **PROPOSED — nothing changed yet.** Register prefix `RX-` (continues `RAW_EXTRACTION_PLAN.md`).

## Owner decisions (2026-12-06)
- D-RX-F: stop every V1 Vasy API job **except one small nightly product + stock refresh** (keeps the live Purchase V1.1 dashboard correct).
- Invoice / receivables data may stop updating.
- Owner wants Supabase reduced to FTP data only (free plan, storage nearly full) until V2 architecture is final; "otherwise give another plan".

## Facts checked (read-only, 2026-12-06 ~23:55 IST)
- Database size **422 MB of the 500 MB free limit**. 52 tables, 43 views, 0 materialised views.
- FTP loader is live: `vt_ftp_replace_document_v2` writes FTP tables and records versions in `vt_ftp_document_versions` / `vt_ftp_document_shrink_audit` (last write 2026-12-06 02:30 IST). No table triggers exist.
- Live V1.1 dashboard reads only `purchase_bill_data` (FTP), `erp_snapshot`, `stock_live`, `sku_master`.
- `sales_data` (FTP) is the largest table (161 MB, 246k rows); its table comment ("rolling ~14-day window, 13,070 rows") is out of date — the loader keeps every row now. It grows ~0.5 MB/day.
- `sales_history` sources: API-2425 57,564 · API-AUGGAP 2,973 · API-AUGGAP2 3,370 · API-FAILOVER 2,959 · SHEET-2526 131,487 · SHEET-2627 59,047.
- The Claude scheduled task "Supabase" (daily Vithya Pulse report) is already paused since 2026-09-18 — no action needed.

## Table plan
### KEEP (~242 MB)
| Group | Tables |
|---|---|
| FTP raw (13) | sales_data, purchase_bill_data, material_inward_data, stock_adjustment_data, cash_receipt_data, bank_receipt_data, cash_payment_data, credit_note_data, purchase_return_data, vendor_data, product_data, product_consumption_data, expense_register_data |
| FTP loader machinery | vt_ftp_document_versions, vt_ftp_document_shrink_audit, functions vt_ftp_replace_document, vt_ftp_replace_document_v2 |
| Needed by live V1.1 | erp_snapshot, stock_live, sku_master |
| Helper functions (no data) | vt_date, vt_num, vt_month |

### BACK UP TO DRIVE, THEN DROP (~170 MB freed → ~250 MB used)
| Kind | Tables | Rows | Size |
|---|---|---|---|
| Sales backfill (API + year sheets) | sales_history | 257,400 | 107 MB |
| API failover sales | sales_ftp_gap | 34,465 | 18 MB |
| Invoice register (API) | sales_invoice | 41,547 | 14 MB |
| Derived analytics (rebuildable) | inventory_sku_analytics, inventory_sku_monthly_demand, purchase_sku_analytics, purchase_sku_supplier_analytics, sku_alias_map | ~89k | ~25 MB |
| API masters | customer_master, supplier_master | 1,784 / 717 | 1.4 MB |
| **Uploaded / manual — not re-pullable** | receipt_register, customer_ledger_snapshot, customer_invoice_outstanding, customer_opening_balance (2 sign-offs), ops_pipeline_snapshots, inventory_settings, analytics_refresh_log | ~13k | ~2.5 MB |
| Staging / scaffolding | vt_product_source_staging, data_sync_state, vt pre-V2 PO + policy tables (po_*, purchase_request_lines, purchase_buyer_override, *_policy, inventory_demand_exception_review, analytics_data_quality_issue) — all empty except staging | ~340 | <2 MB |
| Views + functions | all 43 views; functions refresh_po_analytics, vt_party_name, vt_doc_no | — | 0 |

## Safe sequence (each step needs owner go-ahead)
1. **RX-020** Run `whatIsLive()` in the V1 BI Apps Script project; commit its output to Git (exact trigger list for a later restore).
2. **RX-021** In the V1 BI project's Triggers page: delete every trigger except `refreshErpSnapshot` (daily) and `ftpFailoverCheck` (03:00, pushes stock + products to Supabase). Replace the 30-minute `pullStock` trigger with two daily `pullStock` triggers (~01:30 and ~02:00, a full stock pass needs two runs). No code change. Edge case: if FTP is down, `ftpFailoverCheck` will also try an API sales gap-fill into `sales_ftp_gap`; after that table is dropped the attempt fails harmlessly and is logged (stock/product push runs first).
3. **RX-022** Save every view/function definition (SQL text only, no data) to `supabase/v1-archive/` in Git.
4. **RX-023** Backup script (one-time Apps Script, reads Supabase, writes CSV files to a private Drive folder). Verify row count of every file = table count. No Vasy calls, no Supabase writes.
5. **RX-024** Drop the listed tables/views/functions in one migration. Show before/after table list, row counts and database size.
6. **RX-025** Next morning: confirm FTP load still worked, and the V1.1 dashboard still shows products, stock and costs.

## Alternative if the owner prefers not to delete yet
Keep everything; only stop the V1 API jobs. Space then grows ~0.5 MB/day (≈150 days of headroom). Drop `sales_history`/`sales_invoice`/`customer_master` only after V2 has re-pulled and verified the same periods from Vasy.
