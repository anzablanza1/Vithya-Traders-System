# V1.1.14 patch scripts — one file per owner request

Applied to the V1.1.13 source (commit c82fd6b) they rebuild the committed V1.1.14 files byte-for-byte.
A record, not something to run again.

| Script | Request | What it changes |
|---|---|---|
| r108_server.py | R108 | Apps Script products 1.5 (`Code.js`, `ProductsApi.js`): the Google master sheet is no longer read — run with the apps-script folder as argument |
| r108_dash.py | R108 | Product data check without the master sheet (Vasy / Supabase only); version chip V1.1.14 — run with the dashboard file as argument |

R109 (Vasy master rate vs batch rates side by side) is recorded in the request register only — no code yet.
