# VT Purchase Intelligence — CHANGE REGISTER · V1.1

> V1 is frozen. V1.1 is the transitional live-maintenance release.
> Clean V2 continues separately and may use a different implementation.

Owner: Anu / build-side AI
Status: ✅ Done · 🔧 In progress · ⏳ Pending · 🧊 Deferred · ❌ Dropped

---

## V1.1 goal

Fix the V1 limitation that assumes one Lot belongs to one PO.

The required live behaviour is:

- one physical Shipment may contain quantities from multiple POs;
- one PO may be fulfilled by multiple Shipments;
- Shipment entry is product-first;
- FIFO oldest-open-PO-first is a suggestion only;
- allocations are manually editable;
- Excess and Off-PO remain distinct;
- Shipment creation means In Transit, not Received;
- Bill is separate from Shipment;
- one Bill may draw from multiple Shipments and one Shipment may be split across Bills where required;
- Bill may be prepared before physical arrival;
- Goods Check / Receipt remains a separate arrival-verification step;
- Shipment Qty, Bill Qty and Receipt Qty remain independent;
- Accepted = Received - Rejected;
- existing W/WO, GST, charges, round-off, Vasy mapping and upload behaviour must continue unless explicitly changed.

## Important V1.1 implementation rule

The behaviours above are the target.

The **implementation does not have to reproduce the clean V2 architecture** if doing so would create unnecessary risk inside the existing V1 codebase.

V1.1 should use the smallest backward-compatible changes that safely deliver the behaviour.

Any V1.1 technical shortcut must be documented so future V2 work can distinguish:
- validated business behaviour;
- temporary V1.1 implementation compromise.

---

## V1.1 build plan

| ID | Work item | Status |
|---|---|---|
| V1.1-00 | Freeze V1 and create V1.1 branch/source/docs | ✅ Done |
| V1.1-01 | Data structures + server support for multi-PO Shipment allocations; preserve V1 compatibility | ✅ Done (Vaigai) |
| V1.1-02 | Backward compatibility / mapping for existing V1 Lots | ✅ Done (read-time mapping) |
| V1.1-02b | Convert V1 lots into V1.1 shipments (owner: all lots) — dry run, apply, undo | ✅ Tool LIVE (R09/R44, V1.1.2–V1.1.3) |
| V1.1-03 | Shipment Entry: product-first, FIFO suggestion, editable PO allocation, Excess/Off-PO | ✅ Done (Vaigai) |
| V1.1-04 | Derive Ordered / In Transit / Received / Pending without breaking current views | ✅ Done (Vaigai) — incl. 04a received-qty fix |
| V1.1-05 | Bill / Material Inward separated from Shipment while preserving W/WO/Vasy logic | ✅ Done (Vaigai) |
| V1.1-06 | Goods Check / Receipt separation and exception handling | 🔧 Interim only: "Mark shipment arrived" (all received + accepted). Line-level receipt / rejection pending |
| V1.1-07 | Vasy validation/generation from the V1.1 Bill workflow | ⏳ |
| V1.1-08 | Central operational exceptions where practical in V1.1 | ⏳ |
| V1.1-09 | User-facing Lot → Shipment terminology where safe | ⏳ |

## Sequencing

Default order:

`V1.1-01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09`

**Recorded change of sequence (owner-approved, Oct 2026):** 01, 02, 03, 04 (+04a) and 05 were built and tested together in a separate TEST workbook and released to LIVE as ONE combined release ("Vaigai"), because releasing Shipment Entry without Bills would have left staff unable to bill multi-PO shipments. A minimal interim of 06 ("Mark arrived") was included so new shipments do not stay In Transit forever.

The old Purchase Dashboard chat may recommend combining or simplifying steps if that is safer in the existing V1 architecture. Any such change must be recorded here before implementation.

---

## V1.1 change log

For every live change add:

### YYYY-MM-DD — V1.1-x
- Requirement:
- Files changed:
- Data/Sheet/API changes:
- Backward-compatibility impact:
- Deployment version / deployment ID reference:
- Tests performed:
- Result:
- Known issues:
- V2 learning / reference value:

No production change is complete until this log is updated.

---

### 2026-10 (go-live on the new LIVE copy) — V1.1-01 · 02 · 03 · 04 · 04a · 05 (+ interim 06) — release "Vaigai"

**Requirement**
- 01: store one physical shipment carrying several POs; Excess and Off-PO kept separate; every new shipment saved as In Transit.
- 02: existing V1 lots must keep working and keep being counted — no copying, no double counting.
- 03: Shipment Entry — supplier, then products; oldest-open-PO-first suggestion (w before wo); every number editable; "add a whole PO" with pending qty filled in; Ship lot from a PO (all pending or only ticked lines) opens the same entry; Excess (over pending, linked to a PO) and Off-PO (on no open PO); transport / LR optional; UOM per product; PO ordered qty never changed.
- 04: Ordered / In Transit / Received / Pending everywhere count V1 lots + V1.1 shipments; Excess counts as shipped / in transit (owner decision D1) but never reduces pending.
- 04a: Goods Check and request-app progress must stop reading the Receipts tab for "received".
- 05: Bill separated from Shipment — shipments are ASSIGNED to bills (many → one, one → many); w/wo qty + rate, GST %, MRP / selling per lane, charges with GST %, round-off per lane; stages Draft → Ready → MI uploaded (Vasy MI no. w / wo) → Billed (Vasy bill no. w / wo); "Download for Supplier Bill" on the bill and "Download for Material Inward" on the arrived shipment, same 18-column Vasy file, charges never in the file (listed for manual entry in Vasy); bill qty independent of shipment qty with a "recheck" flag.
- 06 (interim): "Mark shipment arrived" = everything received and accepted; reversible until an MI number is recorded.
- Delete rules (owner): PO ← Shipment ← Bill, one direction only. A PO with a shipment cannot be deleted / cancelled / split. A shipment on any bill cannot be deleted / cancelled / have a billed product removed — unassign it first (unassigning never deletes the shipment). A bill can be deleted only when empty. Any MI / Vasy number locks the bill until cleared (audited).

**Files changed** (`purchase-intelligence-v1.1/`)
- `apps-script/ShipmentApi.js` — NEW. Shipments + Shipment Allocations tabs, save / delete / arrive, validation, read-time V1-lot mapping (`shpLegacyAllocs_`), combined quantities (`shpQtyByPoCode_`), shipment dates for Goods Check, permanent number counter (`v11NextNo_`), server PO delete (`apiPoDelete_`), old-lot lock switch (`v11LotLocked_`), self-test `v11SelfTest` (TEST workbook only).
- `apps-script/BillApi.js` — NEW. Bills + Bill Lines tabs, save / stage / unassign / delete, locking, recheck warnings, self-test `v11BillSelfTest` (TEST workbook only).
- `apps-script/LiveApi 7.2.js` — additive: routes `shipment`, `shipmentDelete`, `shipmentArrive`, `bill`, `billStage`, `billUnassign`, `billDelete`, `poDelete`, `v11data`; `ping` returns `v11`; `data` also returns `shipments`, `shipAllocs`, `bills`, `billLines`; `apiLot_` refuses NEW lots when `V11_LOT_LOCK=on`; `apiRecord_` refuses removing / splitting a PO carried by a shipment. Nothing removed.
- `apps-script/goodscheckapi.js` — received / shipped from `shpQtyByPoCode_`; in-transit from TRUE received (uncapped); closed POs (and split children of closed parents) hidden; ship / expected / arrival dates merged from V1.1 shipments. Falls back to V1 behaviour if ShipmentApi is missing.
- `apps-script/Code.js` — `getLineProgress()` received / shipped from `shpQtyByPoCode_`; V1 fallback kept. Nothing else changed.
- `frontend/VT_Purchase_Intelligence_V1_1.html` — version chip "V1.1 · Vaigai"; new **Shipments** tab (🚚 Shipments / 🧾 Bills views), Shipment Entry, Bill screen, Material Inward screen; V1.1 shipments shown read-only on their POs; PO delete / cancel / split protection; PO delete now also deletes on the server; old "Ship lot" opens a V1.1 shipment; whole-PO virtual lot switched off; one-save-at-a-time overlay; fast V1.1-only refresh after saves.
- Unchanged: `RegisterApi.js`, `Untitled.js`, `appsscript.json`, `PORequest_index_V1_1.html`, everything under `archive/`.

**Data / Sheet / API changes** — see `docs/DATA_MODEL_V1_1.md`
- New tabs in "po request live": `Shipments` (14 cols), `Shipment Allocations` (13 cols), `Bills` (25 cols), `Bill Lines` (21 cols).
- New Script Properties: `V11_LOT_LOCK` (= `on` in LIVE after go-live), `V11_SEQ_SH-YYYYMMDD-` / `V11_SEQ_BL-YYYYMMDD-` (number counters, written automatically).
- Audit Log gains actions SHIPMENT_UPSERT / DELETE / ARRIVED / ARRIVAL_REVERSED, BILL_UPSERT / STAGE / UNASSIGN / DELETE, PO_DELETE.
- PO Tracking: a dashboard PO delete now removes that PO's rows (and its PO Meta row) on the server — before, deleted POs came back on the next sync.
- No change to existing tab columns, Supabase, Hostinger, cron, register pull.

