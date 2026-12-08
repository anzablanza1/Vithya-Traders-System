# V1.1.15 patch scripts — one file per owner request

Applied to the V1.1.14 source (commit 5df0f34) they rebuild the committed V1.1.15 files byte-for-byte.
A record, not something to run again.

| Script | Request | What it changes |
|---|---|---|
| r110_server.py | R110 | Apps Script products 2.0 (`Code.js`, `ProductsApi.js`): Products tab = Vasy codes only, one-time frozen backup, one-time Old Code Map, sub-category step 1, Department + Subcategory From columns, old-code map sent inside productSync — run with the apps-script folder as argument |
| r110_dash.py | R110 | Dashboard: old codes shown as the Vasy code with "was <old code>", looked up as the Vasy product, merged in By product, Vasy code in the upload; Product data check (department, sub-category, Old codes → Vasy); version chip V1.1.15 — run with the dashboard file as argument |

R110 step 2 (sub-category and batch rates for every product from Vasy's product-details call) is requested from the V2 work:
`docs/plans/R110_STEP2_REQUEST_FOR_V2.md`.
