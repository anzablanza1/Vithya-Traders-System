# Purchase Intelligence V1.1 — Project State

Status: LIVE — release "Vaigai" **V1.1.14** (server 2.10, products 1.5), owner confirmed 4 Dec 2026 (staff deployment version number not reported yet) · before that V1.1.9c (server 2.8), 14 Oct 2026 · old V1 frozen at version 36

**Pending work, decisions and the owner's to-do list: `NEXT_STEPS_V1_1.md`.**

New chat? Read `START_HERE_V1_1.md` first, then `NEXT_STEPS_V1_1.md`.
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
- Server: server 2.10 (LiveApi 7.2 file) + products 1.5 (Supabase only — the Google master sheet is no longer read, R108). Files: Code, LiveApi 7.2, goodscheckapi, ShipmentApi, BillApi, ProductsApi, ShipmentTools, RegisterApi, Untitled.
- Dashboard: `VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.14 · Vaigai"), distributed as a file to each PC.
- Script Properties: `V11_LOT_LOCK = on` (no new V1 lots), `V11_PRODUCTS_SB = on` (products from Supabase, master sheet as fallback; daily sync at ~5 am — from products 1.5 / V1.1.14 the master sheet is retired and this property is no longer read), counters `V11_SEQ_…`, `V11_CONV_CODEFIX` (record of PO code corrections made by the lot conversion).
- Tabs added: Shipments, Shipment Allocations, Bills, Bill Lines, V1.1 Product Sync Report, V1.1 Conversion Report (and V1.1 Speed Check when run) — see `DATA_MODEL_V1_1.md`.
- Owner requests and bugs are numbered in `OWNER_REQUEST_REGISTER_V1_1.md` (R01–R109; next free number R111).

## Test environment

V1.1.1 onwards were tested in simulation first, then on a separate trial deployment of the LIVE project before the staff deployment was updated. A separate TEST copy of the live workbook ("po request live v1.1") with its own Apps Script deployment and its own API token. Every change is built and tested there first, then copied to LIVE. Dashboard testing uses a separate Chrome profile.

## Current next items

The full, current list (owner to-dos, decisions needed, build order) is in **`NEXT_STEPS_V1_1.md`**. In short (4 Dec 2026):

- LIVE: V1.1.14 (contains V1.1.10–V1.1.13). Owner to send the staff deployment version number.
- Built and tested, waiting for LIVE check: V1.1.15 + products 2.0 (R110 — Vasy codes only, Old Code Map, frozen backup, sub-category step 1). Step 2 requested from V2.
- Decisions needed: R107 lock public Supabase views · R100 make old codes inactive · R109 scope (master vs batch rates).
- Next builds: R101 (old closed POs loaded on demand) → R109 (after the owner's answers) → R41 → V1.1-06 Goods Check with rejections → V1.1-07 Vasy validation → V1.1-08 / 09.
- Supabase restructuring is a V2 decision (owner, 4 Dec 2026).
