/**
 * ProductsApi.gs — Vithya Traders Purchase Intelligence V1.1.2  [R34]
 *
 * Builds the "Products" tab from Supabase first, with the old master sheet filling the gaps.
 *
 *   Supabase sku_master   → canonical code, name, brand, category, sub-category, unit, w / wo item codes
 *   Supabase erp_snapshot → Vasy MRP, Vasy selling price, GST % and unit for each w / wo item code
 *   Master sheet          → anything Supabase does not have, and the COST price (excl GST)
 *
 * Price meaning (shown in the dashboard as "incl GST" / "excl GST"):
 *   GST Price / NonGST Price   = cost, EXCL GST (master sheet). The dashboard prefers the purchase register.
 *   GST MRP / NonGST MRP       = INCL GST (Vasy)
 *   GST Selling / NonGST Selling = INCL GST (Vasy)
 *
 * Read-only on Supabase. The key stays in Script Properties (VT_SB_KEY) — never in the browser.
 * If Supabase cannot be reached, the old master-only sync runs instead, so the tab is never emptied.
 *
 * A comparison is written to the tab "V1.1 Product Sync Report" on every run.
 *
 * [V1.1.12 R106 · products 1.3] (Nov 2026) — the master sheet is no longer kept up to date, so:
 *   • Supabase runs by DEFAULT (Code.js syncProducts; V11_PRODUCTS_SB = off is the only way back to master-only)
 *   • Supabase stock_live          → Stock w / Stock wo
 *   • Supabase purchase_bill_data  → cost = the LAST Vasy purchase bill rate (after discounts, excl GST) per w / wo code;
 *                                    the master cost is used only when Vasy has no purchase bill ("Cost Source")
 *   • erp_snapshot                 → HSN, active, last update
 *   • every row keeps the master's name / MRP / cost beside the Vasy values, and "Check" lists the differences:
 *     not in Vasy · not in master · name differs · MRP w differs · MRP wo differs · cost w differs · cost wo differs ·
 *     no MRP in Vasy · inactive in Vasy
 *   Stock and purchase bills are optional: if Supabase refuses them, the sync still runs and the report says why.
 *
 * [V1.1.13 R100 · products 1.4] (Dec 2026) — "not in Vasy" now means no Vasy item for either code (sku_master-only codes
 *   included). Such a code is an "old code" when exactly one product with the same name IS in Vasy; that Vasy code goes in
 *   the new last column "Vasy Code". Analyse › Product data check › "old code" is the clean-up list.
 *
 * [V1.1.14 R108 · products 1.5] (Dec 2026) — the Google MASTER SHEET IS NO LONGER READ (owner, 4 Dec 2026: it has not been
 *   updated for a long time; Supabase has every Vasy product). What changed:
 *   • name / brand / category / unit: sku_master first, then Vasy (erp_snapshot). Sub-category only exists in sku_master.
 *   • MRP / selling: Vasy only — no master fallback. MRP 0 / blank in Vasy → flag "no MRP in Vasy" (fix it in Vasy).
 *   • cost: the last Vasy purchase bill only (bills start 1 Apr 2024). None → cost blank + info flag "no purchase bill".
 *   • the 5 "Master ..." columns stay in the tab but are left blank; flags that compared with the master are gone
 *     (not in master · name differs · MRP w/wo differs · cost w/wo differs).
 *   • Supabase cannot be read → the Products tab is left as it was (never emptied), the report and Settings › Product
 *     source say "NOT synced", and Last product sync is not moved, so the dashboard warns after 2 days.
 *   Rates: Vasy keeps a MASTER rate and a BATCH rate (per purchase) for the same product. erp_snapshot gives ONE MRP and
 *   ONE selling price per code — which of the two is still to be confirmed. Showing both is separate work (R109).
 *
 * [V1.1.15 R110 · products 2.0] (Dec 2026) — the Products tab holds ONLY Vasy codes (owner, 8 Dec 2026: one product, one code).
 *   • one row per Vasy canonical code from erp_snapshot (w + wo pair): name, brand, category, department, unit, GST %, HSN,
 *     MRP + selling (Vasy), stock (stock_live), cost = last Vasy purchase bill (blank when none). Source = "Vasy".
 *   • sku_master (the old list from the old master sheet) is no longer a product source. It is read only for (a) the
 *     sub-category fallback and (b) building the ONE-TIME "Old Code Map" tab: every old code Vasy no longer has, with the
 *     Vasy code of the product with the same name. The dashboard shows that Vasy code on old PO lines ("was <old code>").
 *   • sub-category, step 1: latest Vasy purchase bill → Vasy product export (product_data) → old sku_master value (only codes
 *     still in Vasy; matched Vasy bills on 99.5%) → blank. Column "Subcategory From" says which. Step 2 (all products, from
 *     Vasy's product-details call via the V2 Neon extract) is planned — see docs/plans/R110_STEP2_REQUEST_FOR_V2.md.
 *   • ONE-TIME frozen backup: before the first products 2.0 write, the Products tab is copied to "Products backup 2026-12"
 *     (Script Property V11_PROD_BACKUP_DONE remembers it, so it is never overwritten).
 *   • Check flags: no purchase bill (info) · no MRP in Vasy · inactive in Vasy · no sub-category (info).
 *   • Two columns appended: Department, Subcategory From. Vasy Code (col AC) and the 5 Master columns stay, blank.
 */

