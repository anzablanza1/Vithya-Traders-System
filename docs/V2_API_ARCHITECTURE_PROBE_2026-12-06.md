# V2 architecture probe — Vasy raw API extraction
Date: 2026-12-06 | Status: discovery / handoff, not implemented

> Recheck done 2026-12-06 (later session): V1 callers recovered and the plan written in `docs/platform-v2/RAW_EXTRACTION_PLAN.md` (PROPOSED, awaiting owner approval). Continue from that file.

## Owner decisions and scope
- Read-only extraction ONLY. Do not create, update or delete any ERP data. POST report/list requests are allowed only when verified to be read-only.
- Existing FTP → Hostinger → Supabase ingestion is working per owner; leave it untouched. Do not replace or merge production tables during the probe.
- Sales and purchase registers were successfully pulled in V1; recover and reuse the existing working callers, auth, payloads, pagination and date logic, bypassing downstream transformations. Do not reinvent or assume endpoint parameters.
- First capture all accessible API data unchanged, in independent Google spreadsheet FILES per dataset (split large transaction datasets by financial year/branch as necessary), alongside complete original JSON responses. Sheets are inspection views, not the lossless source. No deduplication, filtering of inactive/zero stock, field renaming, type coercion, joins or business calculations. Preserve nulls, nested arrays, IDs and duplicates in original JSON. Use raw-value writing and protect against spreadsheet formula interpretation. Keep credentials out of files/logs/GitHub.
- Final V2 database architecture is NOT approved yet; decide after actual sample and full extraction audit. Existing scope: FY25–26 and FY26–27 through pull date; FY24–25 sales backfill only unless explicitly expanded. Current master/stock full snapshots. Discover both branches, do not assume 21024 is the only one.

## Sources and prior implementation
- Owner supplied official directory: https://vasyopenapi.apidog.io
- Documentation mirror/index identified in discussion: https://docs.vasyerp.com/ and https://docs.vasyerp.com/llms.txt
- Existing repo: docs/ERP_INTEGRATION.md on v2-development (read during probe). Base https://api.vasyerp.com; api-token header, token in Apps Script Properties. Existing jobs refreshSalesRecent, refreshPurchaseRegister, refreshInvoicesRecent, nightlyInvoiceSync, refreshErpSnapshot, refreshCostCurrent, nightlyStock, FtpFailover.gs. Recover exact source paths and callers in next chat; not yet inspected.
- Historical rate limit ~5/min, 429 cooldown ~60s, report page cap 500, invoice list cap 100, customer cap ~50 (verify live). ISO UTC dates. Historical receipt-specific endpoints returned 403; invoice detail receipt[] available. Existing API jobs share capacity; do not disrupt.
- Old docs say product FTP is changed-product delta; owner observed only new creations, no edits. Old docs say stock dates are reporting periods, public docs reportedly describe modification filtering. Test rather than assume. Public docs paths may include /api/v1 prefix absent in older callers: verify exact working URLs.

## Published endpoint inventory (discussion catalogue; verify against live index/schema before enabling)
33 retrieval entries, 8 excluded write/verification entries; counts refer to documentation entries, not necessarily unique paths.
Documentation URLs below use https://docs.vasyerp.com/ prefix.
| Dataset | Documentation slug | Known/claimed path or dependency |
|---|---|---|
| Branch | branch-list-37946546e0 | GET /api/v1/branch |
| Brand | brand-list-37946547e0 | master |
| Sub-brand | subbrand-list-37946548e0 | brand IDs |
| Category | category-list-37946549e0 | GET /api/v1/category |
| Subcategory | subcategory-list-37946550e0 | categoryId |
| Department | department-list-37946556e0 | GET /api/v1/department |
| Country | get-country-list-37946558e0 | master |
| State | get-state-list-37946559e0 | country IDs, verify |
| City | get-city-list-37946560e0 | state IDs, verify |
| Tax | get-tax-list-37946561e0 | master |
| Additional charge | get-additional-charge-list-37946562e0 | master |
| Users | created-by-37946570e0 | GET /api/v1/user |
| Recipes | get-all-recipe-37946569e0 | GET /api/v1/recipe, branchId |
| Product list | get-product-list-37946563e0 | GET /api/v1/products, limit/offset |
| Product by ID | get-product-by-id-37946564e0 | GET /api/v1/product/{productId} |
| Product inventory | products-with-inventory-list-37946565e0 | GET /api/v1/product/products-inventory, branchId, dates, paging |
| Product details with inventory | product-details-with-inventory-by-product-id-37946566e0 | GET /api/v1/product/details, productIds, branchId; test batch capacity |
| Variant list | product-variant-list-id-name-37946567e0 | GET /api/v1/productlist |
| Variant details | variant-details-by-variant-id-37946568e0 | GET /api/v1/product/variant-details/{productVariantId}, branch_id |
| Transporters | all-transporter-contact-list-40078584e0 | list |
| Customers | get-all-customer-list-37946551e0 | GET /api/v1/customers, branch_id, limit, offset |
| Contact by ID | get-contact-by-id-37946552e0 | contact IDs |
| Contact by mobile | get-contact-by-mobile-no-37946553e0 | lookup; sample then assess redundant calls |
| Suppliers | all-supplier-contact-list-37946555e0 | list |
| Sales item register | get-sales-item-register-data-37946571e0 | POST /api/v1/report/sales-item-register/invoice; V1 proven |
| Purchase item register | purchase-item-register-report-37946572e0 | POST /api/v1/report/purchase-item-register; V1 proven |
| Stock summary | stock-summary-report-37946573e0 | POST /api/v1/report/stock-summary |
| Stock transfer | stock-transfer-item-register-report-37946574e0 | POST /api/v1/report/stock-transfer-item-register |
| Consumption production | consumption-production-report-37946575e0 | POST /api/v1/report/consumption-production-report |
| Sales list | get-all-sales-data-37946576e0 | historical POST /api/v1/sales/get-all-sales-orders |
| Sales detail | get-sales-data-by-id-37946577e0 | GET /api/v1/sales/{id}, receipt[] |
| Order status | order-status-37946579e0 | lookup, verify read-only |
| Shipping details | shipping-details-37946580e0 | lookup, verify read-only |

