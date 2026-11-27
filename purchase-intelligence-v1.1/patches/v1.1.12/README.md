# V1.1.12 patch scripts — one file per owner request

Each script makes exactly the change recorded under its R-number in `docs/OWNER_REQUEST_REGISTER_V1_1.md`
and `docs/CHANGE_REGISTER_V1_1.md`. They were applied in this order to the V1.1.11 dashboard
(`git show da8e61a:purchase-intelligence-v1.1/frontend/VT_Purchase_Intelligence_V1_1.html`) and rebuild the
committed V1.1.12 file byte-for-byte. They are a record, not something to run again.

| Script | Request | What it changes |
|---|---|---|
| r102.py | R102 | Bill window: Tab / Enter order w qty → w rate → wo qty → wo rate; cursor and scroll kept through redraws |
| r103.py | R103 | All POs / Fund planning preview & download: lines to include, columns in the preview, By-product Excel sheet |
| r104.py | R104 | A closed PO is marked "closed" wherever a shipment or bill lists it |
| r105.py | R105 | Size / number search ("3040", "30*40") matches neighbouring size parts only |
| r106_dash.py | R106 | Product fields from products 1.3, Analyse › Product data check, ⚠ in By product |
| r98b.py | R98 update | Operations may close; Purchase team may reopen; version chip V1.1.12 |
| r106_server.py | R106 | Apps Script: products 1.3 (ProductsApi.js, Code.js) and server 2.10 (LiveApi 7.2.js) — run with the apps-script folder as argument |