var PRODUCTS_V11_VERSION = 'products 2.0 (V1.1.15)';
var PROD_REPORT_TAB = 'V1.1 Product Sync Report';

function prodSbGetAll_(table, select, order) {
  var key = PropertiesService.getScriptProperties().getProperty('VT_SB_KEY');
  if (!key) throw new Error('VT_SB_KEY not set in Script Properties');
  var base = 'https://kssydapdfmkfufrqhwzp.supabase.co/rest/v1/' + table + '?select=' + encodeURIComponent(select) + '&order=' + order;
  var size = 1000, out = [], offset = 0, guard = 0;
  while (guard++ < 60) {
    var reqs = [];
    for (var k = 0; k < 5; k++) reqs.push({ url: base + '&offset=' + (offset + k * size) + '&limit=' + size, method: 'get', muteHttpExceptions: true,
      headers: { apikey: key, Authorization: 'Bearer ' + key, Accept: 'application/json' } });
    var res = UrlFetchApp.fetchAll(reqs), short = false;
    for (var r = 0; r < res.length; r++) {
      var code = res[r].getResponseCode();
      if (code < 200 || code >= 300) throw new Error(table + ': Supabase HTTP ' + code + ' ' + String(res[r].getContentText()).slice(0, 150));
      var rows = JSON.parse(res[r].getContentText());
      for (var i = 0; i < rows.length; i++) out.push(rows[i]);
      if (rows.length < size) { short = true; break; }
    }
    if (short) break;
    offset += 5 * size;
  }
  return out;
}

function prodUnit_(u) {
  u = String(u || '').trim().toUpperCase();
  if (!u) return '';
  if (u === 'NUMBERS' || u === 'NOS' || u === 'NO' || u === 'NUMBER') return 'nos';
  if (u === 'KILOGRAMS' || u === 'KGS' || u === 'KG') return 'kg';
  if (u === 'METERS' || u === 'MTR' || u === 'METRE' || u === 'METRES') return 'metre';
  if (u === 'SET' || u === 'SETS') return 'set';
  return u.toLowerCase();
}
function prodR3_(v) { if (v === '' || v == null || isNaN(Number(v))) return ''; return Math.round(Number(v) * 1000) / 1000; }
function prodPos_(v) { v = prodR3_(v); return (v === '' || !(v > 0)) ? '' : v; }   // [V1.1.3] 0 counts as missing → master fallback
function prodCanon_(c) { return String(c || '').replace(/\/+\s*$/, '').trim(); }
function prodStripLane_(n) { return String(n || '').replace(/\s*\/+\s*$/, '').trim(); }

