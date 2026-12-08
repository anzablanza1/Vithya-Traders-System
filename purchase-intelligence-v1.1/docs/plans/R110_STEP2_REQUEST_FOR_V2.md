# R110 step 2 — request to the V2 raw-extract work: product details for every Vasy product

Raised: 8 Dec 2026 · Owner approved Step 2 ("Step 2 - yes", 8 Dec 2026, 22:32) · Status: 📝 to be built in the V2 chat
(branch `v2-development`, Neon project `vt-raw-api`). The V1.1 side (reading it) is built only after V2 delivers.

## Why
- Purchase V1.1 needs each product's **sub-category** kept current, and later Vasy's **batch rates** (R109: purchase price,
  landing cost, MRP / selling per batch beside the master rate).
- Vasy's bulk product lists (`products`, `productlist`, `products_inventory`) do not carry sub-category or batches.
  Only `GET /api/v1/product/details?branchId=21024&productIds=…` does (seen in raw.responses, 7 Dec 2026: 5 ids per call,
  9.2 s; 3 of 5 had a sub-category; every product had `productVariantDetails` with `isBatch`, purchasePrice, landingCost, mrp).
- Today Purchase V1.1 gets sub-category from Vasy purchase bills + the frozen old list: 3,431 of 7,364 products (47%).
- V1 makes no new Vasy API calls (V1 API freeze, 6 Dec 2026), so this pull belongs to the V2 extractor.

## What V2 is asked to add
1. **Full pass once**: `product_details` for every productId in the latest `products` extract (≈14,143), stored byte-for-byte in
   `raw.responses` like every other endpoint. First find the largest number of ids Vasy accepts per call (5 worked).
   Estimated ≈7 h at 5 ids / 9 s — run it through the queue in the quiet hours.
2. **Nightly top-up**: only products that are new or whose `updatedDate` / `batchUpdatedDate` changed since the last pull.
3. **A small read-only "bridge" for V1.1** (separate schema, e.g. `v1_bridge`), rebuilt after each pull — views or tables:
   - `v1_bridge.product_info`: item_code, product_id, product_name, department, category, sub_category, brand, sub_brand,
     updated_at (one row per Vasy item code, w and wo).
   - `v1_bridge.product_batches` (for R109, can come later): item_code, variant / batch id, batch no, purchase_price,
     landing_cost, mrp, selling_price, qty, updated_at.
4. **A read-only login** for V1.1 (e.g. role `v1_reader`, SELECT on `v1_bridge` only — nothing else). Its connection string is
   given to the owner privately and pasted by him into the purchase sheet's Script Properties (e.g. `NEON_V1_READ`).
   **Never written into Git.**

## What V1.1 will then do (after V2 delivers; separate V1.1 release)
- products sync (Apps Script) reads `v1_bridge.product_info` over Neon's HTTPS SQL endpoint (UrlFetchApp POST to
  `https://<endpoint>/sql`, header `Neon-Connection-String`) after the nightly pull, and uses it as the **first** source for
  sub-category (then the Vasy bill, then the old list). If Neon cannot be read, step 1 keeps working.
- R109: the same route for batch rates.

## Owner decisions already taken
- Step 2: yes (8 Dec 2026). Purchase V1.1 may read the V2 store, read-only.
- Supabase stays for FTP data; the V2 raw store is Neon `vt-raw-api` (7 Dec 2026).
