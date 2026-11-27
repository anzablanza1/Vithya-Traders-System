# R106 — products 1.3: Supabase (Vasy) is the default and complete source; the master sheet is kept for comparison.
import sys,os
D=sys.argv[1]
def patch(fn,pairs):
    p=os.path.join(D,fn);s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        n=s.count(old)
        if n!=1: sys.exit('R106 %s anchor x%d: %r'%(fn,n,old[:90]))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)

# ---------- Code.js ----------
patch('Code.js',[
("""  'GST Selling', 'NonGST Selling', 'Unit', 'GST %', 'Source'];                          // [V1.1.2 R34] MRP + Selling are GST-INCLUSIVE; Price = cost, excl GST""",
 """  'GST Selling', 'NonGST Selling', 'Unit', 'GST %', 'Source',                          // [V1.1.2 R34] MRP + Selling are GST-INCLUSIVE; Price = cost, excl GST
  // [V1.1.12 R106 · products 1.3] appended — older readers keep working on the first 16 columns
  'HSN', 'Stock w', 'Stock wo', 'Last Purchase', 'Master Name', 'Master MRP w', 'Master MRP wo',
  'Master Cost w', 'Master Cost wo', 'Check', 'Vasy Updated', 'Cost Source'];"""),
("""function syncProducts() {
  var on = false;
  try { on = String(PropertiesService.getScriptProperties().getProperty('V11_PRODUCTS_SB') || '').toLowerCase() === 'on'; } catch (e) {}""",
 """function syncProducts() {
  // [V1.1.12 R106] Supabase is now the DEFAULT. Only V11_PRODUCTS_SB = off forces the old master-only sync.
  var on = true;
  try { on = String(PropertiesService.getScriptProperties().getProperty('V11_PRODUCTS_SB') || '').toLowerCase() !== 'off'; } catch (e) {}"""),
("""    out.push([canonKey, rec.name, rec.brand, rec.cat, rec.subcat, rec.gstCode, rec.gstPrice, rec.nonCode, rec.nonPrice, rec.gstMrp, rec.nonMrp,   // VT-015
      '', '', '', '', 'Master']);                                                          // [V1.1.2]""",
 """    var row = [canonKey, rec.name, rec.brand, rec.cat, rec.subcat, rec.gstCode, rec.gstPrice, rec.nonCode, rec.nonPrice, rec.gstMrp, rec.nonMrp,   // VT-015
      '', '', '', '', 'Master'];                                                           // [V1.1.2]
    while (row.length < PROD_HEADERS.length) row.push('');                               // [R106] wider tab
    out.push(row);"""),
("""  var dest = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.PROD);
  if (dest.getLastRow() > 1) dest.getRange(2, 1, dest.getLastRow() - 1, PROD_HEADERS.length).clearContent();""",
 """  var dest = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.PROD);
  if (dest.getMaxColumns() < PROD_HEADERS.length) dest.insertColumnsAfter(dest.getMaxColumns(), PROD_HEADERS.length - dest.getMaxColumns());   // [R106]
  dest.getRange(1, 1, 1, PROD_HEADERS.length).setValues([PROD_HEADERS]);
  if (dest.getLastRow() > 1) dest.getRange(2, 1, dest.getLastRow() - 1, PROD_HEADERS.length).clearContent();"""),
("""      unit: String(vals[i][13] == null ? '' : vals[i][13]).trim(), gstPct: prodNum_(vals[i][14]),
      source: String(vals[i][15] == null ? '' : vals[i][15]).trim()
    });""",
 """      unit: String(vals[i][13] == null ? '' : vals[i][13]).trim(), gstPct: prodNum_(vals[i][14]),
      source: String(vals[i][15] == null ? '' : vals[i][15]).trim(),
      // [V1.1.12 R106 · products 1.3] (blank on a tab written by an older sync)
      hsn: nc > 16 ? String(vals[i][16] == null ? '' : vals[i][16]).trim() : '',
      stockW: nc > 17 ? prodNum_(vals[i][17]) : '', stockWo: nc > 18 ? prodNum_(vals[i][18]) : '',
      lastBuy: nc > 19 ? prodDate_(vals[i][19]) : '',
      mName: nc > 20 ? String(vals[i][20] == null ? '' : vals[i][20]).trim() : '',
      mMrpG: nc > 21 ? prodNum_(vals[i][21]) : '', mMrpN: nc > 22 ? prodNum_(vals[i][22]) : '',
      mCostG: nc > 23 ? prodNum_(vals[i][23]) : '', mCostN: nc > 24 ? prodNum_(vals[i][24]) : '',
      check: nc > 25 ? String(vals[i][25] == null ? '' : vals[i][25]).trim() : '',
      vasyUpd: nc > 26 ? prodDate_(vals[i][26]) : '',
      costSrc: nc > 27 ? String(vals[i][27] == null ? '' : vals[i][27]).trim() : ''
    });"""),
("""function prodNum_(v) { return (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v); }""",
 """function prodNum_(v) { return (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v); }
function prodDate_(v) { if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd'); return String(v == null ? '' : v).slice(0, 10); }   // [R106]
// [V1.1.12 R106] what the dashboard shows about the product sync (Settings rows written by the sync)
function readProductSyncInfo_() {
  try { var st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.SET); if (!st) return {};
    var v = st.getRange(4, 1, 4, 2).getValues();
    var at = v[0][1];
    return { at: (at instanceof Date) ? at.toISOString() : String(at || ''), count: v[1][1], source: String(v[3][1] || '') };
  } catch (e) { return {}; }
}"""),
])