function syncProductsV11_() {
  var started = new Date();
  var erp;
  try {
    erp = prodSbGetAll_('erp_snapshot', 'item_code,product_name,data', 'item_code.asc');
    if (!erp.length) throw new Error('erp_snapshot returned no rows');
  } catch (e) {
    // [V1.1.14 R108] keep the current Products tab exactly as it is, say so, never empty it
    var msg = 'Supabase could not be read — the Products tab was NOT changed (still the last good list). ' + (e && e.message || e);
    prodReport_(started, null, msg);
    var ss0 = SpreadsheetApp.getActiveSpreadsheet(), st0 = ss0.getSheetByName(TABS.SET), sh0 = ss0.getSheetByName(TABS.PROD);
    if (st0) st0.getRange('A7:B7').setValues([['Product source', 'NOT synced ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM HH:mm') + ' — Supabase could not be read (' + PRODUCTS_V11_VERSION + ')']]);
    return sh0 ? Math.max(0, sh0.getLastRow() - 1) : 0;
  }
  // optional tables — the sync still runs without them (the report says which one failed)
  var extraErr = [], stock = [], bills = [], sku = [], pexp = [];
  try { stock = prodSbGetAll_('stock_live', 'item_code,qty_w,qty_wo', 'item_code.asc'); } catch (e) { extraErr.push('stock_live: ' + (e && e.message || e)); }
  try { bills = prodSbGetAll_('purchase_bill_data', 'id,item_code,bill_date,rate,qty,discount_1,discount_2,flat_discount_amount,department,category,sub_category', 'id.asc'); } catch (e) { extraErr.push('purchase_bill_data: ' + (e && e.message || e)); }
  try { sku = prodSbGetAll_('sku_master', 'parent_sku,product_name,sub_category,gst_item_code,nongst_item_code', 'parent_sku.asc'); } catch (e) { extraErr.push('sku_master (old list — sub-category fallback and old-code map only): ' + (e && e.message || e)); }
  try { pexp = prodSbGetAll_('product_data', 'item_code,sub_category,loaded_at', 'loaded_at.asc'); } catch (e) { extraErr.push('product_data: ' + (e && e.message || e)); }
  var ST = {};
  stock.forEach(function (r) { var c = prodCanon_(r.item_code); if (c) ST[c] = { w: prodR3_(r.qty_w), wo: prodR3_(r.qty_wo) }; });
  var LC = prodLastCost_(bills);
  var SC = prodSubcats_(bills, pexp, sku);   // [R110] canon → {sc, src}

  // Vasy items (erp_snapshot) by item code
  var E = {};
  erp.forEach(function (r) {
    var d = r.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { d = {}; } }
    d = d || {};
    E[String(r.item_code || '').trim()] = { name: String(d.productName || r.product_name || ''), mrp: prodPos_(d.mrp), sp: prodPos_(d.sellingPrice),
      tax: (d.taxRate === '' || d.taxRate == null) ? '' : Number(d.taxRate), unit: prodUnit_(d.measurement), brand: String(d.brand || ''), cat: String(d.category || ''),
      dept: String(d.department || ''), hsn: String(d.hsnCode == null ? '' : d.hsnCode), active: d.active !== false && String(d.active) !== 'false', upd: String(d.updatedDate || '').slice(0, 10) };
  });
  // [V1.1.15 R110] one product = one Vasy canonical code (w code + wo code). sku_master codes are NOT products any more.
  var P = {}, order = [];
  Object.keys(E).sort().forEach(function (code) {
    var c = prodCanon_(code); if (!c) return;
    if (!P[c]) { P[c] = { canon: c, gstCode: '', nonCode: '' }; order.push(c); }
    if (/\/\s*$/.test(code)) P[c].nonCode = code; else P[c].gstCode = code;
  });

  var rows = [], rep = [], repTop = [], cNoMrp = 0, cSpDiff = 0, cNoSub = 0, FL = {}, cVasyCost = 0, cNoCost = 0, SS = {};
  order.forEach(function (c) {
    var p = P[c], eg = p.gstCode ? E[p.gstCode] : null, en = p.nonCode ? E[p.nonCode] : null;
    var name = (eg && prodStripLane_(eg.name)) || (en && prodStripLane_(en.name)) || '';
    if (!name) return;
    var gstMrp = (eg && eg.mrp !== '') ? eg.mrp : '', nonMrp = (en && en.mrp !== '') ? en.mrp : '';
    var gstSp = (eg && eg.sp !== '') ? eg.sp : '', nonSp = (en && en.sp !== '') ? en.sp : '';
    if ((eg && eg.mrp !== '' && eg.sp !== '' && Math.abs(eg.mrp - eg.sp) > 0.005) || (en && en.mrp !== '' && en.sp !== '' && Math.abs(en.mrp - en.sp) > 0.005)) cSpDiff++;
    var lcG = (p.gstCode && LC[p.gstCode]) || null, lcN = (p.nonCode && LC[p.nonCode]) || null;
    var costSrc = (lcG || lcN) ? 'Vasy bill' : '';
    if (lcG || lcN) cVasyCost++; else cNoCost++;
    var lastBuy = [lcG && lcG.date, lcN && lcN.date].filter(Boolean).sort().pop() || '';
    var sc = SC[c] || { sc: '', src: '' };
    if (!sc.sc) cNoSub++; else SS[sc.src] = (SS[sc.src] || 0) + 1;
    var stk = ST[c] || {};
    var upd = [eg && eg.upd, en && en.upd].filter(Boolean).sort().pop() || '';
    var flags = [];
    if (!lcG && !lcN) flags.push('no purchase bill');                                  // info: never bought since 1 Apr 2024 → cost blank
    if (gstMrp === '' && nonMrp === '') flags.push('no MRP in Vasy');
    if ((eg && eg.active === false) || (en && en.active === false)) flags.push('inactive in Vasy');
    if (!sc.sc) flags.push('no sub-category');                                          // info
    flags.forEach(function (f) { FL[f] = (FL[f] || 0) + 1; });
    var e1 = eg || en;
    rows.push([c, name, e1.brand || (en && en.brand) || '', e1.cat || (en && en.cat) || '', sc.sc,
      p.gstCode, lcG ? lcG.cost : '', p.nonCode, lcN ? lcN.cost : '',
      gstMrp, nonMrp, gstSp, nonSp, e1.unit || (en && en.unit) || '', (eg && eg.tax !== '') ? eg.tax : '', 'Vasy',
      (eg && eg.hsn) || (en && en.hsn) || '', stk.w === undefined ? '' : stk.w, stk.wo === undefined ? '' : stk.wo, lastBuy,
      '', '', '', '', '', flags.join('; '), upd, costSrc, '', e1.dept || (en && en.dept) || '', sc.src]);
    if (gstMrp === '' && nonMrp === '') { cNoMrp++; if (repTop.length < 3000) repTop.push([c, name, p.gstCode, gstMrp, p.nonCode, nonMrp, 'NO MRP — Vasy has MRP 0 / blank: set the MRP in Vasy']); }
  });

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var dest = ss.getSheetByName(TABS.PROD) || ss.insertSheet(TABS.PROD);
  // [R110] ONE-TIME frozen backup of the list as it was before products 2.0 (never overwritten afterwards)
  var backupNote = prodBackupOnce_(ss, dest);
  // [R110] ONE-TIME old-code map (old code → Vasy code with the same name), frozen once written
  var ocm = prodOldCodeMapOnce_(ss, sku, E, P);
  if (dest.getMaxColumns() < PROD_HEADERS.length) dest.insertColumnsAfter(dest.getMaxColumns(), PROD_HEADERS.length - dest.getMaxColumns());
  dest.getRange(1, 1, 1, PROD_HEADERS.length).setValues([PROD_HEADERS]).setFontWeight('bold');
  if (dest.getLastRow() > 1) dest.getRange(2, 1, dest.getLastRow() - 1, PROD_HEADERS.length).clearContent();
  if (rows.length) dest.getRange(2, 1, rows.length, PROD_HEADERS.length).setValues(rows);

  var st = ss.getSheetByName(TABS.SET);
  if (st) {
    st.getRange('A4:B4').setValues([['Last product sync', new Date()]]);
    st.getRange('A5:B5').setValues([['Products synced', rows.length]]);
    st.getRange('A7:B7').setValues([['Product source', 'Vasy codes only (' + PRODUCTS_V11_VERSION + ')']]);
  }
  prodReport_(started, { total: rows.length, erpRows: erp.length, spDiff: cSpDiff, noMrp: cNoMrp, noSub: cNoSub, subSrc: SS,
    flags: FL, vasyCost: cVasyCost, noCost: cNoCost, stockRows: stock.length, billRows: bills.length, skuRows: sku.length,
    oldMap: ocm, backup: backupNote, extraErr: extraErr.join(' | ') }, '', repTop.concat(rep));
  return rows.length;
}

