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
 */

var PRODUCTS_V11_VERSION = 'products 1.4 (V1.1.13)';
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
  var sku, erp;
  try {
    sku = prodSbGetAll_('sku_master', 'parent_sku,product_name,category,sub_category,brand,uom,gst_item_code,nongst_item_code,active', 'parent_sku.asc');
    erp = prodSbGetAll_('erp_snapshot', 'item_code,product_name,data', 'item_code.asc');
  } catch (e) {
    prodReport_(started, null, 'Supabase could not be read — used the master sheet only. ' + (e && e.message || e));
    return syncProductsMasterOnly_();
  }
  // [R106] optional Supabase tables — the sync still runs without them
  var extraErr = [], stock = [], bills = [];
  try { stock = prodSbGetAll_('stock_live', 'item_code,qty_w,qty_wo', 'item_code.asc'); } catch (e) { extraErr.push('stock_live: ' + (e && e.message || e)); }
  try { bills = prodSbGetAll_('purchase_bill_data', 'id,item_code,bill_date,rate,qty,discount_1,discount_2,flat_discount_amount', 'id.asc'); } catch (e) { extraErr.push('purchase_bill_data: ' + (e && e.message || e)); }
  var ST = {};
  stock.forEach(function (r) { var c = prodCanon_(r.item_code); if (c) ST[c] = { w: prodR3_(r.qty_w), wo: prodR3_(r.qty_wo) }; });
  var LC = prodLastCost_(bills);
  var master = {};
  var masterErr = '';
  try { master = readMasterByCanon_(); } catch (e2) { masterErr = String(e2 && e2.message || e2); }

  // erp by item code
  var E = {};
  erp.forEach(function (r) {
    var d = r.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { d = {}; } }
    d = d || {};
    E[String(r.item_code || '').trim()] = { name: String(d.productName || r.product_name || ''), mrp: prodPos_(d.mrp), sp: prodPos_(d.sellingPrice),
      tax: (d.taxRate === '' || d.taxRate == null) ? '' : Number(d.taxRate), unit: prodUnit_(d.measurement), brand: String(d.brand || ''), cat: String(d.category || ''),
      hsn: String(d.hsnCode == null ? '' : d.hsnCode), active: d.active !== false && String(d.active) !== 'false', upd: String(d.updatedDate || '').slice(0, 10) };   // [R106]
  });

  var P = {}, order = [];
  function get(c) { if (!P[c]) { P[c] = { canon: c, inSb: false, inMaster: false }; order.push(c); } return P[c]; }
  sku.forEach(function (r) {
    var c = prodCanon_(r.parent_sku); if (!c) return;
    var p = get(c); p.inSb = true;
    p.name = prodStripLane_(r.product_name); p.brand = r.brand || ''; p.cat = r.category || ''; p.subcat = r.sub_category || '';
    p.unit = prodUnit_(r.uom); p.gstCode = String(r.gst_item_code || '').trim(); p.nonCode = String(r.nongst_item_code || '').trim();
  });
  Object.keys(E).forEach(function (code) {
    var c = prodCanon_(code); if (!c) return;
    var p = get(c); p.inSb = true;
    var isNon = /\/\s*$/.test(code);
    if (isNon) { if (!p.nonCode) p.nonCode = code; } else { if (!p.gstCode) p.gstCode = code; }
  });
  Object.keys(master).forEach(function (c) { var p = get(c); p.inMaster = true; });

  var rows = [], rep = [], repTop = [], cNoMrp = 0, cBoth = 0, cSb = 0, cMa = 0, cDiff = 0, cPrice = 0, cFb = 0, cSpDiff = 0;
  var FL = {}, cVasyCost = 0, cMasterCost = 0;   // [R106] flag counts
  // [R100] names of products that ARE in Vasy → their code (only when one product has that name)
  var VN = {};
  order.forEach(function (c) { var p = P[c]; var e1 = p.gstCode ? E[p.gstCode] : null, e2 = p.nonCode ? E[p.nonCode] : null; if (!e1 && !e2) return;
    var nm = prodNormName_(p.name || (e1 && prodStripLane_(e1.name)) || (e2 && prodStripLane_(e2.name)) || ''); if (!nm) return;
    VN[nm] = (VN[nm] === undefined) ? c : null; });
  order.forEach(function (c) {
    var p = P[c], m = master[c] || {};
    var eg = p.gstCode ? E[p.gstCode] : null, en = p.nonCode ? E[p.nonCode] : null;
    var name = p.name || m.name || (eg && prodStripLane_(eg.name)) || (en && prodStripLane_(en.name)) || '';
    if (!name) return;
    // Supabase (Vasy) is the truth; the master sheet is only a fallback so the upload file never gets a blank / 0 MRP
    var mG = prodPos_(m.gstMrp), mN = prodPos_(m.nonMrp);
    var gstMrp = (eg && eg.mrp !== '') ? eg.mrp : (mG !== '' ? mG : mN);
    var nonMrp = (en && en.mrp !== '') ? en.mrp : (mN !== '' ? mN : mG);
    if ((eg && eg.mrp === '' && gstMrp !== '') || (en && en.mrp === '' && nonMrp !== '') || (!eg && gstMrp !== '') || (!en && nonMrp !== '')) cFb++;
    if ((eg && eg.mrp !== '' && eg.sp !== '' && Math.abs(eg.mrp - eg.sp) > 0.005) || (en && en.mrp !== '' && en.sp !== '' && Math.abs(en.mrp - en.sp) > 0.005)) cSpDiff++;
    var gstSp = (eg && eg.sp !== '') ? eg.sp : '';
    var nonSp = (en && en.sp !== '') ? en.sp : '';
    if (eg || en) cPrice++;
    var unit = p.unit || (eg && eg.unit) || (en && en.unit) || '';
    var tax = (eg && eg.tax !== '') ? eg.tax : '';
    var src = (p.inSb && p.inMaster) ? 'Supabase+Master' : (p.inSb ? 'Supabase' : 'Master');
    if (p.inSb && p.inMaster) cBoth++; else if (p.inSb) cSb++; else cMa++;
    // [R106] cost: last Vasy purchase bill first, master only when Vasy has none
    var gCode = p.gstCode || m.gstCode || '', nCode = p.nonCode || m.nonCode || '';
    var lcG = (gCode && LC[gCode]) || (!nCode && LC[c]) || null, lcN = (nCode && LC[nCode]) || null;
    var mCostG = (m.gstPrice === undefined ? '' : m.gstPrice), mCostN = (m.nonPrice === undefined ? '' : m.nonPrice);
    var costG = lcG ? lcG.cost : mCostG, costN = lcN ? lcN.cost : mCostN;
    var costSrc = (lcG || lcN) ? 'Vasy bill' : ((prodPos_(mCostG) !== '' || prodPos_(mCostN) !== '') ? 'Master' : '');
    if (lcG || lcN) cVasyCost++; else if (costSrc === 'Master') cMasterCost++;
    var lastBuy = [lcG && lcG.date, lcN && lcN.date].filter(Boolean).sort().pop() || '';
    var hsn = (eg && eg.hsn) || (en && en.hsn) || '';
    var stk = ST[c] || {};
    var upd = [eg && eg.upd, en && en.upd].filter(Boolean).sort().pop() || '';
    var flags = prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN);
    var vasyCode = '';
    if (!eg && !en) { var tw = VN[prodNormName_(name)]; if (tw && tw !== c) { vasyCode = tw; flags.push('old code'); } }   // [R100]
    flags.forEach(function (f) { FL[f] = (FL[f] || 0) + 1; });
    rows.push([c, name, p.brand || m.brand || (eg && eg.brand) || '', p.cat || m.cat || (eg && eg.cat) || '', p.subcat || m.subcat || '',
      gCode, costG, nCode, costN,
      gstMrp, nonMrp, gstSp, nonSp, unit, tax, src,
      hsn, stk.w === undefined ? '' : stk.w, stk.wo === undefined ? '' : stk.wo, lastBuy, m.name || '',
      (m.gstMrp === undefined ? '' : m.gstMrp), (m.nonMrp === undefined ? '' : m.nonMrp), mCostG, mCostN, flags.join('; '), upd, costSrc, vasyCode]);
    // report lines
    var note = '';
    if (src === 'Master') note = 'only in the master sheet';
    else if (src === 'Supabase') note = 'only in Supabase';
    var mg = Number(m.gstMrp) || 0, vg = (eg && Number(eg.mrp)) || 0;
    if (mg && vg && Math.abs(mg - vg) / vg > 0.01) { note = (note ? note + '; ' : '') + 'MRP w differs (master ' + mg + ' vs Vasy ' + vg + ')'; cDiff++; }
    var noMrp = (eg || en) && gstMrp === '' && nonMrp === '';                       // [V1.1.6] in Vasy, but no MRP anywhere
    if (noMrp) { cNoMrp++; note = 'NO MRP — Vasy has MRP 0 / blank and the master has none: set the MRP in Vasy' + (note ? '; ' + note : ''); }
    if (note && rep.length < 6000) (noMrp ? repTop : rep).push([c, name, src, m.gstMrp === undefined ? '' : m.gstMrp, eg ? eg.mrp : '', m.nonMrp === undefined ? '' : m.nonMrp, en ? en.mrp : '', note]);
  });

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var dest = ss.getSheetByName(TABS.PROD) || ss.insertSheet(TABS.PROD);
  if (dest.getMaxColumns() < PROD_HEADERS.length) dest.insertColumnsAfter(dest.getMaxColumns(), PROD_HEADERS.length - dest.getMaxColumns());
  dest.getRange(1, 1, 1, PROD_HEADERS.length).setValues([PROD_HEADERS]).setFontWeight('bold');
  if (dest.getLastRow() > 1) dest.getRange(2, 1, dest.getLastRow() - 1, PROD_HEADERS.length).clearContent();
  if (rows.length) dest.getRange(2, 1, rows.length, PROD_HEADERS.length).setValues(rows);

  var st = ss.getSheetByName(TABS.SET);
  if (st) {
    st.getRange('A4:B4').setValues([['Last product sync', new Date()]]);
    st.getRange('A5:B5').setValues([['Products synced', rows.length]]);
    st.getRange('A7:B7').setValues([['Product source', 'Supabase + master (' + PRODUCTS_V11_VERSION + ')']]);
  }
  prodReport_(started, { total: rows.length, both: cBoth, sbOnly: cSb, masterOnly: cMa, withVasyPrice: cPrice, mrpDiff: cDiff,
    skuRows: sku.length, erpRows: erp.length, masterRows: Object.keys(master).length, masterErr: masterErr, fallback: cFb, spDiff: cSpDiff, noMrp: cNoMrp,
    flags: FL, vasyCost: cVasyCost, masterCost: cMasterCost, stockRows: stock.length, billRows: bills.length, extraErr: extraErr.join(' | ') }, '', repTop.concat(rep));
  return rows.length;
}

