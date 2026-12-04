# V1.1.13 patch scripts — one file per owner request

Applied in this order to the V1.1.12 dashboard (commit be78f7e) they rebuild the committed V1.1.13 file byte-for-byte.
A record, not something to run again.

| Script | Request | What it changes |
|---|---|---|
| r99.py (+ p49_hist.js, the code it inserts) | R98 reasons · R99 · C3 · C4 | 16 close reasons in groups; the new PO History (tiles, filters, list, timeline, supplier scorecard, short products, monthly review, reasons, Excel); 📊 scorecard chips in Ask by supplier and the PO Builder; version chip V1.1.13 |
| r100_dash.py | R100 | Old-code clean-up list in Product data check; price fill uses the sync's Vasy code |
| r100_server.py | R100 | Apps Script products 1.4 (ProductsApi.js, Code.js) — run with the apps-script folder as argument |