**Backward-compatibility impact**
- Existing V1 lots: still open / split / upload / receive exactly as before; counted through read-time mapping. Creating NEW V1 lots is switched off (dashboard + server lock).
- Older dashboard files on staff PCs: still sync and read; any attempt to create a new lot is refused by the server with a "use the new dashboard file" message. Edits to existing lots still work.
- Goods Check / request app: numbers change deliberately — goods still on the road now show as In Transit (not Received), deleted lots no longer count, closed POs are hidden.
- Rollback: redeploy the previous LIVE version (V1 version 36 on the old sheet) and set `V11_LOT_LOCK` to `off`; the four new tabs can stay (V1 never reads them). Staff go back to the v8.6 file.

**Deployment** — LIVE Apps Script version — first deployment of the new LIVE project ("V1.1 Vaigai — server 2.4"); previous: V1 deployment **version 36** on the old sheet (frozen — token changed, access owner-only). Server label in ping: `V1.1 "Vaigai" · server 2.4`. Dashboard file: `VT_Purchase_Intelligence_V1_1.html` (chip "V1.1 · Vaigai").

**Tests performed**
- Phase 0 (TEST copy): baseline row counts; Receipts diagnostic — 531 repeated rows, 146 rows for 16 in-transit lots, 292 PO lines over-stated; all 179 lot-less "L…" rows belong to deleted lots (Audit Log), no history exists only in Receipts.
- Automated, on the real TEST workbook: `v11SelfTest` 42/42, `v11BillSelfTest` 54/54 (multi-PO, edit without duplicates, numbering never reused, validation rejects, over-allocation warning, PO qty untouched, bill from 2 shipments, one shipment on 2 bills with recheck, MI refused before arrival / override recorded, lock rules, delete order, arrival = received, full reversal, all existing tabs unchanged).
- 04a before/after comparison: 0 shipped changes, 77 received and 46 in-transit corrections, closed POs dropped from Goods Check; owner verified PO-31072603 (lot deleted, PO should have been deleted) and VTPO-20260722-002 (closed).
- Speed: V1 lot save 4.4 s vs V1.1 shipment save 2.9 s on TEST.
- Dashboard: simulated-browser regression on every step + owner checks in a separate TEST Chrome profile (2.2 → 2.6b), old-lot lock checked with the old v8.6 file, staff trial on two PCs (feedback good).
- LIVE checks after deploy: go-live on a new copy of the live sheet (LIVE sheet `1SuQsKP9JwE4DGk8RELGdqMpfQjquVhK_vWC6pmIcJfE`, Apps Script `1R3cGa6vgyOkdwF3qFsZ38Tmu48YXBe0qLnyg3ArmEM2TeGWSbfczRNT9`); owner confirmed all connections working; old V1 frozen.

**Result** — LIVE and in daily use (owner, Oct 2026).

**Known issues / follow-ups**
- V1.1-06 is interim: "arrived" = all received and accepted; no partial receipt / rejection yet.
- The main PO dashboard still uses the V1 "capped received" rule for OLD lots (an over-shipped, received old lot can show the extra as in transit); Goods Check is correct.
- Receipts tab is still written by the old lot-receive flow and still contains repeated rows; it is no longer read for quantities. Not cleaned (history).
- V1 lot numbering gaps / "*" provisional numbers remain on old lots; V1.1 numbers are server-assigned and never reused.
- PO-31072603 in LIVE still needs to be deleted by the team (its lot was deleted, the PO was not).
- `apiRegister_` is defined in both LiveApi and RegisterApi (pre-existing); `Untitled.js` → `whereAmI()` references a missing `API_TOKEN` (pre-existing, harmless unless run).
- Dashboard is still a file on each PC; an old file can still be opened (server lock protects the data).
- V1.1-02b (convert unfinished lots) pending owner decision.

**V2 learning / reference value**
- The validated chain is PO ← Shipment ← Bill with one-direction deletes and Vasy-number locking; model shipment allocations as (shipment, PO, product, type PO|EXCESS|OFFPO) rows.
- Never derive "received" from an append-only receive log that is rewritten on every save; derive from the receipt event itself.
- Numbers must come from the server at save time from a permanent counter, never from the client.
- Separate w / wo MRP and selling per bill line; charges belong to the bill but not to the Vasy item file.
- "Whole PO with pending qty" is the dominant entry pattern; product-first search is the exception path.

---

### 2026-10-06 — V1.1.1 (server 2.5) — R23 (part) · R24 · R29 · R30 · R33 · R35 · R36 (part) · R38 · R39 (static)

**Requirement** — owner request list after go-live (numbers in `OWNER_REQUEST_REGISTER_V1_1.md`): multi-select products from a PO (R24); w/wo auto-split on bills (R29); charge dropdown + typing (R30); Supabase register pull broken (R33, old V1 bug); PO-builder unit stuck on "nos" (R35, old V1 bug); search unreliable (R36, old V1 bug); colour contrast in the Shipments module (R38); faster saves (R23); check all buttons (R39).

**Files changed** — `apps-script/LiveApi 7.2.js` (register function renamed `apiRegisterSb_`, `register` route chooses Supabase or sheet by its parameters, V1.1 write replies carry the fresh V1.1 data `v11data`), `apps-script/ShipmentApi.js` (version label 2.5), `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.1 · Vaigai").

**Data / Sheet / API changes** — none to tabs. API: every V1.1 write reply now includes `v11data` (additive).

**Backward-compatibility impact** — older dashboard files ignore `v11data` and still refresh the old way.

**Deployment** — an intermediate LIVE deployment version (versions 2–5 were used for V1.1.1–V1.1.3 and the trial; exact mapping not recorded); ping label `V1.1 "Vaigai" · server 2.5`.

**Tests performed** — self-tests 42/42 + 54/54; simulated-browser checks for R24 / R29 / R30 / R35 / R36; static handler check (332 handlers, none missing). Owner checked in LIVE: all working except R36 (two search examples).

**Result** — LIVE, working (owner, Oct 2026). R36 reopened → V1.1.2.

**Known issues** — R36 word-joined searches (fixed in V1.1.2).

**V2 learning** — one function name per project: Apps Script silently keeps the LAST definition of a duplicated name.

---

### 2026-10-06 — V1.1.2 (server 2.6) — R09 · R23 · R34 · R36 · R37 · R39 · R42

**Requirement**
- R36: "r3h" must find "R3 H2 IMP&DIFF N 86 OD AP"; "brf10npp" must find "BRF 10N … PP" / "BRF 10 N … PP".
- R34: products from Supabase (`sku_master` + Vasy `erp_snapshot`), master sheet as fallback, cached in the Products tab. Owner decisions: MRP = selling in Vasy; Vasy "w" prices are GST-inclusive, so the upload file carries MRP and selling **incl GST, as they are** (cost is still grossed up); every price labelled **incl GST / excl GST** like w / wo; cost comes from the purchase register.
- R37: correct a wrong product after it has shipped — **only from PO edit**, with a clear warning.
- R09: convert all old lots into V1.1 shipments (owner: proceed).
- R23: faster saves. R39: full button behaviour audit.

**Files changed** (`purchase-intelligence-v1.1/`)
- `apps-script/ProductsApi.js` — NEW. `syncProductsV11_()`: Supabase (read-only, key from `VT_SB_KEY`) + master sheet → Products tab; writes "V1.1 Product Sync Report". If Supabase cannot be read, the old master-only sync runs.
- `apps-script/ShipmentTools.js` — NEW. `apiShipmentRecode_` (R37), `v11LotConvertDryRun` / `v11LotConvertApply` / `v11LotUnconvert` (R09), `v11SpeedCheck` (R23).
- `apps-script/Code.js` — `syncProducts()` uses ProductsApi only when Script Property `V11_PRODUCTS_SB` = `on`, else the old master-only sync (`syncProductsMasterOnly_`, logic unchanged, split out as `readMasterByCanon_`); `getProducts()` also returns `gstSp`, `nonSp`, `unit`, `gstPct`, `source` and copes with an 11-column tab; request-app lot list skips converted lots and lists V1.1 shipment numbers (R42).
- `apps-script/ShipmentApi.js` — version 2.6; allocation column N "Returned" (received = qty − returned); allocations replaced in one block write (no row-by-row deletes); returns kept when a shipment is edited; helper `v11ReplaceRows_`.
- `apps-script/BillApi.js` — bill lines replaced / unassigned in one block write.
- `apps-script/LiveApi 7.2.js` — `lotConvSet_()`; `readLots_` / `readLotLines_` hide converted lots; `apiLot_` / `apiLotDelete_` refuse a converted lot; route `shipmentRecode`.
- `apps-script/goodscheckapi.js` — skips converted lots (their numbers come from the shipments).
- `frontend/VT_Purchase_Intelligence_V1_1.html` — chip "V1.1.2 · Vaigai"; word-chain search (`sChain`); incl / excl GST tags (`GT()`) on PO builder, PO edit, bill, material inward, split and rate history; selling written to the file as typed (`spUploadRate`); Vasy MRP / selling preferred when the product has them; GST % default from the product; bill rate default = PO price → register last cost → master; "⚠ correct product" in PO edit (`poFixOpen` / `poFixApply`); returns shown on converted shipments; theme button crash fixed (R39).

**Data / Sheet / API changes**
- Products tab: + L GST Selling · M NonGST Selling · N Unit · O GST % · P Source (Supabase / Supabase+Master / Master). MRP and Selling = incl GST; Price = cost excl GST.
- Shipment Allocations: + N Returned. Lots: + U Converted To (shipment ID; only after conversion).
- New tabs (reports, rewritten each run): "V1.1 Product Sync Report", "V1.1 Conversion Report", "V1.1 Speed Check".
- Settings tab: A7 "Product source".
- New Script Property `V11_PRODUCTS_SB` (`on` = Supabase product sync; off / missing = old master-only sync).
- API: `shipmentRecode` (additive). Audit actions: PRODUCT_CORRECT, LOT_CONVERT, LOT_UNCONVERT.
- Supabase: read only, no schema change.

**Backward-compatibility impact**
- Upload files: GST-code selling price is no longer grossed up (owner decision — Vasy w prices are tax-inclusive). Cost / rate still grossed up as before.
- Until `V11_PRODUCTS_SB` = `on` (or without ProductsApi.gs), product sync behaves exactly as before. Without ShipmentTools.gs, nothing else changes.
- Lot conversion is opt-in (run by hand), reversible (`v11LotUnconvert`), and old lot rows are never deleted. Shipped / received per PO line stay identical, except products that were NOT on the PO (now EXCESS — shipped & received unchanged, no longer "shipped against the PO").
- Rollback: redeploy V1.1.1 (the deployment version before V1.1.2), run `v11LotUnconvert` if conversion was applied, set `V11_PRODUCTS_SB` to `off` and run "Sync products now".

**Deployment** — an intermediate LIVE deployment version (between 2 and 5); ping `V1.1 "Vaigai" · server 2.6`.

**Tests performed**
- Server (mock workbook): self-tests 42/42 + 54/54 with the block-write change; product sync (Supabase + master + fallback when Supabase is down); conversion dry run / apply / second apply (nothing twice) / undo (numbers identical to before) / undo refused after a later edit; product correction refused on a locked bill, applied when unlocked; Goods Check + request progress run.
- Dashboard (simulated browser): owner's search examples; earlier regression (R24 / R29 / R30 / R35); incl / excl GST labels and file values (cost 100 @ 12 % → 112, selling 58.10 written as is); correct-product flow (refused without CORRECT; PO line, old lot and shipment follow; shipped qty unchanged); delete buttons call the right server action; **906 buttons pressed across 22 screens / windows / views — 0 errors** after the theme fix.
- LIVE checks: owner tested every change in LIVE; product sync run (8,282 products); conversion DRY RUN run and reviewed (not applied yet).

**Result** — LIVE, all changes working (owner, 6 Oct 2026). Product sync and conversion dry run reviewed → V1.1.3.

**Known issues**
- R41: product charge insight still reads old lots only (V1.1 bill charges not counted; converted lots drop out of it).
- Vasy `sellingPrice` = MRP − Vasy discount; when the register has no newer actual, that is the selling default.
- Lots that exist only on one PC (never synced) are not converted — sync every PC first.
- Converted bills carry "V1" / "V1:<Vasy bill>" markers instead of real MI numbers (V1 never stored them).

**V2 learning**
- Product master: canonical SKU + w / wo item codes from Supabase; prices from the live ERP snapshot; keep explicit tax-inclusive / exclusive flags on every price field.
- Corrections of identity (product) must cascade PO line → shipment allocation → bill line in one audited server call.
- Migrations: dry run with a before/after numbers check, opt-in apply, marker column instead of deletes, and an undo that refuses records edited after migration.

---

### 2026-10-07 — V1.1.3 (server 2.7) — R43 · R44 · R45 · R46 (+ R09 dry-run review)

**Requirement**
- Owner: V1.1.2 working in LIVE (all changes). Product sync and conversion dry run reviewed with the LIVE export.
- R43: Supabase is the truth, master sheet only a fallback (master data known to be wrong; real master comes in V2). MRP and selling in separate columns. No blank / 0 MRP must reach the upload file.
- R44: the dry run listed 16 PO lines whose numbers would change — all were the same PO line under two codes (temporary / name code on one side, real code on the other).
- R45: serial numbers on shipment product lines. R46: Vasy MI number recordable from the bill as well, status "MI uploaded".

**Files changed** — `apps-script/ProductsApi.js` (0 counts as missing → master fallback, both lanes; new report counts), `apps-script/ShipmentTools.js` (code-mismatch handling, PO Tracking code correction + undo, report section), `apps-script/ShipmentApi.js` (version 2.7), `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.3 · Vaigai", serial badges, MI boxes on the bill).