// [V1.1.15 R110] sub-category, step 1: latest Vasy purchase bill → Vasy product export → old sku_master value (codes still in Vasy)
function prodSubcats_(bills, pexp, sku) {
  var SC = {}, best = {};
  function ok(v) { v = String(v == null ? '' : v).trim(); return (v && v !== '-') ? v : ''; }
  (bills || []).forEach(function (b) {
    var c = prodCanon_(b.item_code), v = ok(b.sub_category); if (!c || !v) return;
    var k = prodBillDate_(b.bill_date) + '|' + ('000000000' + (Number(b.id) || 0)).slice(-10);
    if (!best[c] || k > best[c]) { best[c] = k; SC[c] = { sc: v, src: 'Vasy bill' }; }
  });
  (pexp || []).forEach(function (r) { var c = prodCanon_(r.item_code), v = ok(r.sub_category); if (c && v && !SC[c]) SC[c] = { sc: v, src: 'Vasy export' }; });
  (sku || []).forEach(function (r) {
    var v = ok(r.sub_category); if (!v) return;
    [r.parent_sku, r.gst_item_code, r.nongst_item_code].forEach(function (x) { var c = prodCanon_(x); if (c && !SC[c]) SC[c] = { sc: v, src: 'old list' }; });
  });
  return SC;
}

