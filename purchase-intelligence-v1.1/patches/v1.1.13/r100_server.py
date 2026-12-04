# R100 — products 1.4: old product codes (not in Vasy, a same-name product IS in Vasy) flagged "old code" + its Vasy code
import sys,os
D=sys.argv[1]
def patch(fn,pairs):
    p=os.path.join(D,fn);s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        n=s.count(old)
        if n!=1: sys.exit('R100 %s anchor x%d: %r'%(fn,n,old[:90]))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
patch('Code.js',[
("""  'Master Cost w', 'Master Cost wo', 'Check', 'Vasy Updated', 'Cost Source'];""",
 """  'Master Cost w', 'Master Cost wo', 'Check', 'Vasy Updated', 'Cost Source',
  'Vasy Code'];                                                                           // [V1.1.13 R100 · products 1.4] for an old code: the Vasy code with the same name"""),
("""      costSrc: nc > 27 ? String(vals[i][27] == null ? '' : vals[i][27]).trim() : ''
    });""",
 """      costSrc: nc > 27 ? String(vals[i][27] == null ? '' : vals[i][27]).trim() : '',
      vasyCode: nc > 28 ? String(vals[i][28] == null ? '' : vals[i][28]).trim() : ''   // [R100]
    });"""),
])
patch('ProductsApi.js',[
("var PRODUCTS_V11_VERSION = 'products 1.3 (V1.1.12)';","var PRODUCTS_V11_VERSION = 'products 1.4 (V1.1.13)';"),
(""" *   Stock and purchase bills are optional: if Supabase refuses them, the sync still runs and the report says why.
 */""",
 """ *   Stock and purchase bills are optional: if Supabase refuses them, the sync still runs and the report says why.
 *
 * [V1.1.13 R100 · products 1.4] (Dec 2026) — "not in Vasy" now means no Vasy item for either code (sku_master-only codes
 *   included). Such a code is an "old code" when exactly one product with the same name IS in Vasy; that Vasy code goes in
 *   the new last column "Vasy Code". Analyse › Product data check › "old code" is the clean-up list.
 */"""),
("""  var FL = {}, cVasyCost = 0, cMasterCost = 0;   // [R106] flag counts""",
 """  var FL = {}, cVasyCost = 0, cMasterCost = 0;   // [R106] flag counts
  // [R100] names of products that ARE in Vasy → their code (only when one product has that name)
  var VN = {};
  order.forEach(function (c) { var p = P[c]; var e1 = p.gstCode ? E[p.gstCode] : null, e2 = p.nonCode ? E[p.nonCode] : null; if (!e1 && !e2) return;
    var nm = prodNormName_(p.name || (e1 && prodStripLane_(e1.name)) || (e2 && prodStripLane_(e2.name)) || ''); if (!nm) return;
    VN[nm] = (VN[nm] === undefined) ? c : null; });"""),
("""    var flags = prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN);""",
 """    var flags = prodFlags_(p, m, eg, en, name, gstMrp, nonMrp, lcG, lcN);
    var vasyCode = '';
    if (!eg && !en) { var tw = VN[prodNormName_(name)]; if (tw && tw !== c) { vasyCode = tw; flags.push('old code'); } }   // [R100]"""),
("""      (m.gstMrp === undefined ? '' : m.gstMrp), (m.nonMrp === undefined ? '' : m.nonMrp), mCostG, mCostN, flags.join('; '), upd, costSrc]);""",
 """      (m.gstMrp === undefined ? '' : m.gstMrp), (m.nonMrp === undefined ? '' : m.nonMrp), mCostG, mCostN, flags.join('; '), upd, costSrc, vasyCode]);"""),
("""  if (!p.inSb) f.push('not in Vasy');
  else if (!p.inMaster) f.push('not in master');""",
 """  if (!eg && !en) f.push('not in Vasy');                 // [R100] sku_master-only codes too (was: only master-only)
  else if (!p.inMaster) f.push('not in master');"""),
])
print('R100 server ok')