**Data / Sheet / API changes** — PO Tracking: column E (and F name) corrected for the PO lines listed in the conversion report, only when the lot carried the real product. New Script Property `V11_CONV_CODEFIX` (record of those corrections, used by the undo). Audit action PO_CODE_FIX. No API change.

**Backward-compatibility impact** — none for staff; the corrections make Goods Check and the request app count those lines correctly (they showed 0 shipped under the temporary code).

**Deployment** — LIVE deployment version 5 or 6 (server 2.7 is unchanged in version 6); ping `V1.1 "Vaigai" · server 2.7`.

**Tests performed** — LIVE export reviewed: sync 8,282 products (6,747 both, 1,532 Supabase only, 3 master only; 7,202 with Vasy prices); conversion dry run 88 lots / 13 skipped (10 lots of deleted POs, 3 empty lots) / 85 bills (43 locked) / 16 code mismatches mapped one by one. Mock workbook: mismatch converted under the real code, PO Tracking corrected, undo restores both; self-tests 42/42 + 54/54; dashboard: serial badges, MI from the bill → "MI uploaded"; 907 buttons pressed, 0 errors.
- LIVE checks: owner confirmed every change working in LIVE (7 Oct 2026): serial numbers, MI number from the bill, product sync with master fallback; second conversion dry run showed 0 changed numbers.

**Result** — LIVE, working (owner, 7 Oct 2026).

**Known issues** — Vasy's `sellingPrice` is MRP minus the Vasy discount (e.g. IMP60KC MRP 103.61 / selling 86.00), so selling ≠ MRP for most products; the file carries Vasy's selling. 10 lots of deleted POs stay as old lots (nothing to attach them to). PO-17092603 line 4: SLV202723S (PO) vs SLV202723SN (lot) are both real products — the lot's SLV202723SN is kept; owner to confirm.

**V2 learning** — product identity must be fixed at PO creation (no temporary codes), or every downstream record needs a re-key.

---

### 2026-10-07 — V1.1.4 (dashboard file only) — R47

**Requirement** — R47: on the bill, typing a w / wo quantity allowed only one digit — the box was redrawn (and re-selected) as soon as a side went from empty to filled, so the second digit replaced the first.

**Files changed** — `frontend/VT_Purchase_Intelligence_V1_1.html` only (chip "V1.1.4 · Vaigai"): `v11BillSet` no longer redraws during typing; new `v11BillQtyDone` redraws on leaving the box when a side was added or emptied (to show / hide its MRP & selling boxes).

**Data / Sheet / API changes** — none. **Backward-compatibility impact** — none; server stays 2.7.

**Deployment** — LIVE staff deployment **version 6** (owner, 7 Oct 2026) with dashboard chip "V1.1.4 · Vaigai".

**Tests performed** — simulated typing "4" then "40" in the wo box: same box kept, other side filled, redraw only on leaving the box, value kept; earlier dashboard regressions; 907 buttons pressed, 0 errors. Owner also confirmed the V1.1.3 dry run: 16 code mismatches understood (auto-code → Vasy code), 0 numbers change.
- LIVE checks: owner confirmed everything working in LIVE (7 Oct 2026), including two-digit w / wo quantities on the bill.

**Result** — LIVE, working (owner, 7 Oct 2026).

---

### 2026-10-13 — V1.1.5 (dashboard file only) — R48

**Requirement** — R48: sort and filter on the Shipments and Bills lists — custom date range, status, supplier and other relevant options.

**Files changed** — `frontend/VT_Purchase_Intelligence_V1_1.html` only (chip "V1.1.5 · Vaigai"): `F11` filter state (kept per PC in browser storage `vt_f11`), `f11Apply` / `f11Paint` and helpers; both list renderers call `f11Apply`.
- Shipments: sort (number, ship / expected / arrived date, supplier, qty, products); date field (ship / expected / arrived) + from–to + quick ranges (today, 7 / 30 / 90 days, this / last month, this financial year); status (in transit, overdue, arrived, cancelled); bill (not on a bill, part, on bill not billed, billed in Vasy, recheck); supplier (hidden in PO Tracking mode); only-show (excess, off-PO, converted from V1, no LR).
- Bills: sort (number, bill date, supplier, value, stage); date field (bill / ready / MI / Vasy bill) + range + quick ranges; status (draft, ready, MI uploaded, part billed, billed); supplier; only-show (w, wo, locked, MI override, no supplier bill no., empty, converted).
- Rules: choices inside one row = any; different rows = all; the existing Open / All switch still applies.

**Data / Sheet / API changes** — none. **Backward-compatibility impact** — none; server stays 2.7.

**Deployment** — LIVE staff deployment **version 7** (together with V1.1.6).

**Tests performed** — `tests/dashboard/t35.js` (overdue, excess, date range, billed / not billed, sort by qty, supplier, quick range, bills value sort / stage / converted / wo); earlier regressions; button audit 970 buttons, 0 problems (incl. both filter bars open).
- LIVE checks: owner deployed version 7 to staff on 13 Oct 2026 after checking.