var PROD_BACKUP_TAB = 'Products backup 2026-12';
var PROD_OLDMAP_TAB = 'Old Code Map';
var PROD_OLDMAP_HEADERS = ['Old Code', 'Old w code', 'Old wo code', 'Old product name', 'Vasy Code', 'Vasy product name', 'Note'];

// copy the Products tab once, before the first products 2.0 write; a Script Property remembers it was done
function prodBackupOnce_(ss, dest) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('V11_PROD_BACKUP_DONE')) return 'backup already taken (' + props.getProperty('V11_PROD_BACKUP_DONE') + ')';
    if (ss.getSheetByName(PROD_BACKUP_TAB)) { props.setProperty('V11_PROD_BACKUP_DONE', 'tab existed'); return 'backup tab already there'; }
    if (!dest || dest.getLastRow() < 2) return 'nothing to back up';
    var cp = dest.copyTo(ss); cp.setName(PROD_BACKUP_TAB);
    var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM yyyy HH:mm');
    props.setProperty('V11_PROD_BACKUP_DONE', when);
    return 'backup taken ' + when + ' → tab "' + PROD_BACKUP_TAB + '" (' + (dest.getLastRow() - 1) + ' rows, frozen)';
  } catch (e) { return 'backup FAILED: ' + (e && e.message || e); }
}

