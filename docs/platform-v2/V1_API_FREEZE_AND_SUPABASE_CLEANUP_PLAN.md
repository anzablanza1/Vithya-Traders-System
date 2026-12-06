# V1 API freeze + Supabase cleanup — plan

Date: 2026-12-06 | Status: **DONE 2026-12-07** (see Execution log at the end). Register prefix `RX-` (continues `RAW_EXTRACTION_PLAN.md`).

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

## Update 2026-12-07 — owner: no backup; keep sales history; delete gap-fill sales, analytics tables and views
RX-020 DONE: `whatIsLive()` output saved in `evidence/V1_BI_WHATISLIVE_2026-12-07.txt` (16 triggers).

### Cross-check: sales_history vs FTP sales_data (read-only, by voucher number)
- FTP `sales_data` now holds every month from **Apr 2025 to Dec 2026** (246k lines) — not a 14-day window.
| sales_history source | vouchers | also in FTP | identical (lines + amount) | only in history |
|---|---|---|---|---|
| API-2425 (FY24-25) | 16,975 | 9 | 9 | **16,966 vouchers · 57,484 lines · Rs 2.98 Cr — exists nowhere else in Supabase** |
| SHEET-2526 | 23,016 | 22,605 | 22,605 | 411 — all match FTP once leading zeros in the voucher no. are ignored (`VPOS2526/-299` = `VPOS2526/-00299`), Apr 1–8 2025 |
| SHEET-2627 | 9,772 | 9,771 | 9,708 | 1 odd voucher `VPOS2627/am0` (6 May 2026, 15 lines, Rs 5,221) — check in Vasy |
| API-AUGGAP / AUGGAP2 / FAILOVER | 1,583 | 1,583 | 1,577 | 0 |
- Where the same voucher differs (69 vouchers), FTP is the later copy (bills edited after the sheet/API pull).
- `sales_ftp_gap`: 6,162 vouchers (5 Sep – 4 Dec 2026), 6,160 also in FTP.
- Conclusion: FY25-26 and FY26-27 rows in sales_history are duplicates of FTP; only FY24-25 (API-2425) is unique.

### Revised proposal (awaiting owner yes)
- DROP: sales_ftp_gap; analytics tables (inventory_sku_analytics, inventory_sku_monthly_demand, purchase_sku_analytics, purchase_sku_supplier_analytics, sku_alias_map, analytics_refresh_log, analytics_data_quality_issue, ops_pipeline_snapshots, vt_product_source_staging); empty pre-V2 scaffolding (po_*, *_policy, purchase_request_lines, purchase_buyer_override, inventory_demand_exception_review, inventory_settings, data_sync_state); all 43 views; functions refresh_po_analytics, vt_party_name, vt_doc_no. No backup (owner decision); view SQL text saved to Git first.
- KEEP: FTP tables + loader machinery; erp_snapshot, stock_live, sku_master; sales_history; small uploaded/manual tables (receipt_register, customer_ledger_snapshot, customer_invoice_outstanding, customer_opening_balance) and API masters (sales_invoice, customer_master, supplier_master) until V2 replaces them.
- OPTION: trim sales_history to FY24-25 (API-2425) only — the other rows are FTP duplicates — then VACUUM FULL to release disk space.

## Execution log — 2026-12-07 (owner-approved)
Owner decisions: keep FY24-25 sales history, delete the rest of sales_history; delete receipt export and customer outstanding reports (can be re-downloaded from Vasy); no data backup; stock not used by the purchase dashboard → no stock refresh.

- **RX-021 (owner, done):** V1 BI Apps Script triggers deleted except `refreshErpSnapshot` and `ftpFailoverCheck`. No `pullStock`. `stock_live` is now frozen at its 2026-12-06 03:04 IST values (V1.1 does not use stock). `ftpFailoverCheck` still pushes erp_snapshot nightly; if FTP is ever stale its API sales gap-fill will fail harmlessly because `sales_ftp_gap` no longer exists (logged in Automation_Log).
- **RX-022 (done):** view/function SQL pointers + md5 fingerprints in `supabase/v1-archive/`.
- **RX-024 (done):** migration `rx024_drop_v1_views_analytics_gapfill_reports` dropped all 43 views, functions refresh_po_analytics / vt_party_name / vt_doc_no, and 28 tables: sales_ftp_gap, inventory_sku_analytics, inventory_sku_monthly_demand, purchase_sku_analytics, purchase_sku_supplier_analytics, sku_alias_map, analytics_refresh_log, analytics_data_quality_issue, ops_pipeline_snapshots, vt_product_source_staging, po_receipt_lines, po_shipment_lines, po_receipts, po_shipments, po_lines, po_headers, po_audit, po_sku_analytics, purchase_request_lines, purchase_buyer_override, purchase_sku_policy, purchase_sku_supplier_policy, inventory_sku_policy, inventory_settings, inventory_demand_exception_review, receipt_register, customer_ledger_snapshot, customer_invoice_outstanding.
- `DELETE FROM sales_history WHERE source <> 'API-2425'` (199,836 rows removed) then `VACUUM FULL sales_history`. Table comments on sales_history and sales_data updated.
- Kept on purpose (small, not mentioned for deletion): customer_opening_balance (2 owner sign-offs), data_sync_state (unknown writer, empty), sales_invoice, customer_master, supplier_master.

| | Before | After |
|---|---|---|
| Database size | 422 MB | **292 MB** (of 500 MB free) |
| Tables | 52 | 24 |
| Views | 43 | 0 |
| Functions | 9 | 6 (vt_date, vt_num, vt_month, vt_ftp_replace_document, vt_ftp_replace_document_v2, rls_auto_enable) |
| sales_history rows | 257,400 | 57,564 (FY24-25 only) |
| sales_data / purchase_bill_data / erp_snapshot / stock_live / sku_master | 246,157 / 12,265 / 14,240 / 7,333 / 8,208 | unchanged |

Full sales history for analysis = `sales_history` (Apr 2024–Mar 2025) + `sales_data` (Apr 2025 onward, FTP). Open item: voucher `VPOS2627/am0` (6 May 2026, Rs 5,221) existed only in the removed sheet copy — check in Vasy.

- **RX-025 (pending):** after the next nightly run, confirm FTP load (vt_ftp_document_versions advances) and erp_snapshot loaded_at advances; owner opens the V1.1 dashboard to confirm products and costs show.