**Result** — LIVE (version 7).

---

### 2026-10-13 — V1.1.6 (dashboard + Code + ProductsApi) — R52 · R53 · R54 · R55

**Requirement** — R52 order-by on the Fund planning home page; R53 Fund planning status / supplier filters; R54 Total qty on bill lines; R55 MRP 0 in Vasy upload files.

**Files changed**
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.6 · Vaigai", includes V1.1.5): `fundSort` / `fundOrderHTML` / `fundReorder` (one order for home, Preview, PDF, Excel; keys supplier, PO stage, PO date, PO number, product, Pending ₹, Transit ₹, PO value ₹); `FUND_HAS` "Show POs that have" + `FUND_LINES_ONLY`; `fundMsPaint` keeps the multi-select summary / count / ticks in step; Status → "PO stage". Bill: Total qty column (`b11-tq-…`), red MRP / selling boxes (`b11-need`) + warning line, `v11DefMS` falls back to the MRP / selling typed for the same product on an earlier bill.
- `apps-script/ProductsApi.js` (products 1.2): report counts and lists first the products that are in Vasy but have no MRP anywhere; new `v11ProductSyncAt5am()` (run once) moves the daily sync to ~5 am.
- `apps-script/Code.js`: `installTriggers_` creates the sync trigger at 5 am (was 2 am).

**Data / Sheet / API changes** — trigger time only. **Backward-compatibility impact** — none; server stays 2.7.

**Root cause R55** — the products concerned have MRP 0 in Vasy (166 item codes in the 13 Oct snapshot, e.g. CPG143957A — new, never purchased) and no MRP in the master; nothing can fill them automatically. Separately, the 2 am sync ran before the ~3:05 am Vasy → Supabase load, so new Vasy prices arrived a day late.

**Deployment** — LIVE staff deployment **version 7**; dashboard chip "V1.1.6 · Vaigai".

**Tests performed** — `tests/dashboard/t36.js`, `t37.js`, `tests/server/hprod_nomrp.js`; full `run_all.sh` (self-tests 42 + 54, sync, conversion / undo, all dashboard tests, 976 buttons pressed — 0 problems).
- LIVE checks: owner deployed version 7 to staff on 13 Oct 2026 after checking.

**Result** — LIVE (version 7).

---

### 14 Oct 2026 — V1.1.7 (dashboard file only) — R49 phase 1 · R57 · R58 · R61

**Requirement** — restructure phase 1 (`DASHBOARD_STRUCTURE_PROPOSAL.md` §6): workflow-ordered menu; POs (Requests · New PO · All POs); Bills as its own tab; quick views on Shipments and Bills (bills may be prepared before or after arrival); Track and Analyse split; closed POs only in Analyse › PO History; Fund planning for the Purchase team; By PO / By bill retired; mode names Operations / Purchase team. Phases 3 and 4 next; phase 2 (server PIN) only after owner approval.

**Files changed** — `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.7 · Vaigai"):
- Menu: `NAV_G`, `navGo`, `navPaint`, `navSync`, `navTitle`, `#navgroups` + `#subnav`; the old menu buttons stay hidden in `#navold` so existing code keeps working; old view toggles hidden (`navInitHide`).
- All POs: the Fund-planning engine with two separate filter contexts (`fundCtx('fund'|'allpos')`); All POs includes fully received (not closed) POs; quick views To send / To chase / Waiting for goods / Fully received → close (`APO_QV`, `apoQV`); row info (promised / expected / sent, overdue, SH numbers, open to-do) and next action (Send / Ship / Close / ⋯). In Operations mode: no supplier, no ₹, no supplier / ₹ sort keys, no export buttons.
- Shipments / Bills quick views (`QV11`, `qv11Ok`, `qv11HTML`): To arrive · Overdue · Arrived not on a bill · Billed not arrived · All; Draft · Ready goods not arrived · Ready → MI · MI done → Vasy bill · Billed · Recheck · All.
- `posRender`: `fund` for Purchase team + Management; `allpos`; `po` / `bill` views redirect to All POs.
- Mode labels: Operations (was PO Tracking), Purchase team (was Follow-up). Supplier contact stays Management-only.

**Data / Sheet / API changes** — none. **Backward-compatibility impact** — none; server stays 2.7.

**Deployment** — released together with V1.1.9c — staff deployment updated to a new version after version 7 (exact number not stated by the owner).

**Tests performed** — `tests/dashboard/t38.js`, `t39.js`; all earlier dashboard tests; button audit 1,735 buttons across 33 screens / views incl. the new menu in Operations and Purchase team — 0 problems.
- LIVE checks: owner tested V1.1.7 → V1.1.9c together in LIVE and confirmed on 14 Oct 2026: "everything is working"

**Result** — ✅ LIVE (14 Oct 2026, as part of V1.1.9c)

---

### 14 Oct 2026 — V1.1.8 (dashboard file only) — R49 phase 3 · R60 · R62–R67

**Requirement** — restructure phase 3 with the owner's follow-up model: dad is the only contact with suppliers; the purchase team drives him in a short daily meeting, supplier by supplier (promised dates, shipping, transport / LR, pending items, bills posted in the WhatsApp group or sent to his phone). "Sent but no promised date" is chased at once. Simpler All POs / Fund planning panel. MOQ / EOQ Levels replaced by a lead time & MOQ entry module, with no Apps Script change.