Excluded: create contact, GST verification, update shipping, update payment status, update order status (two entries), create order, update due date. No writes to ERP.

V1 sales body: branch_list, from_date, to_date, limit, offset; list key salesItemRegisterData (verify wrapper). Purchase public docs reportedly dateFrom, dateTo, branchList, limit, offset; recover working V1 implementation before use. Invoice list key salesDataListDTOList. Product list data.products, inventory and variant list data.items (verify actual responses). Product detail batch may return latest batch price or variant master fallback, not full batch history. Product ID versus variant ID must remain distinct.

## Probe implementation plan
1. Recover V1 source and exact request contracts, identify auth configuration without exposing token, record endpoint method, URL, parameters, schema, pagination, permissions and dependencies. Validate official documentation count and paths. Read-only allowlist.
2. Sample each endpoint; branch master first, product/variant/contact/sales lists next, dependent detail lookups afterwards. Reports can run when branch IDs known. Sales and purchase use V1 proven calls. Record HTTP and business status, response keys, types, field names, count, sample completeness; distinguish empty from failure. Verify stock date semantics and product batch limits.
3. Central extractor, not 33 scripts: independent spreadsheet file per dataset; RAW_DATA (readable projection), RAW_RESPONSE_INDEX, FIELD_SCHEMA, PULL_LOG, ERROR_LOG. Control registry, queue, execution logs and completeness report. Store exact response body in restricted Drive files or equivalent durable raw storage; metadata separate. For large datasets split by FY/branch/page as needed, never truncate. Nested structures stay in JSON; spreadsheet projection explicitly documented.
4. Resumable pagination/checkpoints, shared conservative rate budget accounting for V1 jobs, backoff on 429, bounded retries, no silent skips. Checkpoint only after durable storage; record run ID, endpoint, branch, date window, sanitized parameters, offset/cursor, timestamps, HTTP status, record count, hash, storage location and completion status. Preserve repeated raw records; prevent retry-induced loss using request identity. Validate page coverage and branch/FY coverage.
5. After extraction only: inspect raw data and compare to FTP independently. Do not reconcile or modify production as part of this probe.
6. Future design option (not approved): raw_api responses (original text + JSONB), ingestion logs, staging, core, analytics; separate Hostinger worker or other runner if needed. Sheets initially for exploration. Determine scheduling and retention from actual request volume, limits and business needs.

## Gaps and next chat starting point
No authenticated calls, actual company data pulls, spreadsheets, new scripts, database migrations or ERP changes performed in this conversation. No complete field schema captured; endpoint catalogue is from discussion and needs re-verification against official index. Exact V1 purchase caller, second branch ID, API permissions, pagination termination, token scope and batch limits remain open. Missing standalone published APIs may include purchase orders, receipt/payment registers, outstanding ledgers, credit notes, purchase returns, stock adjustments, material inward, batch history and general ledger; inspect nested responses and FTP before concluding.
Start next chat by reading this file and docs/ERP_INTEGRATION.md, locating V1 API source (especially sales/purchase), then build the read-only raw discovery extractor. Do not start permanent V2 architecture or ERP write integration yet.