function prodReport_(started, s, err, rep) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(PROD_REPORT_TAB) || ss.insertSheet(PROD_REPORT_TAB);
    sh.clear();
    var head = [['V1.1 Product Sync Report', PRODUCTS_V11_VERSION], ['Run at', started], ['Took (seconds)', Math.round((new Date() - started) / 1000)]];
    if (err) head.push(['RESULT', err]);
    if (s) {
      head.push(['IN VASY BUT NO MRP ANYWHERE (fix in Vasy — listed first below)', s.noMrp], ['Products written', s.total], ['In Supabase AND master', s.both], ['Only in Supabase', s.sbOnly], ['Only in master sheet', s.masterOnly],
        ['With a Vasy MRP / selling price', s.withVasyPrice], ['MRP filled from the master sheet (Vasy had none / 0)', s.fallback],
        ['Vasy selling price differs from Vasy MRP', s.spDiff], ['MRP (w) differs master vs Vasy by more than 1%', s.mrpDiff],
        ['Supabase sku_master rows', s.skuRows], ['Supabase erp_snapshot rows', s.erpRows], ['Master sheet products', s.masterRows]);
      if (s.masterErr) head.push(['Master sheet problem', s.masterErr]);
      if (s.flags) {   // [R106]
        head.push(['Cost from the last Vasy purchase bill', s.vasyCost], ['Cost from the master sheet (no Vasy bill)', s.masterCost],
          ['Supabase stock_live rows', s.stockRows], ['Supabase purchase_bill_data rows', s.billRows]);
        Object.keys(s.flags).sort().forEach(function (k) { head.push(['Check: ' + k, s.flags[k]]); });
        if (s.extraErr) head.push(['Optional tables not read', s.extraErr]);
      }
      head.push(['Prices', 'MRP and Selling = incl GST (Vasy). Price = cost, excl GST: the last Vasy purchase bill, else the master sheet (column Cost Source).']);
    }
    sh.getRange(1, 1, head.length, 2).setValues(head);
    sh.getRange(1, 1, 1, 2).setFontWeight('bold');
    if (rep && rep.length) {
      var r0 = head.length + 2;
      var h = ['Canonical Code', 'Product', 'Source', 'Master MRP w', 'Vasy MRP w (incl GST)', 'Master MRP wo', 'Vasy MRP wo', 'Note'];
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
// [V1.1.12 R106] what differs between Vasy (Supabase) and the master sheet for one product
function prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN) {
  var f = [];
  if (!eg && !en) f.push('not in Vasy');                 // [R100] sku_master-only codes too (was: only master-only)
  else if (!p.inMaster) f.push('not in master');
  if (p.inSb && p.inMaster && m.name && prodNormName_(m.name) !== prodNormName_(name)) f.push('name differs');
  if (prodDiff_(m.gstMrp, eg && eg.mrp, 0.01)) f.push('MRP w differs');
  if (prodDiff_(m.nonMrp, en && en.mrp, 0.01)) f.push('MRP wo differs');
  if (prodDiff_(m.gstPrice, lcG && lcG.cost, 0.05)) f.push('cost w differs');
  if (prodDiff_(m.nonPrice, lcN && lcN.cost, 0.05)) f.push('cost wo differs');
  if ((eg || en) && gstMrp === '' && nonMrp === '') f.push('no MRP in Vasy');
  if ((eg && eg.active === false) || (en && en.active === false)) f.push('inactive in Vasy');
  return f;
}

// [V1.1.6] Vasy prices reach Supabase every night at about 3:05 am IST, so the product sync must run AFTER that.
// Run this ONCE from the editor: it replaces the 2 am product-sync trigger with a 5 am one.
function v11ProductSyncAt5am() {
  var trigs = ScriptApp.getProjectTriggers(), n = 0;
  for (var i = 0; i < trigs.length; i++) if (trigs[i].getHandlerFunction() === 'syncProducts') { ScriptApp.deleteTrigger(trigs[i]); n++; }
  ScriptApp.newTrigger('syncProducts').timeBased().everyDays(1).atHour(5).create();
  return 'Product sync now runs daily at about 5 am (removed ' + n + ' old trigger(s)).';
}