**Files changed** — `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.8 · Vaigai"):
- Menu: new first group **🏠 Today** (Today · 📞 Ask dad · by supplier [Purchase team / Management] · Follow-up calendar); the dashboard opens on Today; badges on Today, POs (new requests), Shipments (overdue), Bills (ready → MI), Ask dad (suppliers to discuss). Track loses the old Follow-up list; Analyse: "Register · MOQ / Levels" → "Lead time & MOQ".
- Today (`todaySecs`, `posToday`): sections in workflow order with one action button each and a link to the matching quick view.
- Ask dad (`askBuild`, `posAskDad`): per supplier — PO questions (no promised date from day one, promised date passed / due in 2 days, "said shipping" but nothing shipped, to-dos due, follow-up date reached, PO not sent) and shipment questions (bill posted in the group? → on dad's phone → forwarded; LR / transport; overdue; no expected date). Copy per supplier / whole list / today's answers for WhatsApp.
- Dad's answer (`fuLogOpen`, `fuLogSave`): Promised date given (date) · Shipping today · No answer → tomorrow · Delayed (reason, optional new date); sets the promised date and the **next follow-up** (default: day before the promised date, tomorrow, or +3). One answer can be logged for all POs of a supplier. Snooze is now "next follow-up" (same PO Meta column); `posSnoozed` uses the local date.
- PO window: progress strip (PO made · Sent · Promised · Shipped · Arrived · Billed in Vasy · Closed); notes show the answer log; next follow-up date with Tomorrow / +3 / +7 replaces 💤 3d / 7d.
- All POs: 📞 on each open row; row shows dad's last answer and the next follow-up; "To chase" = no promised date (immediately) or promised / expected date passed, unless a later follow-up date is set.
- Filter panel (`fundSortPick`, `FUND_SORTS`, `fundClearAll`, `FUND_UI`): supplier · PO stage · has · one Sort list · clear; "More filters" and "Columns & sharing" fold away.
- Bills list: next Vasy step button (`v11BillNext`).
- Follow-up calendar (`posFuCal`): overdue + next 7 / 14 / 30 days of follow-ups, to-dos, promised dispatch dates, expected arrivals.
- Lead time & MOQ (`stBuild`, `posSupTerms`, `stSetEl`, `stPush`, `stFromMeta`): every product × supplier from the POs with real sent→shipped and sent→arrived days (middle value, count, range), usual and smallest order qty; editable supplier lead time and MOQ, a supplier-wide usual lead time with "fill blank rows"; Excel export. Purchase team / Management only.

**Data / Sheet / API changes** — no server change (server stays 2.7, deployment version 7). New uses of the existing PO Meta sheet:
- Notes JSON may now hold `{kind:'call', outcome, date, text, at, by, done:true}` (dad's answers) and `{kind:'ship', sid, bill:'group'|'personal', next, …}` (shipment flags, kept on the shipment's first PO).
- "Snooze Until" column = next follow-up date.
- Rows whose PO Number starts with `~ST|` (`~ST|<supplier>|1`, `|2` … ≤ 40,000 characters each) hold the lead time & MOQ list `[code, lead days, MOQ, date, by]`. They are not POs; the dashboard skips them; the server's PO delete never matches them. Do not delete these rows by hand. Writes go through the outbox (kind `st`) so they reach the sheet even after a failed connection.

**Backward-compatibility impact** — an older dashboard file ignores the new note kinds (they are marked done) and the `~ST|` rows (no matching PO). Old snooze dates simply become follow-up dates.

**Deployment** — released together with V1.1.9c — staff deployment updated to a new version after version 7 (exact number not stated by the owner) (dashboard file only — no Apps Script deployment).

**Tests performed** — `tests/dashboard/t40.js` (ask list, Today sections, answer log incl. "one answer for all", bill-in-group flags, WhatsApp text, calendar, PO strip, bills next step, filter panel, lead time & MOQ save / reload / 2,500-row chunking, Operations hides the ask list and supplier names); all earlier dashboard tests t28–t39; button audit 2,219 buttons incl. the new screens and the answer window — 0 problems.
- LIVE checks: owner tested V1.1.7 → V1.1.9c together in LIVE and confirmed on 14 Oct 2026: "everything is working"

**Result** — ✅ LIVE (14 Oct 2026, as part of V1.1.9c)

**Known issues** — the ask list cannot know whether a bill really reached the WhatsApp group; the team marks it (✓ in the group / 📱 on dad's phone). Real lead time counts only shipments recorded in this system (older lots without a ship date use the PO date). Two people editing the same supplier's lead times at the same moment: the last save wins for that supplier.

**V2 learning** — follow-up actions (who asked, what was promised, next date) are first-class records, not free-text notes; supplier terms (lead time, MOQ, pack) belong in the supplier-product master the inventory planner reads.

**V1.1.8b addendum (same release, before LIVE) — R68 · R69 · R70** — chip "V1.1.8b · Vaigai".
- Ask by supplier (renamed; no "dad" anywhere on screen): ▾ Expand all / ▸ Collapse all; a tick on every PO and shipment block and one per supplier; a bar fixed at the bottom acts on all ticked (`askSel`, `askBarPaint`, `askBulkLog`, `askBulkNext`, `askBulkShip`, `askCopySel`). "On dad's phone" → "On personal phone".
- One Detailed / Condensed switch at the top drives every screen (`setDensity` also sets `POS_COMPACT`); the module "Density" switch is gone; PO builder "Condensed" → "Summary".
- Overview in each module: POs › Overview (the PO overview, moved out of Track), Shipments › Overview (`posShipOverview`: in transit, overdue, arriving in 7 days, no LR, no expected date, arrived not on a bill, billed not arrived, arrived 30 d, bills on a personal phone / in the group not entered, average transit, arrivals per week, next arrivals, by supplier), Bills › Overview (`posBillOverview`: stages, open value w / wo, billed this month, arrival → Vasy bill days, pipeline bar, bills completed per week, oldest open bills with next step, by supplier). Each group opens on its working list (`def`), Overview is one click away.
- Tests: `tests/dashboard/t41.js`; t28–t40; button audit 2,532 buttons — 0 problems. Data / API: none.

---

### 14 Oct 2026 — V1.1.9 + server 2.8 — restructure phases 2 + 4 · R56 · R72–R90

**Requirement** — owner approved the Apps Script change (phase 2) and all recommended phase-4 ideas; plus: every overview tile opens its list; shipments and bills open read-only first with an Edit button and an audited edit history; product search in shipments; Board cards fit their columns.

**Files changed**
- `apps-script/LiveApi 7.2.js` — route `history` (Audit Log rows of one record, newest first; TextFinder with a scan fallback); `security` accepts tier `ops` (Script Property `VT_PIN_OPS`, set only with the Management PIN) and returns `opsHash`.
- `apps-script/ShipmentApi.js` — server **2.8**: `v11Str_`, `v11NumStr_`, `v11DiffFields_`, `v11DiffLines_`, `v11DiffNote_`; a shipment edit writes "changed: …" (header fields and per-line qty, added / removed) and the optional reason into the Audit Log note.
- `apps-script/BillApi.js` — the same for bills (header, charges, per-line w / wo qty and rate, GST %, MRP, selling).
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.9 · Vaigai"):
  - Modes: View only (`VT_VIEW`; `vtApiPost` and the outbox let only reads through; buttons that change data are greyed and caught before they run — `VT_WRITE_RE`, `vtLockScan`, capture-phase guard); Operations PIN (`acEnterOps`, remembered per PC in `vt_ops_ok` until View only or a PIN change); Operations cannot delete (`VT_OPS_NO_RE`); Settings rows for both; View only opens on Track › Goods check; New PO hidden in View only.
  - Shipment window opens as a view (`v11ShipEdit` → `v11ShipViewPaint`; old editor renamed `v11ShipEditForm`): product + qty, expand for the PO split, search, expand / collapse all, Mark arrived, New bill, MI, 🕘 History, ✎ Edit shipment; editor gets product search, "what changed / why", ↩ Back to view.
  - Bill window opens read-only (`B11._view`), ✎ Edit bill, search, 🕘 History, "what changed / why"; saved MRP / selling shown as saved (defaults filled only when editing).
  - Overviews: every Shipments / Bills tile and supplier-table number opens a list (`ovDrill11`) with clickable lines.
  - Board: new cards (`kbPoCard`, `kbShipCard`), one card per shipment; `posDispDate` reads any date format.
  - Phase 4: ✓ Discussed + progress, promise score, escalate (Ask by supplier); lead time / MOQ / duplicate warning in New PO (PO expected date = today + lead time); requests "already on order / on the way / last PO"; bulk mark sent / close in All POs; expected date auto-filled on new shipments; "Since yesterday" on Today; tab title count; Track › 🧹 Fix list; menu search box.

**Data / Sheet / API changes** — new Script Property `VT_PIN_OPS` (set from the dashboard, Management mode). New read route `history`. Audit Log notes carry change details. No sheet columns added or moved.

**Backward-compatibility impact** — older dashboards keep working with server 2.8 (new route and tier are additive). The V1.1.9 dashboard on server 2.7: history says it needs 2.8, and an Operations PIN cannot be shared — so deploy the server first.

**Deployment** — released together with V1.1.9c — staff deployment updated to a new version after version 7 (exact number not stated by the owner) (Apps Script: LiveApi 7.2, ShipmentApi, BillApi) + new dashboard file on every PC.

**Tests performed** — server: self-tests 42 + 54, product sync, lot conversion / undo, `tests/server/hhist.js` (ops tier and auth, history route, change notes for shipment and bill edits); dashboard: t28–t42 (`t42.js` = this release), button audit 3,212 buttons incl. View only, shipment / bill view + edit, board, fix list, search, overview drill — 0 problems.
- LIVE checks: owner tested V1.1.7 → V1.1.9c together in LIVE and confirmed on 14 Oct 2026: "everything is working"

**Result** — ✅ LIVE (14 Oct 2026, as part of V1.1.9c)

**Known issues** — PINs protect the dashboard, not the server (the token does). "Discussed" marks are per PC. The promise score counts a promise as kept when anything on that PO ships by the promised date. Saves made before server 2.8 have no change details in the history.

**V1.1.9b addendum (same release, before LIVE) — R91** — chip "V1.1.9b · Vaigai". Board fix: the new cards had `overflow:hidden`, which let the column (a flex box with a maximum height) shrink every card to a sliver when there were many; now `.kcol-b > *` and `.kb-card` are `flex: 0 0 auto` and the column scrolls. Old V1 lots on the Board use a compact card (`kbLotCard`) with short dates; the old lot card elsewhere shows `posDispDate(L.date)`. The V1.1.9 check used too few cards to show it — `t42.js` now asserts no card can shrink (fails on V1.1.9, passes on 9b).

**V1.1.9c addendum (same release, before LIVE) — R92 · R93 · R94** — chip "V1.1.9c · Vaigai".
- Dashboard: connection window `conn-modal` (the old Requests-screen connection block moved into it; `connOpen`, `connPaint`, `connFlush`, `connAfterConnect`); the menu-bar pill is always shown and opens it; ⚙ Settings row. `vtApiPost`: reads go straight, writes are queued (`VT_WQ`, one at a time); `vtSend` retries a passing problem twice (network failure, timeout 60 s, HTTP 5xx / 429, "Lock timeout", "Service invoked too many times", bad response) — deletes are not repeated after a network failure. `v11PostRaw`: no more "not saved" alert for connection problems — `vtSaveFail` window keeps the entries, offers 🔌 Check / fix connection and ↻ Try again; connecting retries the waiting save. `outboxFlush` never runs twice at once. `vtApiGet` retries once.
- Server 2.8 (same three files): per-request read cache (`V11_MEMO`, `v11Memo_`, `v11MemoDrop_`; on only inside `handleApi_`, off for editor-run functions and self-tests) for shipments, allocations, old lots, PO Tracking, bills, bill lines; the shipment save updates the cached copy instead of re-reading for the reply; returns kept on edit read from the cache; `v11ReplaceRows_` rewrites only from the first removed row. Readers keep their names; raw readers are `…Raw_`.
- Tests: `tests/server/hspeed.js` (sheet work per save, reply = fresh read, cache off after the request), `tests/dashboard/t43.js` (connection window from any screen, queued saves, retries, delete not repeated, "not saved" window keeps the draft, connect → waiting save goes through). All earlier tests; button audit 3,329 — 0 problems. A first version left the cache on after a request — caught by the lot-conversion undo test and fixed before delivery.

**V2 learning** — records should be read-only by default with an explicit edit action, and every edit should store a structured diff (field, old, new, who, when, why); roles must be enforced on the server, not only in the screen.

---

### 4 Dec 2026 — V1.1.10 (dashboard file only) — R95 · R96 · R97

**Requirement** — closed POs must show nothing in any tracking screen (R95); clearer names for the scope switch (R96); bill lines must get MRP / selling for products that are in the master and Supabase (R97).

**Files changed** — `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.10 · Vaigai"):
- R95: helpers `poIsClosedDoc`, `v11ShipClosedOnly`, `v11Track`, `v11BillClosedOnly`, `v11BillTrack` (short memo, reset on close). Used in `briefBuild`, `posReminders`, `qv11Ok` (every quick view except "all"), `askBuild`, `todaySecs`, `posFuCal`, `fixBuild`, `posShipOverview`, `posBillOverview`, "since yesterday", the requests "on the way" index, and the "In progress" scope of the Shipments / Bills lists; "PO closed" chip in those lists.
- R96: `#pos-scope` "Show: ⏳ Pending · Pending + received"; `#ships-scope` "⏳ In progress · All incl. done" (values unchanged).
- R97: `prodTwin`, `prodPriceCode`, `prodUpCode`, `prodTwinNote`, `v11LineMsGap`. `miMkRow` and `v11DefMS` read prices of the Vasy code with the same name when the line's code has no Vasy price (only when exactly one Vasy product has that name); `v11FillMS` treats a saved 0 as blank; `v11VasyRows` writes the Vasy code and uses the Vasy value for a saved blank / 0; bill view shows "≈ value" for unsaved values and an "old code · Vasy code …" note; Fix list "Bill lines with no MRP or selling price" counts only lines Vasy cannot fill, new item "Products on open POs under an old code".

