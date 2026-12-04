# R108 — products 1.5: the Google master sheet is no longer read. Supabase (Vasy) is the only product source.
# Run with the apps-script folder as argument.
import sys,os
D=sys.argv[1]
def patch(fn,pairs):
    p=os.path.join(D,fn);s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        n=s.count(old)
        if n!=1: sys.exit('R108 %s anchor x%d: %r'%(fn,n,old[:90]))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)

# ---------------------------------------------------------------- Code.js
patch('Code.js',[
(""" *   V1.1-04a "Vaigai" (2026-10) - getLineProgress()""",
 """ *   V1.1.14 R108 (2026-12) - the old Google master sheet is NO LONGER READ. Products come only from
 *                Supabase (ProductsApi.gs, products 1.5). Removed: MASTER_ID / MASTER_GID / MASTER_MAP,
 *                readMasterByCanon_(), syncProductsMasterOnly_() and the V11_PRODUCTS_SB switch.
 *                The 5 "Master ..." columns of the Products tab stay (blank) so every reader keeps working.
 *   V1.1-04a "Vaigai" (2026-10) - getLineProgress()"""),
("""  'HSN', 'Stock w', 'Stock wo', 'Last Purchase', 'Master Name', 'Master MRP w', 'Master MRP wo',
  'Master Cost w', 'Master Cost wo', 'Check', 'Vasy Updated', 'Cost Source',""",
 """  'HSN', 'Stock w', 'Stock wo', 'Last Purchase', 'Master Name', 'Master MRP w', 'Master MRP wo',     // [V1.1.14 R108] the 5 Master columns
  'Master Cost w', 'Master Cost wo', 'Check', 'Vasy Updated', 'Cost Source',                         // stay but are left BLANK (master sheet retired)"""),
("""var MASTER_ID = '1fVUY4JinmlovVLfQO6fkDL8ghElDeslCr_pZDHYpq7s';
var MASTER_GID = 2046213878;
var MASTER_MAP = [
  ['Product Name', 'description'], ['Code', 'code no'], ['Brand', 'brand'],
  ['Category', 'category'], ['Subcategory', 'subcategory'], ['Price', 'no tax'],
  ['MRP', 'mrp']   // VT-015 — single master column, split by lane in syncProducts()
];
""",
 """// [V1.1.14 R108] the old Google master sheet (MASTER_ID / MASTER_GID / MASTER_MAP) is retired — not read any more.
"""),
("""// [V1.1.2 R34] Supabase first (ProductsApi.gs), master sheet fills the gaps. If ProductsApi.gs is
// not installed, or Supabase cannot be reached, the old master-only sync runs exactly as before.
// Switch: Script Property V11_PRODUCTS_SB = on  (off / missing = old master-only sync, exactly as before).
function syncProducts() {
  // [V1.1.12 R106] Supabase is now the DEFAULT. Only V11_PRODUCTS_SB = off forces the old master-only sync.
  var on = true;
  try { on = String(PropertiesService.getScriptProperties().getProperty('V11_PRODUCTS_SB') || '').toLowerCase() !== 'off'; } catch (e) {}
  if (on && typeof syncProductsV11_ === 'function') return syncProductsV11_();
  return syncProductsMasterOnly_();
}
""",
 """// [V1.1.14 R108] products come ONLY from Supabase (ProductsApi.gs). If Supabase cannot be read, the Products tab is
// left exactly as it was (yesterday's list) and the report says why — it is never emptied, and the master sheet is not used.
function syncProducts() {
  if (typeof syncProductsV11_ !== 'function') throw new Error('ProductsApi.gs is missing — add it back (products come only from Supabase).');
  return syncProductsV11_();
}
"""),
])
# remove readMasterByCanon_() and syncProductsMasterOnly_() — cut between two anchors
p=os.path.join(D,'Code.js');s=open(p,encoding='utf-8').read()
a=s.find('// master sheet → { canon: {name, brand, cat, subcat, gstCode, gstPrice, nonCode, nonPrice, gstMrp, nonMrp} }\nfunction readMasterByCanon_() {')
b=s.find('function syncProductsMenu() {')
if a<0 or b<0 or b<a: sys.exit('R108 Code.js cut anchors')
s=s[:a]+s[b:]
open(p,'w',encoding='utf-8').write(s)

