# V1.1 automated checks

Run everything (from the repo root):

```
bash purchase-intelligence-v1.1/tests/run_all.sh
```

It copies the Apps Script files and the dashboard from this repo into a temporary folder and runs them
with a fake Google Sheets (server) and a simulated browser (dashboard). Nothing touches the live sheet.

| File | What it checks |
|---|---|
| `server/harness.js` | Fake SpreadsheetApp / PropertiesService / LockService; loads the server files. Base for the others. |
| `server/hconv.js` | `v11SelfTest` (42 checks) and `v11BillSelfTest` (54 checks) on the fake workbook. |
| `server/hprod6.js` | [V1.1.15 R110] products 2.0: only Vasy codes, one-time frozen backup, one-time Old Code Map, sub-category step 1 (Vasy bill → export → old list), department, oldCodes in productSync, sku_master / Supabase down. (`hprod4.js` and `hprod5.js` tested old codes as products and were removed.) |
| `server/hconv5.js` | Lot conversion dry run / apply / second apply / undo, PO-code correction, "correct product" refusal on a locked bill. |
| `dashboard/t28.js` | Shipment entry PO picker, bill w/wo split, charges list, PO-builder unit + search. |
| `dashboard/t29.js` | Product search (owner examples "r3h", "brf10npp"). |
| `dashboard/t30.js` | incl / excl GST labels, upload file values (cost grossed up, selling as typed). |
| `dashboard/t31.js` | "Correct product" from PO edit only. |
| `dashboard/t32.js` | Delete buttons call the right server action. |
| `dashboard/t33.js` | Serial numbers on shipment lines, MI number from the bill → "MI uploaded". |
| `dashboard/t34.js` | Typing two digits in the bill w / wo qty. |
| `dashboard/t35.js` | Sort + filter on the Shipments and Bills lists. |
| `server/hprod_nomrp.js` | A product that is in Vasy with MRP 0 is listed first in the sync report. |
| `dashboard/t36.js` | Fund planning: "has" filter (pending / in transit / received / not sent), only-those-lines totals, order by on the home page, supplier multi-select. |
| `dashboard/t37.js` | Bill: Total qty column, red MRP boxes + warning, MRP taken from an earlier bill. |
| `dashboard/t38.js` | Workflow menu per mode, All POs quick views / row actions / own filters, Shipments + Bills quick views, closed POs only in History. |
| `dashboard/t39.js` | Entering the dashboard shows the new menu; old buttons hidden; mode chip "Operations". |
| `dashboard/t40.js` | V1.1.8 phase 3: Today sections, Ask dad list per supplier, answer log (one PO / all POs of a supplier), bill-in-group flags, WhatsApp text, follow-up calendar, PO progress strip, bills next step, All POs panel, Lead time & MOQ save / reload / chunking, Operations hides supplier names. |
| `dashboard/audit2.js` | Opens every screen / window / view with sample data and presses every button; 0 problems expected. |

The self-tests inside `ShipmentApi.gs` / `BillApi.gs` refuse to run on any workbook except the old TEST copy.
| `dashboard/t42.js` | V1.1.9: View only / Operations PIN, shipment and bill view-first windows (search, edit, history), overview drill lists, Board cards, discussed / promise score / escalate, lead time + MOQ + duplicate warning in New PO, request on-order info, bulk send / close, auto expected date, since yesterday, tab count, fix list, menu search. |
| `server/hhist.js` (+ `server/hbase.js`) | Server 2.8: Operations PIN tier (needs the Management PIN), `history` route, "what changed" notes on shipment and bill edits. |
| `dashboard/t43.js` | V1.1.9c: connection window over any screen, one save at a time, automatic retries, "not saved" window keeps the draft, connecting sends the waiting save. |
| `server/hspeed.js` | Server 2.8: sheet reads / cells per save, the save reply equals a fresh read, the read cache is off after each request. |
| `dashboard/t48.js` | [V1.1.14 R108] Product data check without the master sheet: summary, tiles, selling beside MRP, Excel columns, failed-sync warning, older sync still shown. |
| `dashboard/t49.js` | [V1.1.15 R110] Vasy code with "was <old code>" on old PO lines, By product merged, Product data check (old-code list, no sub-category, department). |
