# Purchase Intelligence V1.1 — Data Model additions ("Vaigai")

All four tabs live in the **po request live** workbook. Existing V1 tabs are unchanged.
Columns marked (text) are forced to plain text so codes / IDs / dates are not converted by Sheets.

## Shipments — one row per physical shipment
| Col | Header | Notes |
|---|---|---|
| A | Shipment ID (text) | created by the dashboard; retry-safe upsert key |
| B | Shipment No (text) | `SH-YYYYMMDD-NN`, server-assigned, never reused |
| C | Supplier | |
| D | Ship Date (text) | |
| E | Transport | optional |
| F | LR No | optional |
| G | Expected Delivery (text) | |
| H | Status | In Transit · Arrived · Cancelled |
| I | Note | |
| J–L | Created At · Updated At · By | |
| M–N | Arrived At · Arrived By | set by "Mark arrived" (interim V1.1-06) |

## Shipment Allocations — one row per shipment × product × destination
| Col | Header | Notes |
|---|---|---|
| A | Allocation ID (text) | `<shipmentId>-<n>` |
| B | Shipment ID (text) | |
| C | Type | PO · EXCESS · OFFPO |
| D | PO Number (text) | required for PO, optional for EXCESS, blank for OFFPO; same PO numbers as PO Tracking (incl. …w / …wo split children) |
| E | Canonical Code (text) | code without trailing "/" |
| F | Item Code (text) | |
| G | Item Name | |
| H | Qty | |
| I | Suggested Qty | what the oldest-PO-first suggestion proposed |
| J–L | Note · Updated At · By | |
| M | UOM | per product on this shipment |
| N | Returned | [V1.1.2] qty sent back (converted V1 lots); received = Qty − Returned |

## Bills — one row per supplier bill (w + wo)
A Bill ID · B Bill No (`BL-YYYYMMDD-NN`) · C Supplier · D Bill Date · E Supplier Bill No (w) · F Supplier Bill No (wo) · G Round Off (w) · H Round Off (wo) · I Charges JSON `[{name,amount,gst,lane}]` · J Totals JSON · K Status · L Ready At · M MI No (w) · N MI No (wo) · O MI At · P MI By · Q MI Override · R Vasy Bill No (w) · S Vasy Bill No (wo) · T Vasy Bill At · U Vasy Bill By · V Note · W Created At · X Updated At · Y By

Status (derived): Draft → Ready (file downloaded) → MI Uploaded → Bill Generated. Any MI / Vasy number = locked.
The dashboard shows "billed" only when every side the bill has (w / wo) carries a Vasy bill number.

## Bill Lines — one row per bill × shipment × product
A Line ID · B Bill ID · C Shipment ID · D Canonical Code · E Item Code · F Item Name · G PO Ref · H Qty (w) · I Rate (w) · J Qty (wo) · K Rate (wo) · L Tax % · M Upload as / · N Upload Code · O MRP (w) · P Selling (w) · Q MRP (wo) · R Selling (wo) · S Note · T Updated At · U By

## Script Properties (new)
- `V11_LOT_LOCK` — `on` refuses NEW V1 lots on the server (edits to existing lots still work).
- `V11_SEQ_SH-YYYYMMDD-`, `V11_SEQ_BL-YYYYMMDD-` — permanent per-day counters (automatic).

## How quantities are derived (`shpQtyByPoCode_`, key = PO Number | canonical code)
- shippedPO = V1 lot lines + V1.1 PO allocations (live shipments) → drives **pending**
- excess = V1.1 EXCESS allocations naming the PO
- shipped = shippedPO + excess → drives **in transit**
- received = V1 lots marked received (qty − return) + V1.1 arrived shipments (PO + EXCESS)
- The Receipts tab is NOT used for quantities (it repeats rows on every lot save and logged shipped qty as received).

## V1.1.2 additions
- **Products** tab gains L GST Selling · M NonGST Selling · N Unit · O GST % · P Source. MRP + Selling are **incl GST** (Vasy); Price columns are cost **excl GST** (master). Built by `syncProductsV11_()` from Supabase `sku_master` (name, brand, category, sub-category, unit, w / wo codes) + `erp_snapshot` (Vasy MRP, selling, GST %, unit per item code); master sheet fills anything missing.
- **Lots** column U "Converted To" — the V1.1 shipment ID (`CONV-<lotId>`) after `v11LotConvertApply`. Every lot reader skips these rows; clearing U restores the lot.
- Converted lots → Shipments `CONV-<lotId>` (number `SH-<lot date>-NN`), allocations PO (or EXCESS for lines not on the PO), Returned kept; bills `CONVB-<lotId>` only for lots with billing data (supplier bill nos, split, charges, MI-ready / uploaded / Vasy bill). Uploaded lots get MI "V1" and Vasy "V1:<bill or uploaded date>" (locked).
- Report tabs (rewritten each run): "V1.1 Product Sync Report", "V1.1 Conversion Report", "V1.1 Speed Check".

## V1.1.8 additions — PO Meta used for follow-up and supplier terms (no new sheet, no server change)