# ---------------------------------------------------------------- ProductsApi.js
patch('ProductsApi.js',[
("var PRODUCTS_V11_VERSION = 'products 1.4 (V1.1.13)';","var PRODUCTS_V11_VERSION = 'products 1.5 (V1.1.14)';"),
(""" *   the new last column "Vasy Code". Analyse › Product data check › "old code" is the clean-up list.
 */""",
 """ *   the new last column "Vasy Code". Analyse › Product data check › "old code" is the clean-up list.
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
 */"""),
("""    prodReport_(started, null, 'Supabase could not be read — used the master sheet only. ' + (e && e.message || e));
    return syncProductsMasterOnly_();
  }""",
 """    // [V1.1.14 R108] no master fallback: keep the current Products tab exactly as it is, say so, never empty it
    var msg = 'Supabase could not be read — the Products tab was NOT changed (still the last good list). ' + (e && e.message || e);
    prodReport_(started, null, msg);
    var ss0 = SpreadsheetApp.getActiveSpreadsheet(), st0 = ss0.getSheetByName(TABS.SET), sh0 = ss0.getSheetByName(TABS.PROD);
    if (st0) st0.getRange('A7:B7').setValues([['Product source', 'NOT synced ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM HH:mm') + ' — Supabase could not be read (' + PRODUCTS_V11_VERSION + ')']]);
    return sh0 ? Math.max(0, sh0.getLastRow() - 1) : 0;
  }"""),
("""  var master = {};
  var masterErr = '';
  try { master = readMasterByCanon_(); } catch (e2) { masterErr = String(e2 && e2.message || e2); }
""",
 """  var master = {};   // [V1.1.14 R108] master sheet retired — always empty
"""),
("""  Object.keys(master).forEach(function (c) { var p = get(c); p.inMaster = true; });
""",
 ""),
("""  var rows = [], rep = [], repTop = [], cNoMrp = 0, cBoth = 0, cSb = 0, cMa = 0, cDiff = 0, cPrice = 0, cFb = 0, cSpDiff = 0;
  var FL = {}, cVasyCost = 0, cMasterCost = 0;   // [R106] flag counts""",
 """  var rows = [], rep = [], repTop = [], cNoMrp = 0, cPrice = 0, cSpDiff = 0, cNotVasy = 0, cNoSub = 0;
  var FL = {}, cVasyCost = 0, cNoCost = 0;   // [R106] flag counts"""),
("""    var name = p.name || m.name || (eg && prodStripLane_(eg.name)) || (en && prodStripLane_(en.name)) || '';
    if (!name) return;
    // Supabase (Vasy) is the truth; the master sheet is only a fallback so the upload file never gets a blank / 0 MRP
    var mG = prodPos_(m.gstMrp), mN = prodPos_(m.nonMrp);
    var gstMrp = (eg && eg.mrp !== '') ? eg.mrp : (mG !== '' ? mG : mN);
    var nonMrp = (en && en.mrp !== '') ? en.mrp : (mN !== '' ? mN : mG);
    if ((eg && eg.mrp === '' && gstMrp !== '') || (en && en.mrp === '' && nonMrp !== '') || (!eg && gstMrp !== '') || (!en && nonMrp !== '')) cFb++;
""",
 """    var name = p.name || (eg && prodStripLane_(eg.name)) || (en && prodStripLane_(en.name)) || '';
    if (!name) return;
    // [V1.1.14 R108] Vasy only — no master fallback (an MRP missing in Vasy is flagged, to be fixed in Vasy)
    var gstMrp = (eg && eg.mrp !== '') ? eg.mrp : '';
    var nonMrp = (en && en.mrp !== '') ? en.mrp : '';
"""),
("""    var src = (p.inSb && p.inMaster) ? 'Supabase+Master' : (p.inSb ? 'Supabase' : 'Master');
    if (p.inSb && p.inMaster) cBoth++; else if (p.inSb) cSb++; else cMa++;
    // [R106] cost: last Vasy purchase bill first, master only when Vasy has none
    var gCode = p.gstCode || m.gstCode || '', nCode = p.nonCode || m.nonCode || '';
    var lcG = (gCode && LC[gCode]) || (!nCode && LC[c]) || null, lcN = (nCode && LC[nCode]) || null;
    var mCostG = (m.gstPrice === undefined ? '' : m.gstPrice), mCostN = (m.nonPrice === undefined ? '' : m.nonPrice);
    var costG = lcG ? lcG.cost : mCostG, costN = lcN ? lcN.cost : mCostN;
    var costSrc = (lcG || lcN) ? 'Vasy bill' : ((prodPos_(mCostG) !== '' || prodPos_(mCostN) !== '') ? 'Master' : '');
    if (lcG || lcN) cVasyCost++; else if (costSrc === 'Master') cMasterCost++;""",
 """    var src = 'Supabase';   // [V1.1.14 R108] the only source
    if (!eg && !en) cNotVasy++;
    if (!p.subcat) cNoSub++;
    // [R106 → R108] cost: the last Vasy purchase bill only
    var gCode = p.gstCode || '', nCode = p.nonCode || '';
    var lcG = (gCode && LC[gCode]) || (!nCode && LC[c]) || null, lcN = (nCode && LC[nCode]) || null;
    var costG = lcG ? lcG.cost : '', costN = lcN ? lcN.cost : '';
    var costSrc = (lcG || lcN) ? 'Vasy bill' : '';
    if (lcG || lcN) cVasyCost++; else if (eg || en) cNoCost++;"""),
("""    rows.push([c, name, p.brand || m.brand || (eg && eg.brand) || '', p.cat || m.cat || (eg && eg.cat) || '', p.subcat || m.subcat || '',""",
 """    rows.push([c, name, p.brand || (eg && eg.brand) || (en && en.brand) || '', p.cat || (eg && eg.cat) || (en && en.cat) || '', p.subcat || '',"""),
("""      hsn, stk.w === undefined ? '' : stk.w, stk.wo === undefined ? '' : stk.wo, lastBuy, m.name || '',
      (m.gstMrp === undefined ? '' : m.gstMrp), (m.nonMrp === undefined ? '' : m.nonMrp), mCostG, mCostN, flags.join('; '), upd, costSrc, vasyCode]);
    // report lines
    var note = '';
    if (src === 'Master') note = 'only in the master sheet';
    else if (src === 'Supabase') note = 'only in Supabase';
    var mg = Number(m.gstMrp) || 0, vg = (eg && Number(eg.mrp)) || 0;
    if (mg && vg && Math.abs(mg - vg) / vg > 0.01) { note = (note ? note + '; ' : '') + 'MRP w differs (master ' + mg + ' vs Vasy ' + vg + ')'; cDiff++; }
    var noMrp = (eg || en) && gstMrp === '' && nonMrp === '';                       // [V1.1.6] in Vasy, but no MRP anywhere
    if (noMrp) { cNoMrp++; note = 'NO MRP — Vasy has MRP 0 / blank and the master has none: set the MRP in Vasy' + (note ? '; ' + note : ''); }
    if (note && rep.length < 6000) (noMrp ? repTop : rep).push([c, name, src, m.gstMrp === undefined ? '' : m.gstMrp, eg ? eg.mrp : '', m.nonMrp === undefined ? '' : m.nonMrp, en ? en.mrp : '', note]);""",
 """      hsn, stk.w === undefined ? '' : stk.w, stk.wo === undefined ? '' : stk.wo, lastBuy, '',
      '', '', '', '', flags.join('; '), upd, costSrc, vasyCode]);                          // [R108] Master columns left blank
    // report lines — [R108] only what needs fixing in Vasy
    var note = '';
    var noMrp = (eg || en) && gstMrp === '' && nonMrp === '';                       // [V1.1.6] in Vasy, but no MRP
    if (noMrp) { cNoMrp++; note = 'NO MRP — Vasy has MRP 0 / blank: set the MRP in Vasy'; }
    else if (!eg && !en) note = vasyCode ? 'old code — not in Vasy; use Vasy code ' + vasyCode : 'not in Vasy (only in the old sku_master list)';
    if (note && rep.length < 6000) (noMrp ? repTop : rep).push([c, name, gCode, gstMrp, nCode, nonMrp, note]);"""),
("""    st.getRange('A7:B7').setValues([['Product source', 'Supabase + master (' + PRODUCTS_V11_VERSION + ')']]);
  }
  prodReport_(started, { total: rows.length, both: cBoth, sbOnly: cSb, masterOnly: cMa, withVasyPrice: cPrice, mrpDiff: cDiff,
    skuRows: sku.length, erpRows: erp.length, masterRows: Object.keys(master).length, masterErr: masterErr, fallback: cFb, spDiff: cSpDiff, noMrp: cNoMrp,
    flags: FL, vasyCost: cVasyCost, masterCost: cMasterCost, stockRows: stock.length, billRows: bills.length, extraErr: extraErr.join(' | ') }, '', repTop.concat(rep));""",
 """    st.getRange('A7:B7').setValues([['Product source', 'Supabase only (' + PRODUCTS_V11_VERSION + ')']]);
  }
  prodReport_(started, { total: rows.length, notVasy: cNotVasy, withVasyPrice: cPrice, noSub: cNoSub,
    skuRows: sku.length, erpRows: erp.length, spDiff: cSpDiff, noMrp: cNoMrp,
    flags: FL, vasyCost: cVasyCost, noCost: cNoCost, stockRows: stock.length, billRows: bills.length, extraErr: extraErr.join(' | ') }, '', repTop.concat(rep));"""),
("""      head.push(['IN VASY BUT NO MRP ANYWHERE (fix in Vasy — listed first below)', s.noMrp], ['Products written', s.total], ['In Supabase AND master', s.both], ['Only in Supabase', s.sbOnly], ['Only in master sheet', s.masterOnly],
        ['With a Vasy MRP / selling price', s.withVasyPrice], ['MRP filled from the master sheet (Vasy had none / 0)', s.fallback],
        ['Vasy selling price differs from Vasy MRP', s.spDiff], ['MRP (w) differs master vs Vasy by more than 1%', s.mrpDiff],
        ['Supabase sku_master rows', s.skuRows], ['Supabase erp_snapshot rows', s.erpRows], ['Master sheet products', s.masterRows]);
      if (s.masterErr) head.push(['Master sheet problem', s.masterErr]);
      if (s.flags) {   // [R106]
        head.push(['Cost from the last Vasy purchase bill', s.vasyCost], ['Cost from the master sheet (no Vasy bill)', s.masterCost],""",
 """      head.push(['IN VASY BUT NO MRP (fix in Vasy — listed first below)', s.noMrp], ['Products written', s.total], ['Source', 'Supabase only — the old master sheet is not read (R108)'],
        ['In Vasy (erp_snapshot)', s.withVasyPrice], ['Not in Vasy (old sku_master codes only)', s.notVasy],
        ['Vasy selling price differs from Vasy MRP', s.spDiff], ['No sub-category (new products — Vasy has no sub-category)', s.noSub],
        ['Supabase sku_master rows', s.skuRows], ['Supabase erp_snapshot rows', s.erpRows]);
      if (s.flags) {   // [R106]
        head.push(['Cost from the last Vasy purchase bill', s.vasyCost], ['In Vasy, no purchase bill since 1 Apr 2024 (cost blank)', s.noCost],"""),
("""      head.push(['Prices', 'MRP and Selling = incl GST (Vasy). Price = cost, excl GST: the last Vasy purchase bill, else the master sheet (column Cost Source).']);""",
 """      head.push(['Prices', 'MRP and Selling = incl GST (Vasy). Price = cost, excl GST: the last Vasy purchase bill (blank when there is none).']);"""),
("""      var h = ['Canonical Code', 'Product', 'Source', 'Master MRP w', 'Vasy MRP w (incl GST)', 'Master MRP wo', 'Vasy MRP wo', 'Note'];""",
 """      var h = ['Canonical Code', 'Product', 'w code', 'Vasy MRP w (incl GST)', 'wo code', 'Vasy MRP wo', 'Note'];"""),
("""// [V1.1.12 R106] what differs between Vasy (Supabase) and the master sheet for one product
function prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN) {
  var f = [];
  if (!eg && !en) f.push('not in Vasy');                 // [R100] sku_master-only codes too (was: only master-only)
  else if (!p.inMaster) f.push('not in master');
  if (p.inSb && p.inMaster && m.name && prodNormName_(m.name) !== prodNormName_(name)) f.push('name differs');
  if (prodDiff_(m.gstMrp, eg && eg.mrp, 0.01)) f.push('MRP w differs');
  if (prodDiff_(m.nonMrp, en && en.mrp, 0.01)) f.push('MRP wo differs');
  if (prodDiff_(m.gstPrice, lcG && lcG.cost, 0.05)) f.push('cost w differs');
  if (prodDiff_(m.nonPrice, lcN && lcN.cost, 0.05)) f.push('cost wo differs');
  if ((eg || en) && gstMrp === '' && nonMrp === '') f.push('no MRP in Vasy');""",
 """// [V1.1.12 R106 → V1.1.14 R108] what needs a look for one product (the master-sheet comparisons are gone)
function prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN) {
  var f = [];
  if (!eg && !en) f.push('not in Vasy');                 // [R100] sku_master-only codes
  else if (!lcG && !lcN) f.push('no purchase bill');     // [R108] info only: never bought since 1 Apr 2024 → cost blank
  if ((eg || en) && gstMrp === '' && nonMrp === '') f.push('no MRP in Vasy');"""),
])
print('R108 server patched')