**Data / Sheet / API changes** — none. **Backward-compatibility impact** — none; server stays 2.8. Closing still sets `closed` / `closedAt` / `closedBy`.

**Deployment** — went live together as V1.1.14 on 4 Dec 2026 — staff deployment version number not reported yet (ask the owner, then write it here) (dashboard file only — no Apps Script deployment).

**Tests performed** — `tests/dashboard/t44.js` (the same data before and after closing: everything visible before, nothing after, in Daily brief / Today / Ask / calendar / fix list / overviews / reminders / Board / Goods check; lists; scope labels; old-code prices, upload code, bill view, edit fill, fix list, MI preview; the V1.1.9c file fails these checks); full `run_all.sh` — self-tests 42 + 54, all dashboard tests, 3,329 buttons pressed, 0 problems.
- Data check (Supabase, read-only, 14 Oct): erp_snapshot SLV202722SNA MRP 29.33 / selling 24.34, SLV202722SNA/ 31.80 / 22.26; sku_master also has SLV2ASN2722 (nongst SLV2ASN2722/, last seen in sales May 2024, not in erp_snapshot); 1,077 sku_master rows have no erp_snapshot code, 524 of them have a priced product with the same name.
- LIVE checks: owner, 4 Dec 2026: "I have updated the latest file and it is working fine" (V1.1.14, which contains this release)

**Result** — ✅ LIVE — 4 Dec 2026, as part of V1.1.14

**Known issues** — the old codes stay in the product list (request form / New PO) until they are made inactive in Supabase `sku_master`; a same-name product is used only when exactly one Vasy product has that name. Shipments / bills of a closed PO that are not finished in Vasy no longer show in Today — the close-with-reason plan (R98) adds a check before closing.

**V2 learning** — "closed" must be one rule applied by every screen from one place; product identity needs one code per physical product (aliases resolved on the server), not name matching in the browser.

> Note (27 Nov 2026): this commit was rebuilt from the delivered file `outputs/v11-1-10/VT_Purchase_Intelligence_V1_1.html` after the original local commit (63ed1c5, never pushed) was lost with the working environment. Same file, same test (t44 re-run: all pass).

---

### 4 Dec 2026 — V1.1.11 + server 2.9 — R98 (close with a result and a reason) · C1 · C2 · C7

**Requirement** — owner inputs 14 Oct on the plan "Closing POs and PO History": a closed PO is ✅ Completed, ⚠ Closed short (some came) or ✕ Cancelled (nothing shipped); a reason is needed when not completed; the steps not done are kept; closing is blocked while goods are on the way, arrived goods are not on a bill or a bill is not done in Vasy (Management can override with a note); Purchase team and Management close, Management reopens; every short close asks whether the balance goes back to Requests; build all ideas; old closed POs stay "no reason recorded".

**Files changed**
- `apps-script/LiveApi 7.2.js` (server **2.9**, file name unchanged): route `requestAdd` → `apiRequestAdd_` — new Pending rows in "PO Requests" with a new PR number from the same counter as the request form (Settings A2:B2); request type kept from the original request (No Stock / Customer Order / Stock Planning, otherwise Stock Planning); does not touch drafts or names; Audit Log `REQUEST_ADD`. Additive only.
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.11 · Vaigai"): `CLOSE_REASONS` (one list), `poCloseCheck` (per product ordered / received / on the way / never shipped / cancelled; shipments on the way, arrived not on a bill, bills not done in Vasy, old V1 lots; open to-dos; result), new `poClose` (everything done → one OK → Completed; otherwise the Close window), `closeOpen` / `closePaint` / `closeDo` / `closeApply` (snapshot note `{kind:'close'}` in PO Meta notes; never-shipped balance cancelled per line; to-dos ticked; linked PO gets `{kind:'covers'}`; audit PO_CLOSE with result and reason), `closeBackToReq` (route `requestAdd`), new `poReopen` (reason, optional restore of the cancelled balance, `{kind:'reopen'}`), `poCloseInfo` / `poCloseInfoHTML` (PO window Actions tab, PO History rows), C1 `coverArrivals` / `coverHints` / `poCoverKeep` + Today section "Maybe not needed — came on another PO", C7 `apoBulkClose` → one window for the ticked POs. Old `poClose` / `poReopen` / `apoBulkClose` kept as `_v6` / `_v9`. `VT_WRITE_RE` covers the new buttons.

**Data / Sheet / API changes** — new route `requestAdd`; PO Meta notes carry `close`, `reopen`, `covers`, `covok` records (JSON, no new columns); a short close writes `cancelledQty` on the PO lines (PO Tracking, as "cancel balance" always did).

**Backward-compatibility impact** — older dashboards ignore the new note kinds. V1.1.11 on server 2.8: everything works except "back on Requests", which says the Apps Script needs server 2.9 and lists the lines to add by hand. Deploy the server first.

**Deployment** — went live together as V1.1.14 on 4 Dec 2026 — staff deployment version number not reported yet (ask the owner, then write it here).

**Tests performed** — `tests/dashboard/t45.js` (results, reason required, balance cancelled, to-dos ticked, steps saved, back on Requests with the original request type and the new PR number, goods on the way block the Purchase team, Management without / with a note, linked PO required and checked, linked PO shows "also covers", bulk close skips the blocked PO, reopen with restore, C1 hint + Keep both, History / PO window / notes show the record); `tests/server/hreq.js` (rows, numbering continues the form counter, request type, audit, refused calls do not use a number, bad token); full `run_all.sh` — self-tests 42 + 54, all dashboard tests, 3,339 buttons pressed, 0 problems. Screenshots of the Close window at desktop and phone width checked.
- LIVE checks: owner, 4 Dec 2026: "I have updated the latest file and it is working fine" (V1.1.14, which contains this release)

**Result** — ✅ LIVE — 4 Dec 2026, as part of V1.1.14

**Known issues** — the reason list wording waits for the owner's changes. Old V1 lots received but never marked "MI uploaded" block closing (Management can override). The C1 hint looks only at arrivals after the PO was sent.

**V2 learning** — a PO's end state (result, reason, what was not done) is a first-class record, not a flag; requests and POs need a shared line identity so a balance can return to its request instead of a new one.

> Note (27 Nov 2026): rebuilt from the delivered files `outputs/v11-1-11/` after the original local commit (2d580ec, never pushed) was lost with the working environment; t45 and hreq re-created and re-run against those files (all pass). t45 now checks "Operations cannot reopen" so it stays valid after the 27 Nov rule change (R98 update in V1.1.12).

---

### 4 Dec 2026 — V1.1.12 + server 2.10 + products 1.3 — R102 · R103 · R104 · R105 · R106 · R98 update

**Requirement** — owner 27 Nov 2026, priority before the PO History redesign: bill window Tab order and jumping cursor (R102); pending-only lines in the All POs / Fund planning download, plus other useful filters (R103); a closed PO marked closed inside shipments and bills (R104); precise By product search (R105); complete product data from Supabase with the master sheet kept for comparison and mismatches flagged (R106); Operations may close, Purchase team may reopen (R98 update).

**Files changed**
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.12 · Vaigai"):
  - R102: `v11BillQtyDone` redraws after the cursor has moved (setTimeout) through `v11BillRedrawKeep(focusId)` (keeps both scroll positions, re-focuses and selects); `v11BillKey` (Tab / Enter / Shift) over `B11_KEYS` = qtyG, rateG, qtyN, rateN, then the next visible line; qty / rate boxes get `onkeydown` and `onwheel="this.blur()"`; lines table wrapper id `b11-scroll`.
  - R103: `fundOrderedRows` → `fundExpLines` (`FUND_EXP.lines` all / open / pending / transit; totals recomputed with `fundTot`; `FUND_EXP_N` counts), `fundExpHTML` (preview bar), `fundExpSet`, `fundPrevTog`, `fundByProduct`; Excel "Lines" header row and "By product" sheet; PDF subtitle. `FUND_EXP` saved in localStorage `vt_fund_exp`.
  - R104: `v11PoClosed`, `v11PoText`, `VT_PO_CLOSED_MINI`; used in `v11PoLink`, `v11SvPart`, `v11ShipLabel`; `v11BillClosedPos` in the Bills list.
  - R105: `sWords` adds neighbouring size parts as extra words (`W.joined`); `sTokens` turns a typed size (30*40) into one token (3040); `sMatch` never chains numbers, "number inside a code" skips sizes and needs a word with letters, no reversed match for numbers; `sRun` soft mode adjusted.
  - R106: `applyLiveData` reads source, hsn, stockW, stockWo, lastBuy, mName, mMrpG, mMrpN, mCostG, mCostN, check, vasyUpd, costSrc and `productSync`; new view `prodcheck` (Analyse › Product data check: `posProdCheck`, `pckRows`, `pckBodyHTML`, `pckSet`, `pckExcel`; Purchase team / Management); `prodCheckChip` in By product.
  - R98 update: `closeCan` allows every mode except View only; `poReopen` needs Purchase team or Management.