// build the Old Code Map once: every sku_master code that Vasy no longer has; Vasy Code = the one Vasy product with the same name
function prodOldCodeMapOnce_(ss, sku, E, P) {
  var sh = ss.getSheetByName(PROD_OLDMAP_TAB);
  if (sh && sh.getLastRow() > 1) return { built: false, rows: sh.getLastRow() - 1 };
  if (!sku || !sku.length) return { built: false, rows: 0, note: 'sku_master not read — map not built' };
  var VN = {};
  Object.keys(P).forEach(function (c) { var p = P[c], e = (p.gstCode && E[p.gstCode]) || (p.nonCode && E[p.nonCode]); if (!e) return;
    var nm = prodNormName_(e.name); if (!nm) return; VN[nm] = (VN[nm] === undefined) ? c : null; });
  var out = [], twins = 0;
  sku.forEach(function (r) {
    var c = prodCanon_(r.parent_sku); if (!c) return;
    var g = String(r.gst_item_code || '').trim(), n = String(r.nongst_item_code || '').trim();
    if (P[c] || (g && E[g]) || (n && E[n])) return;                                   // still a Vasy code → not old
    var tw = VN[prodNormName_(r.product_name)] || '';
    if (tw) twins++;
    out.push([c, g, n, prodStripLane_(r.product_name), tw, tw ? (function () { var p = P[tw], e = (p.gstCode && E[p.gstCode]) || (p.nonCode && E[p.nonCode]); return prodStripLane_(e.name); })() : '',
      tw ? 'same name in Vasy' : 'not in Vasy — no Vasy product with this name']);
  });
  sh = sh || ss.insertSheet(PROD_OLDMAP_TAB);
  sh.getRange(1, 1, 1, PROD_OLDMAP_HEADERS.length).setValues([PROD_OLDMAP_HEADERS]).setFontWeight('bold');
  if (out.length) sh.getRange(2, 1, out.length, PROD_OLDMAP_HEADERS.length).setValues(out);
  return { built: true, rows: out.length, twins: twins };
}
// for the dashboard (inside productSync): [[old code, Vasy code, old name], …]
function readOldCodeMap_() {
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PROD_OLDMAP_TAB);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().filter(function (r) { return String(r[0] || '').trim(); })
      .map(function (r) { return [String(r[0]).trim(), String(r[4] || '').trim(), String(r[3] || '').trim()]; });
  } catch (e) { return []; }
}
// run by hand only if the map must be rebuilt (deletes and rebuilds the Old Code Map tab from sku_master + erp_snapshot)
function rebuildOldCodeMap() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(PROD_OLDMAP_TAB);
  if (sh) ss.deleteSheet(sh);
  return syncProductsV11_();
}

