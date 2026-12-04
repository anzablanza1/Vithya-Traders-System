# Purchase Intelligence V1.1 — Project State

Status: LIVE — release "Vaigai" V1.1.9c (server 2.8, products 1.2), staff deployment updated 14 Oct 2026 (previous: version 7 = V1.1.6) · old V1 frozen at version 36

New chat? Read `START_HERE_V1_1.md` first.
Branch: `purchase-v1.1-transition`

## Baseline

V1.1 starts from the frozen Purchase Intelligence V1 v8.6 / Noyyal baseline.

The V1 archive remains immutable.

## Purpose

Deliver the operational Shipment → Bill → Goods Check improvements immediately while the clean V2 platform is designed and built separately.

## Development rule

For V1.1, prefer the smallest safe implementation that works with the existing live Apps Script / Google Sheets / HTML architecture.

Do **not** redesign the whole platform inside V1.1.

If a requirement would force a risky deep rewrite, record it and defer that part to V2 unless the owner explicitly approves the risk.

## Relationship to V2

The business behaviours validated in V1.1 may later become V2 requirements.

The V1.1 physical implementation is only a reference/design candidate for V2 unless separately approved in active V2 docs.

## What is live

- LIVE sheet `1SuQsKP9JwE4DGk8RELGdqMpfQjquVhK_vWC6pmIcJfE`, Apps Script `1R3cGa6vgyOkdwF3qFsZ38Tmu48YXBe0qLnyg3ArmEM2TeGWSbfczRNT9` (a new copy of the old live sheet; the old V1 is frozen — token changed, access owner-only).
- Server: ping label `V1.1 "Vaigai" · server 2.7`. Files: Code, LiveApi 7.2, goodscheckapi, ShipmentApi, BillApi, ProductsApi, ShipmentTools, RegisterApi, Untitled.
- Dashboard: `VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.6 · Vaigai"), distributed as a file to each PC.
- Script Properties: `V11_LOT_LOCK = on` (no new V1 lots), `V11_PRODUCTS_SB = on` (products from Supabase, master sheet as fallback; daily sync at ~5 am — from products 1.5 / V1.1.14 the master sheet is retired and this property is no longer read), counters `V11_SEQ_…`, `V11_CONV_CODEFIX` (record of PO code corrections made by the lot conversion).
- Tabs added: Shipments, Shipment Allocations, Bills, Bill Lines, V1.1 Product Sync Report, V1.1 Conversion Report (and V1.1 Speed Check when run) — see `DATA_MODEL_V1_1.md`.
- Owner requests and bugs are numbered in `OWNER_REQUEST_REGISTER_V1_1.md` (R01–R47).

## Test environment

V1.1.1 onwards were tested in simulation first, then on a separate trial deployment of the LIVE project before the staff deployment was updated. A separate TEST copy of the live workbook ("po request live v1.1") with its own Apps Script deployment and its own API token. Every change is built and tested there first, then copied to LIVE. Dashboard testing uses a separate Chrome profile.

## Current next items

0. R49 dashboard restructure — ALL phases LIVE (V1.1.7 → V1.1.9c, owner confirmed 14 Oct 2026). Next: closed POs out of every Track screen, clearer scope labels, MRP / selling price fill, close-with-reason + PO History redesign (plans).
0. Waiting for the owner's LIVE check (4 Dec 2026): V1.1.14 + products 1.5 (R108: master sheet connection removed — Supabase / Vasy only), which contains V1.1.10–V1.1.13 (server 2.10). R109 (Vasy master rate vs batch rates side by side) is recorded as separate work, plan first. Supabase restructuring is a V2 decision (owner, 4 Dec).
0. Earlier: V1.1.13 + products 1.4 (contains V1.1.10–V1.1.12, server 2.10). Supabase edge logs on 4 Dec show the purchase sheet's script reading stock_live and purchase_bill_data, i.e. products 1.3 was deployed; the dashboard's LIVE state is not confirmed. Next: R101 (load old closed POs on demand, server change); owner decisions pending: R107 security fix for public views, R100 making old codes inactive in Supabase.
0. R50 Apps Script clean-up — owner action.
1. R41 — product charge insight should also read V1.1 bill charges.
2. V1.1-06 — line-level Goods Check / receipt with rejections (replaces the interim "Mark arrived").
3. V1.1-07 — Vasy validation before upload.
4. V1.1-08 / 09 — exceptions view, Lot → Shipment wording.