# ---------- LiveApi: product sync info in the data reply ----------
patch('LiveApi 7.2.js',[
("""    products:getProducts(), statuses:getStatuses(),""",
 """    products:getProducts(), statuses:getStatuses(),
    productSync:(typeof readProductSyncInfo_==='function'?readProductSyncInfo_():{}),   // [2.10 R106]"""),
(""" * [server 2.9 · V1.1.11] (2026-10) — additive only:""",
 """ * [server 2.10 · V1.1.12] (2026-11) — additive only: the data reply carries productSync {at, count, source}
 *   (R106); products 1.3 (ProductsApi + Code.js) adds stock, HSN, Vasy last purchase cost and master comparison.
 *
 * [server 2.9 · V1.1.11] (2026-10) — additive only:"""),
])

# ---------- ProductsApi 1.3 ----------
patch('ProductsApi.js',[
(""" * A comparison is written to the tab "V1.1 Product Sync Report" on every run.
 */""",
 """ * A comparison is written to the tab "V1.1 Product Sync Report" on every run.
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
 */"""),
("var PRODUCTS_V11_VERSION = 'products 1.2 (V1.1.6)';","var PRODUCTS_V11_VERSION = 'products 1.3 (V1.1.12)';"),
("""  var master = {};
  var masterErr = '';""",
 """  // [R106] optional Supabase tables — the sync still runs without them
  var extraErr = [], stock = [], bills = [];
  try { stock = prodSbGetAll_('stock_live', 'item_code,qty_w,qty_wo', 'item_code.asc'); } catch (e) { extraErr.push('stock_live: ' + (e && e.message || e)); }
  try { bills = prodSbGetAll_('purchase_bill_data', 'id,item_code,bill_date,rate,qty,discount_1,discount_2,flat_discount_amount', 'id.asc'); } catch (e) { extraErr.push('purchase_bill_data: ' + (e && e.message || e)); }
  var ST = {};
  stock.forEach(function (r) { var c = prodCanon_(r.item_code); if (c) ST[c] = { w: prodR3_(r.qty_w), wo: prodR3_(r.qty_wo) }; });
  var LC = prodLastCost_(bills);
  var master = {};
  var masterErr = '';"""),
("""      tax: (d.taxRate === '' || d.taxRate == null) ? '' : Number(d.taxRate), unit: prodUnit_(d.measurement), brand: String(d.brand || ''), cat: String(d.category || '') };""",
 """      tax: (d.taxRate === '' || d.taxRate == null) ? '' : Number(d.taxRate), unit: prodUnit_(d.measurement), brand: String(d.brand || ''), cat: String(d.category || ''),
      hsn: String(d.hsnCode == null ? '' : d.hsnCode), active: d.active !== false && String(d.active) !== 'false', upd: String(d.updatedDate || '').slice(0, 10) };   // [R106]"""),
("""  var rows = [], rep = [], repTop = [], cNoMrp = 0, cBoth = 0, cSb = 0, cMa = 0, cDiff = 0, cPrice = 0, cFb = 0, cSpDiff = 0;""",
 """  var rows = [], rep = [], repTop = [], cNoMrp = 0, cBoth = 0, cSb = 0, cMa = 0, cDiff = 0, cPrice = 0, cFb = 0, cSpDiff = 0;
  var FL = {}, cVasyCost = 0, cMasterCost = 0;   // [R106] flag counts"""),
("""    rows.push([c, name, p.brand || m.brand || (eg && eg.brand) || '', p.cat || m.cat || (eg && eg.cat) || '', p.subcat || m.subcat || '',
      p.gstCode || m.gstCode || '', (m.gstPrice === undefined ? '' : m.gstPrice), p.nonCode || m.nonCode || '', (m.nonPrice === undefined ? '' : m.nonPrice),
      gstMrp, nonMrp, gstSp, nonSp, unit, tax, src]);""",
 """    // [R106] cost: last Vasy purchase bill first, master only when Vasy has none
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
    flags.forEach(function (f) { FL[f] = (FL[f] || 0) + 1; });
    rows.push([c, name, p.brand || m.brand || (eg && eg.brand) || '', p.cat || m.cat || (eg && eg.cat) || '', p.subcat || m.subcat || '',
      gCode, costG, nCode, costN,
      gstMrp, nonMrp, gstSp, nonSp, unit, tax, src,
      hsn, stk.w === undefined ? '' : stk.w, stk.wo === undefined ? '' : stk.wo, lastBuy, m.name || '',
      (m.gstMrp === undefined ? '' : m.gstMrp), (m.nonMrp === undefined ? '' : m.nonMrp), mCostG, mCostN, flags.join('; '), upd, costSrc]);"""),
("""    skuRows: sku.length, erpRows: erp.length, masterRows: Object.keys(master).length, masterErr: masterErr, fallback: cFb, spDiff: cSpDiff, noMrp: cNoMrp }, '', repTop.concat(rep));""",
 """    skuRows: sku.length, erpRows: erp.length, masterRows: Object.keys(master).length, masterErr: masterErr, fallback: cFb, spDiff: cSpDiff, noMrp: cNoMrp,
    flags: FL, vasyCost: cVasyCost, masterCost: cMasterCost, stockRows: stock.length, billRows: bills.length, extraErr: extraErr.join(' | ') }, '', repTop.concat(rep));"""),
("""      if (s.masterErr) head.push(['Master sheet problem', s.masterErr]);""",
 """      if (s.masterErr) head.push(['Master sheet problem', s.masterErr]);
      if (s.flags) {   // [R106]
        head.push(['Cost from the last Vasy purchase bill', s.vasyCost], ['Cost from the master sheet (no Vasy bill)', s.masterCost],
          ['Supabase stock_live rows', s.stockRows], ['Supabase purchase_bill_data rows', s.billRows]);
        Object.keys(s.flags).sort().forEach(function (k) { head.push(['Check: ' + k, s.flags[k]]); });
        if (s.extraErr) head.push(['Optional tables not read', s.extraErr]);
      }"""),
("""      head.push(['Prices', 'MRP and Selling = incl GST (Vasy). Price = cost, excl GST (master; the dashboard prefers the purchase register).']);""",
 """      head.push(['Prices', 'MRP and Selling = incl GST (Vasy). Price = cost, excl GST: the last Vasy purchase bill, else the master sheet (column Cost Source).']);"""),
("""// [V1.1.6] Vasy prices reach Supabase every night""",
 """// [V1.1.12 R106] last purchase cost per item code from Vasy purchase bills: rate after discounts, excl GST
function prodBillDate_(s) { s = String(s || '').trim(); var m = s.match(/^(\\d{1,2})[\\/\\-](\\d{1,2})[\\/\\-](\\d{4})/); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})/); return m ? m[0] : ''; }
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
function prodNormName_(n) { return String(n || '').toUpperCase().replace(/\\s*\\/+\\s*$/, '').replace(/[^A-Z0-9]+/g, ' ').trim(); }
function prodDiff_(a, b, pct) { a = Number(a) || 0; b = Number(b) || 0; return a > 0 && b > 0 && Math.abs(a - b) / b > pct; }
// [V1.1.12 R106] what differs between Vasy (Supabase) and the master sheet for one product
function prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN) {
  var f = [];
  if (!p.inSb) f.push('not in Vasy');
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

// [V1.1.6] Vasy prices reach Supabase every night"""),
])
print('R106 server ok')