function prodReport_(started, s, err, rep) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(PROD_REPORT_TAB) || ss.insertSheet(PROD_REPORT_TAB);
    sh.clear();
    var head = [['V1.1 Product Sync Report', PRODUCTS_V11_VERSION], ['Run at', started], ['Took (seconds)', Math.round((new Date() - started) / 1000)]];
    if (err) head.push(['RESULT', err]);
    if (s) {
      head.push(['IN VASY BUT NO MRP (fix in Vasy — listed below)', s.noMrp], ['Products written (Vasy codes only)', s.total], ['Source', 'Vasy via Supabase erp_snapshot — old codes are NOT products (R110)'],
        ['Vasy selling price differs from Vasy MRP', s.spDiff], ['No sub-category', s.noSub],
        ['Sub-category from the latest Vasy bill', (s.subSrc || {})['Vasy bill'] || 0], ['Sub-category from the Vasy product export', (s.subSrc || {})['Vasy export'] || 0],
        ['Sub-category from the old list (code still in Vasy)', (s.subSrc || {})['old list'] || 0],
        ['Old Code Map', s.oldMap ? ((s.oldMap.built ? 'built now: ' : 'kept (frozen): ') + s.oldMap.rows + ' old codes' + (s.oldMap.twins != null ? ', ' + s.oldMap.twins + ' with a same-name Vasy code' : '') + (s.oldMap.note ? ' — ' + s.oldMap.note : '')) : ''],
        ['Backup of the old list', s.backup || ''],
        ['Supabase erp_snapshot rows', s.erpRows], ['Supabase sku_master rows (old list)', s.skuRows]);
      if (s.flags) {   // [R106]
        head.push(['Cost from the last Vasy purchase bill', s.vasyCost], ['In Vasy, no purchase bill since 1 Apr 2024 (cost blank)', s.noCost],
          ['Supabase stock_live rows', s.stockRows], ['Supabase purchase_bill_data rows', s.billRows]);
        Object.keys(s.flags).sort().forEach(function (k) { head.push(['Check: ' + k, s.flags[k]]); });
        if (s.extraErr) head.push(['Optional tables not read', s.extraErr]);
      }
      head.push(['Prices', 'MRP and Selling = incl GST (Vasy). Price = cost, excl GST: the last Vasy purchase bill (blank when there is none).']);
    }
    sh.getRange(1, 1, head.length, 2).setValues(head);
    sh.getRange(1, 1, 1, 2).setFontWeight('bold');
    if (rep && rep.length) {
      var r0 = head.length + 2;
      var h = ['Canonical Code', 'Product', 'w code', 'Vasy MRP w (incl GST)', 'wo code', 'Vasy MRP wo', 'Note'];
      sh.getRange(r0, 1, 1, h.length).setValues([h]).setFontWeight('bold');
      sh.getRange(r0 + 1, 1, rep.length, h.length).setValues(rep);
    }
  } catch (e) { }
}

// [V1.1.12 R106] last purchase cost per item code from Vasy purchase bills: rate after discounts, excl GST
function prodBillDate_(s) { s = String(s || '').trim(); var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; }
function prodLastCost_(bills) {
  var LC = {};
  (bills || []).forEach(function (b) {
    var code = String(b.item_code || '').trim(); if (!code) return;
    var rate = Number(b.rate) || 0, qty = Number(b.qty) || 0; if (!(rate > 0)) return;
    var d1 = Number(b.discount_1) || 0, d2 = Number(b.discount_2) || 0, flat = Number(b.flat_discount_amount) || 0;
    var cost = rate * (1 - d1 / 100) * (1 - d2 / 100) - (qty > 0 ? flat / qty : 0);
    if (!(cost > 0)) return;
    var date = prodBillDate_(b.bill_date), id = Number(b.id) || 0, o = LC[code];
    if (!o || date > o.date || (date === o.date && id > o.id)) LC[code] = { cost: Math.round(cost * 1000) / 1000, date: date, id: id };
  });
  return LC;
}
function prodNormName_(n) { return String(n || '').toUpperCase().replace(/\s*\/+\s*$/, '').replace(/[^A-Z0-9]+/g, ' ').trim(); }
function prodDiff_(a, b, pct) { a = Number(a) || 0; b = Number(b) || 0; return a > 0 && b > 0 && Math.abs(a - b) / b > pct; }
// [V1.1.15 R110] prodFlags_() removed — the flags are set inside syncProductsV11_() (Vasy codes only).

// [V1.1.6] Vasy prices reach Supabase every night at about 3:05 am IST, so the product sync must run AFTER that.
// Run this ONCE from the editor: it replaces the 2 am product-sync trigger with a 5 am one.
function v11ProductSyncAt5am() {
  var trigs = ScriptApp.getProjectTriggers(), n = 0;
  for (var i = 0; i < trigs.length; i++) if (trigs[i].getHandlerFunction() === 'syncProducts') { ScriptApp.deleteTrigger(trigs[i]); n++; }
  ScriptApp.newTrigger('syncProducts').timeBased().everyDays(1).atHour(5).create();
  return 'Product sync now runs daily at about 5 am (removed ' + n + ' old trigger(s)).';
}