| PO Meta part | Meaning from V1.1.8 |
|---|---|
| Snooze Until (col F) | **Next follow-up date** of the PO. Until that day the PO stays off the "Ask dad" list. |
| Notes JSON (col G), plain items `{text, due, done, at, by}` | To-dos (unchanged). |
| Notes JSON, `{kind:'call', outcome, date, text, at, by, done:true}` | Dad's answer: `promised` (date = promised dispatch), `shipping`, `noanswer`, `delayed` (reason in text, optional new date). |
| Notes JSON, `{kind:'ship', sid, bill, next, text, at, by, done:true}` | Shipment flag, kept on the shipment's first PO: `bill` = `group` (bill is in the WhatsApp group) or `personal` (on dad's phone, to forward); `next` = ask again on. |
| Rows with PO Number `~ST|<supplier>|1`, `|2` … | **Lead time & MOQ** for that supplier: Notes JSON = `[[code, lead days, MOQ, date, by], …]`; code `*` = the supplier's usual lead time for all products. Each row ≤ 40,000 characters. Not POs — never delete by hand. |

## V1.1.9 / server 2.8 additions

- Script Property **`VT_PIN_OPS`** — hash of the Operations PIN (set from the dashboard in Management mode; `security` GET returns it as `opsHash`).
- Route **`history`** `{entity:'Shipment'|'Bill'|'PO', id}` → `{ok, id, history:[{at, user, action, field, oldV, newV, note}]}` from the **Audit Log**, newest first (max 200).
- **Audit Log** note on `SHIPMENT_UPSERT` / `BILL_UPSERT` edits: `"<n> allocation(s) · changed: LR "" → "LR77"; 111 on PO-A qty 10 → 12; added …; removed … · reason: …"`. Old = `updated` on edits, blank on create.
- Browser storage (per PC): `vt_ops_ok` (this PC unlocked Operations), `vt_ask_disc` (suppliers discussed today).

## V1.1.12 — Products tab (products 1.3, R106)

Columns A–P unchanged in position. Appended: Q HSN · R Stock w · S Stock wo · T Last Purchase (yyyy-mm-dd, latest Vasy purchase bill) · U Master Name · V Master MRP w · W Master MRP wo · X Master Cost w · Y Master Cost wo · Z Check (differences, "; " separated) · AA Vasy Updated · AB Cost Source ("Vasy bill" / "Master" / blank).
- G GST Price / I NonGST Price = cost excl GST from the **last Vasy purchase bill** (Supabase `purchase_bill_data`, rate after discounts) for the w / wo code; the master cost only when Vasy has no bill.
- Check values: not in Vasy · not in master · name differs · MRP w differs (>1%) · MRP wo differs · cost w differs (>5%) · cost wo differs · no MRP in Vasy · inactive in Vasy.
- `syncProducts` uses Supabase unless Script Property `V11_PRODUCTS_SB` = off. Optional tables `stock_live` and `purchase_bill_data` can be refused without stopping the sync (the report says so).
- Data reply (`api=data`) carries `productSync` {at, count, source} from Settings rows 4, 5, 7.

## V1.1.13 — Products tab (products 1.4, R100)

Column AC **Vasy Code**: for a product that has no Vasy item for either code ("not in Vasy") and whose name matches exactly one
product that IS in Vasy, the code of that Vasy product; Check then includes "old code". Blank otherwise.
## V1.1.15 — Products tab (products 2.0, R110): Vasy codes only

- One row per Vasy canonical code (erp_snapshot w + wo pair). Old codes from the old master sheet / sku_master are NOT rows.
- 31 columns: the 29 of products 1.5 + **AD Department** (Vasy) + **AE Subcategory From** (Vasy bill · Vasy export · old list · blank).
- E Subcategory: latest Vasy purchase bill (purchase_bill_data.sub_category) → Vasy product export (product_data) → old sku_master
  value, only for codes still in Vasy → blank. "-" counts as blank.
- P Source = "Vasy". AC Vasy Code and U–Y Master columns are blank.
- Check flags: no purchase bill (info) · no MRP in Vasy · inactive in Vasy · no sub-category (info).
- Tab **"Old Code Map"** (built once, then frozen; `rebuildOldCodeMap` rebuilds it by hand): Old Code · Old w code · Old wo code ·
  Old product name · Vasy Code (same normalised name, only when exactly one Vasy product has it) · Vasy product name · Note.
  Sent to the dashboard as `productSync.oldCodes = [[old, vasy, oldName], …]`.
- Tab **"Products backup 2026-12"**: frozen copy of the Products tab as it was before products 2.0 (Script Property
  `V11_PROD_BACKUP_DONE` = when it was taken).
- PO Tracking / PO docs keep their original codes; the dashboard maps old codes to the Vasy code for display, prices and upload.

## V1.1.14 — Products tab (products 1.5, R108): the Google master sheet is retired

- The product sync reads **only Supabase** (sku_master, erp_snapshot, stock_live, purchase_bill_data). The old master sheet (`1fVUY4Jinmlov…`, gid 2046213878) is no longer opened; `V11_PRODUCTS_SB` is no longer read.
- Same 29 columns. U Master Name · V–W Master MRP · X–Y Master Cost are always blank. P Source = "Supabase". AB Cost Source = "Vasy bill" or blank.
- MRP / selling: Vasy only (0 / blank stays blank → "no MRP in Vasy"). Cost: last Vasy purchase bill only (bills from 1 Apr 2024), else blank.
- Check values now: not in Vasy · no purchase bill (info, not a warning) · no MRP in Vasy · inactive in Vasy · old code.
- Supabase unreadable → the Products tab is left as it was; Settings B7 = "NOT synced <date> — Supabase could not be read (…)"; B4 (Last product sync) not moved.
- Rates: erp_snapshot gives one MRP + one selling per code. Vasy also keeps batch rates (per purchase) — not in Supabase yet (R109).

PO Meta notes kinds used by PO History (V1.1.11+): `close` {result, reason, rk, note, link, linkId, override, steps, tot, lines[{d,i,c,o,r,t,x}], back}, `reopen`, `covers`, `covok`.