- `apps-script/ProductsApi.js` (**products 1.3**): reads Supabase `stock_live` and `purchase_bill_data` (optional — refused tables are reported, the sync goes on); `prodLastCost_` (last bill per item code, rate after discount 1 / 2 and flat discount, excl GST), `prodFlags_`, `prodNormName_`, `prodDiff_`; GST Price / NonGST Price = last Vasy bill cost, else master; 12 columns appended; report lists cost sources, table rows and every Check count.
- `apps-script/Code.js`: `PROD_HEADERS` + 12 columns (HSN, Stock w, Stock wo, Last Purchase, Master Name, Master MRP w, Master MRP wo, Master Cost w, Master Cost wo, Check, Vasy Updated, Cost Source); `syncProducts` uses Supabase unless `V11_PRODUCTS_SB` = off (it used to need = on); master-only sync pads rows to the wider tab; `getProducts` returns the new fields; `prodDate_`, `readProductSyncInfo_`.
- `apps-script/LiveApi 7.2.js` (server **2.10**): the data reply carries `productSync` {at, count, source}.

**Data / Sheet / API changes** — Products tab: 12 columns appended after P (older readers use only A–P). GST Price / NonGST Price now hold the last Vasy purchase bill cost when there is one (column "Cost Source" says which). Data reply: `productSync`. No other sheet changes.

**Backward-compatibility impact** — V1.1.11 and older dashboards keep working with the wider tab (they read A–P). V1.1.12 on an older server: everything works; the Product data check says the old sync is still running. Deploy order: Apps Script first, run `syncProducts` once, then the dashboard file.

**Deployment** — went live together as V1.1.14 on 4 Dec 2026 — staff deployment version number not reported yet (ask the owner, then write it here).

**Tests performed** — `tests/dashboard/t46.js` (27 checks: Tab path, Shift+Tab, Enter, cursor kept through a redraw after Tab and after a click; download lines all / not shipped yet / on the way, lines-left-out note, Excel header + By-product sheet, column switch in the preview, remembered choice; shipment label / window / Bills list / bill window mark only the closed PO; "3040", "30*40", "40*5", "sleeve 20"; product fields, Product data check counts / tiles / master values / Any difference / Excel / ⚠ chip / not-from-Supabase warning / hidden for Operations; Operations can close, Purchase team can reopen, Operations cannot reopen); `tests/server/hprod3.js` (Supabase used with no switch set; cost from the latest Vasy bill after discount; stock, HSN, last purchase, master values, Check flags; getProducts fields; report counts; stock / bills refused → sync still writes, cost falls back to master, report says why; switch off → master only, no Supabase call, rows padded); `t45` made version-aware (R98 update); full `run_all.sh`: self-tests 42 + 54, product syncs, conversion undo IDENTICAL, every dashboard test t28–t46, 3,346 buttons pressed, 0 problems. Patch scripts rebuilt the file byte-identical from V1.1.11. Screenshots of the bill window, the download preview, Product data check (desktop + phone) and By product checked.
- Supabase checks (read-only, 27 Nov): see R106.
- LIVE checks: owner, 4 Dec 2026: "I have updated the latest file and it is working fine" (V1.1.14, which contains this release)

**Result** — ✅ LIVE — 4 Dec 2026, as part of V1.1.14

**Known issues** — sku_master (w / wo pairing, clean names) and purchase_sku_analytics have not been refreshed in Supabase since 23 Sep; products added in Vasy since then still come through erp_snapshot, paired by code. The old-code clean-up (R100 / C5) is still to do. Other searches that use the compact (no-word) mode — All POs / Fund / History search boxes — still match a digit run anywhere.

**V2 learning** — one product identity service fed by Vasy, with the master sheet retired; numbers and sizes need their own search rules, separate from word chains; screens that redraw must own focus.

---

### 4 Dec 2026 — V1.1.13 + products 1.4 — R99 PO History · C3 supplier scorecard · C4 monthly review · R100 old-code list · R98 full reason list

**Requirement** — owner 30 Nov 2026: "close reason list — add everything", "proceed with next" (R99 PO History redesign with C3 and C4, then R100), and a Supabase check (R107, report only).

**Files changed**
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.13 · Vaigai"):
  - R98: `CLOSE_REASONS` 16 reasons with groups (`g`) shown as option groups; `back` default for cantsupply, quality, wrongitem, moq.
  - R99: new `posHistory` (old one kept as `posHistory_v9`) with `HIST2` state, `hist2Set`, `hist2Toggle`, `HIST_PERIODS`, `histPeriodRange`, `histFacts` (result, reason, ordered / received / cancelled / excess, fill %, value ordered / received / not received, days open, lead = sent → first arrival, late = last arrival − promised via `histDays`, which keeps early (negative) days), `histBase`, `histFilter`, `histTimeline`, `histTabs`, `histListHTML`, `histProdRows` / `histProdHTML`, `histRsnHTML`, Excel `histExcel` (3 sheets).
  - C3: `supScoreBuild`, `supScoreOf` (last 12 months, memo), `supScoreChip` in the Ask by supplier header and the PO Builder group header (hidden in Operations); `histSupHTML`.
  - C4: `histMonths`, `histMonthData`, `histMonthHTML`, `histMonthExcel`.
  - R100: reads `vasyCode`; `PCK_WARN` adds "old code"; Product data check shows the old-code count, the Vasy code per row and an Excel column; `prodTwin` uses the sync's Vasy code first.
- `apps-script/ProductsApi.js` (**products 1.4**): "not in Vasy" = no Vasy item for either code; `VN` name index of products that are in Vasy; a product not in Vasy whose name matches exactly one Vasy product gets "old code" and its code in the new column; report counts it.
- `apps-script/Code.js`: `PROD_HEADERS` + 'Vasy Code' (column AC); `getProducts` returns `vasyCode`.
- Repository: `docs/SUPABASE_HEALTH_CHECK_2026-12-04.md`, `supabase/proposed/2026-12-04_lock_public_views.sql` (not applied), `patches/v1.1.13/`.

**Data / Sheet / API changes** — Products tab: column AC "Vasy Code". No server route changes (server stays 2.10). No Supabase change.

**Backward-compatibility impact** — older dashboards read A–P only. V1.1.13 on products 1.3: everything works; the old-code list stays empty until products 1.4 runs.

**Deployment** — went live together as V1.1.14 on 4 Dec 2026 — staff deployment version number not reported yet (ask the owner, then write it here) (Apps Script: Code + ProductsApi, then run syncProducts once; dashboard file to every PC).

**Tests performed** — `tests/dashboard/t47.js` (28 checks: 16 reasons, groups, default tick; facts incl. 10 days early / 10 days late, fill, value not received; tiles; tile / period / search filters; row detail with close record, products, timeline, reopen; Excel; scorecard figures and chips, hidden for Operations; short products; monthly review incl. another month and its Excel; reasons tab; reopen from History by the Purchase team; old-code count, clean-up list, Excel column, price fill via the sync's Vasy code); `tests/server/hprod4.js` (old code + Vasy Code; two Vasy products with one name → no guess; products in Vasy and master-only unchanged; getProducts; report); full `run_all.sh` — self-tests 42 + 54, all dashboard tests t28–t47, 3,346 buttons pressed, 0 problems; patch scripts rebuild the file byte-identical from V1.1.12; screenshots of History list (row open), supplier scorecard and monthly review checked.
- LIVE checks: owner, 4 Dec 2026: "I have updated the latest file and it is working fine" (V1.1.14, which contains this release)

**Result** — ✅ LIVE — 4 Dec 2026, as part of V1.1.14

**Known issues** — R101 (closed POs older than 6 months loaded only when History is opened) is next and needs a server change. Making the old codes inactive in Supabase waits for the owner. "Came late" counts only POs with a promised / expected date and at least one recorded arrival.

**V2 learning** — a closed PO is a fact table row (result, reason, fill, lateness, value missed); supplier performance should be computed once on the server and shared by every screen.

### <<LIVE_DATE_1115>> — V1.1.15 + products 2.0 — R110 product data from Vasy codes only (one product, one code)

**Requirement** — owner 8 Dec 2026: redo the product data — drop the old codes from the old master sheet, use only Supabase data (cost, MRP, selling), keep a backup; a product search showed one product as 2 products with 2 codes. Decisions: option A (Products tab rebuilt from Supabase), frozen one-time backup, show the Vasy code with "was <old code>" (display only), no one else uses the master sheet, sub-category kept current (step 1 now, step 2 via V2).

**Checked first (8 Dec, read-only)** — LIVE Products tab: 8,440 products, 1,076 old codes Vasy no longer has, 524 of them with a same-name Vasy product (the duplicates). PO Tracking: 1,163 lines — 21 with an old code (13 with a Vasy twin), 55 with temporary new-product codes. Sub-category: Vasy bills 2,044 · old list 3,341 (99.5% agree with Vasy bills) · any 3,431 of 7,364 Vasy products. Vasy's bulk product lists have no sub-category; only purchase bills and the per-product "product details" call carry it.

**Files changed**
- `apps-script/ProductsApi.js` (**products 2.0**): one row per Vasy canonical code from erp_snapshot (name, brand, category, department, unit, GST %, HSN, MRP, selling, stock, last-bill cost); Source "Vasy"; sku_master is read only for the sub-category fallback and the one-time Old Code Map; sub-category = latest Vasy bill → Vasy export (product_data) → old list (codes still in Vasy); flags: no purchase bill (info) · no MRP in Vasy · inactive in Vasy · no sub-category (info); `prodSubcats_`, `prodBackupOnce_` (tab "Products backup 2026-12", Script Property `V11_PROD_BACKUP_DONE`), `prodOldCodeMapOnce_` (tab "Old Code Map", frozen once written), `readOldCodeMap_`, `rebuildOldCodeMap` (manual); report rewritten; `prodFlags_` removed.
- `apps-script/Code.js`: `PROD_HEADERS` + Department, Subcategory From (31 columns); `getProducts` returns department, subcatSrc; `readProductSyncInfo_` adds `oldCodes` (so LiveApi is unchanged — server stays 2.10).
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.15 · Vaigai"): `OLDMAP`, `prodAttachOldMap` (PRODUCTS.get(old code) → the Vasy product; has / forEach unchanged so searches list Vasy codes only), `oldCodeOf`, `codeHTML` ("BG04VTF was OLDBG"; "not in Vasy" tag) on PO builder, PO window, PO detail, PO edit (old code read-only), shipment / bill / fund lines; `prodTwin` answers from the map first (prices and the Vasy upload use the Vasy code); By product merges an old code into its Vasy product ("was …"); Product data check: department › category › sub-category (source), tiles "no sub-category" and "Old codes → Vasy" (with PO-line counts, Excel), warning when the sheet still has the old list.
- Tests: `tests/server/hprod6.js` (new, 20 checks), `tests/dashboard/t49.js` (new, 20 checks); `hprod4.js`, `hprod5.js` removed (old codes as products); `run_all.sh`, `tests/README.md`.
- Docs: `docs/plans/R110_PRODUCT_DATA_PLAN.md`, `docs/plans/R110_STEP2_REQUEST_FOR_V2.md`; `patches/v1.1.15/`.

**Data / Sheet / API changes** — Products tab: ≈7,364 rows (Vasy codes only), 31 columns (AD Department, AE Subcategory From); P Source "Vasy"; AC Vasy Code and U–Y Master columns blank. New tabs: "Products backup 2026-12" (frozen copy of the old list, taken once), "Old Code Map" (old code → Vasy code, built once; `rebuildOldCodeMap` rebuilds it by hand). Settings B7 "Vasy codes only (products 2.0 …)". Data reply: `productSync.oldCodes`. No Supabase change.

**Backward-compatibility impact** — PO sheets are not rewritten: old codes stay in PO Tracking; the dashboard shows and prices them as the Vasy product. An older dashboard on products 2.0 still works (old PO lines then show their old code without a product match). V1.1.15 on products 1.5 shows a "deploy products 2.0" warning. The request form offers only Vasy codes.

**Deployment** — <<NEW_VERSION_1115>> (Apps Script: Code + ProductsApi, run syncProducts once; dashboard file to every PC).

**Tests performed** — hprod6 (only Vasy codes; 31 columns; sub-category priority and "-" ignored; department; wo-only product; per-lane cost; flags; master columns blank; backup once; Old Code Map once and frozen; oldCodes in productSync; getProducts; report; sku_master down; rebuildOldCodeMap; Supabase down → unchanged). t49 (only Vasy codes in PRODUCTS; get(old) → Vasy product; codeHTML; prodPriceCode / prodUpCode; By product merge; By product and PO window show "was"; Product data check summary, banner, tiles, sub-category line, Old codes list + Excel, product Excel columns; older-sync warning). Full `run_all.sh`.
- LIVE checks: <<LIVE_CHECKS_1115>>

**Result** — <<RESULT_1115>>

**Known issues** — about 3,900 Vasy products still have no sub-category until step 2 (V2 product-details pull). 8 PO lines carry an old code with no Vasy product (tagged "not in Vasy"). MRP / selling are still one rate per code (R109).

**V2 learning** — product identity must be the Vasy item code; legacy codes need an explicit map, not a second product row. Sub-category and batch rates come only from Vasy's per-product details call.

### 4 Dec 2026 — V1.1.14 + products 1.5 — R108 master sheet connection removed (Supabase / Vasy only)

**Requirement** — owner 4 Dec 2026: "if Supabase has the full product data then we can remove the master sheet connection (the master sheet in Google Sheets has not been updated in a very long time)". Also recorded, as separate work: show Vasy's master rate and batch rates together (R109). Supabase restructuring is a V2 decision (R107).

**Check done first (Supabase, 4 Dec)** — erp_snapshot: 14,240 Vasy codes, every one with name, brand, category, unit, GST %; 14,233 with HSN; 13,978 with MRP + selling; nightly (3 Dec). Cost: purchase_bill_data starts 1 Apr 2024 — 4,693 codes have a bill, 9,547 do not (their cost came only from the stale master). 262 codes have MRP 0 in Vasy (28 of them with stock). Sub-category exists only in sku_master (frozen 23 Sep); Vasy gives department + category.

**Files changed**
- `apps-script/Code.js`: removed `MASTER_ID`, `MASTER_GID`, `MASTER_MAP`, `readMasterByCanon_`, `syncProductsMasterOnly_` and the `V11_PRODUCTS_SB` switch; `syncProducts` = `syncProductsV11_` only (clear error if ProductsApi is missing). `PROD_HEADERS` unchanged (the 5 Master columns stay, blank).
- `apps-script/ProductsApi.js` (**products 1.5**): master never read; MRP / selling from Vasy only; cost = last Vasy bill only, else blank with info flag "no purchase bill"; brand / category: sku_master, then Vasy; Source = "Supabase"; flags: not in Vasy · no purchase bill (info) · no MRP in Vasy · inactive in Vasy · old code; Supabase unreadable → Products tab untouched, report "NOT changed", Settings › Product source "NOT synced …", Last product sync not moved; report rewritten without master lines.
- `frontend/VT_Purchase_Intelligence_V1_1.html` (chip "V1.1.14 · Vaigai"): Product data check — `pckHasMaster()`; without master data: no master lines / Source filter / master Excel columns; selling under each MRP; summary "N products from Vasy · not in Vasy · never bought since Apr 2024"; tile "no purchase bill"; warnings for a failed sync and for a sheet still on the master sync; ⚠ chip text "Product data needs a look". A tab written by products 1.3 / 1.4 still shows the old master view.
- Tests: `tests/server/hprod5.js` (new, 18 checks), `tests/dashboard/t48.js` (new, 14 checks), `tests/server/harness.js` (+ Session), `tests/server/hprod3.js` (master expectations removed), `tests/server/hprod.js` removed (tested the retired master fallback), `tests/run_all.sh`.
- `patches/v1.1.14/` (r108_server.py, r108_dash.py + README).

**Data / Sheet / API changes** — Products tab: same 29 columns; U–Y (Master …) now always blank; P Source always "Supabase"; Check values changed (see above). Settings B7 text. No route change (server stays 2.10). No Supabase change. Script Property `V11_PRODUCTS_SB` is no longer read (can be deleted).

**Backward-compatibility impact** — older dashboards keep working (columns unchanged; master lines simply blank). V1.1.14 on products 1.3 / 1.4 shows the old master view plus a "deploy products 1.5" warning. Products never bought since Apr 2024 now have no cost — the PO rate is typed as for any new product.

**Deployment** — went live together as V1.1.14 on 4 Dec 2026 — staff deployment version number not reported yet (ask the owner, then write it here) (Apps Script: Code + ProductsApi, run syncProducts once; dashboard file to every PC). V1.1.14 contains V1.1.10–V1.1.13.

**Tests performed** — `hprod5.js`: master sheet never opened (even with the old switch = off), MRP 0 not filled, cost from bill or blank, Master columns blank, flags, Settings source, report, getProducts, Supabase down → tab unchanged / sync date not moved / NOT synced message. `t48.js`: chip, summary, no master wording / Source filter, tiles, selling shown, Any difference = warnings only, ⚠ chip, Excel columns, failed-sync warning, older sync still shows master view. Full `run_all.sh`.
- LIVE checks: owner, 4 Dec 2026: "I have updated the latest file and it is working fine" (V1.1.14, which contains this release)

**Result** — ✅ LIVE — 4 Dec 2026, as part of V1.1.14

**Known issues** — ~9,500 codes never bought since 1 Apr 2024 have no cost. Name / brand / category still prefer the frozen sku_master over today's Vasy (124 names, ~1,030 brands / categories differ) — part of the product data work (R109 / V2). Vasy master vs batch rates: R109.

**V2 learning** — one product source (Vasy via Supabase); cost history needs bills from before Apr 2024 or a Vasy purchase-price field; rates need a batch-level table.
