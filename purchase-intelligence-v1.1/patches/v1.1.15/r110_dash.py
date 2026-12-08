# R110 — dashboard V1.1.15: products are Vasy codes only. Old codes (Old Code Map, sent in productSync.oldCodes) are shown
# as their Vasy code with "was <old code>", looked up as the Vasy product, merged in By product, and listed in Product data check.
# Run with the dashboard file as argument.
import sys
F=sys.argv[1]
s=open(F,encoding='utf-8').read()
def rep(old,new,cnt=1):
    global s
    n=s.count(old)
    if n!=cnt: sys.exit('R110 dash anchor x%d (want %d): %r'%(n,cnt,old[:110]))
    s=s.replace(old,new)

rep('>V1.1.14 · Vaigai</span>','>V1.1.15 · Vaigai</span>')

# 1. load: department / sub-category source + attach the old-code map
rep("""costSrc:String(p.costSrc||''),vasyCode:String(p.vasyCode||'').trim()});});
  PROD_SYNC=d.productSync||{};""",
"""costSrc:String(p.costSrc||''),vasyCode:String(p.vasyCode||'').trim(),department:String(p.department||'').trim(),subcatSrc:String(p.subcatSrc||'').trim()});});
  PROD_SYNC=d.productSync||{};
  prodAttachOldMap();   // [V1.1.15 R110]""")

# 2. helpers + prodTwin uses the map first (so prices and the Vasy upload use the Vasy code)
rep("""function prodTwin(code,name){if(typeof PRODUCTS==='undefined'||!PRODUCTS||!PRODUCTS.size)return null;
  const c=String(code||'').replace(/\\/+\\s*$/,'').trim();const m=c?PRODUCTS.get(c):null;
  if(prodHasVasy(m))return null;                                   // this code has its own Vasy price""",
"""/* [V1.1.15 R110] OLD CODES. From products 2.0 the Products tab holds only Vasy codes. Old codes (from the old master sheet)
   come in productSync.oldCodes = [[old code, Vasy code ('' = none), old name], …] (the sheet's one-time "Old Code Map" tab).
   • PRODUCTS.get(old code) returns the Vasy product (so names, category, MRP, selling, cost work on old PO lines);
     PRODUCTS.has / forEach / size are unchanged, so every product search lists only Vasy codes — one product, one code.
   • codeHTML(code, lane) shows the Vasy code with "was <old code>" (display only — the PO sheet is not rewritten).
   • prodTwin() answers from the map first, so the Vasy upload file always gets the Vasy code. */
var OLDMAP=new Map();
function prodAttachOldMap(){OLDMAP=new Map();
  const rows=(PROD_SYNC&&Array.isArray(PROD_SYNC.oldCodes))?PROD_SYNC.oldCodes:[];
  rows.forEach(r=>{const o=v11Canon(r&&r[0]);if(!o||Map.prototype.has.call(PRODUCTS,o))return;OLDMAP.set(o,{vasy:v11Canon(r[1]||''),name:String(r[2]||'')});});
  if(!PRODUCTS.__r110){const raw=Map.prototype.get;
    PRODUCTS.get=function(k){const v=raw.call(this,k);if(v!==undefined)return v;const o=OLDMAP.get(v11Canon(k));return (o&&o.vasy)?raw.call(this,o.vasy):undefined;};
    PRODUCTS.__r110=true;}}
function oldCodeOf(code){const c=v11Canon(code);return (c&&OLDMAP.get(c))||null;}
function codeHTML(code,lane){const raw=String(code==null?'':code).trim();const shown=lane?laneCodeStr(raw,lane):raw;const o=oldCodeOf(raw);
  if(!o)return esc(shown);
  if(!o.vasy)return `${esc(shown)} <span class="chip lite" style="font-size:.5rem" title="Old code — Vasy has no product with this name">not in Vasy</span>`;
  const isN=lane?lane==='n':/\\/\\s*$/.test(raw);
  return `${esc(isN?o.vasy+'/':o.vasy)} <span class="small muted" style="font-family:inherit" title="This PO line was saved with the old code ${esc(shown)}; Vasy code ${esc(o.vasy)}">was ${esc(shown)}</span>`;}
function prodTwin(code,name){if(typeof PRODUCTS==='undefined'||!PRODUCTS||!PRODUCTS.size)return null;
  const c=String(code||'').replace(/\\/+\\s*$/,'').trim();
  {const om=oldCodeOf(c);if(om&&om.vasy&&!Map.prototype.has.call(PRODUCTS,c)){const tp=Map.prototype.get.call(PRODUCTS,om.vasy);if(tp)return {code:om.vasy,p:tp};}}   // [V1.1.15 R110]
  const m=c?Map.prototype.get.call(PRODUCTS,c):null;
  if(prodHasVasy(m))return null;                                   // this code has its own Vasy price""")

# 3. By product: an old code merges into its Vasy product
rep("""    const canon=String(l.code).replace(/\\/+$/,'');const key=canon;
    const meta=posProdMeta(canon);""",
"""    const canon0=String(l.code).replace(/\\/+$/,'');const _om=oldCodeOf(canon0);const canon=(_om&&_om.vasy)?_om.vasy:canon0;const key=canon;   // [V1.1.15 R110]
    const meta=posProdMeta(canon);""")
rep("""    if(!map.has(key))map.set(key,{canon,name:laneNameStr(l.name||l.code,'g').replace(/ \\/$/,''),cat:meta.cat,brand:meta.brand,ordered:0,received:0,pos:new Set(),pids:new Set()});
    const e=map.get(key);""",
"""    if(!map.has(key)){const _vp=(_om&&_om.vasy)?PRODUCTS.get(canon):null;map.set(key,{canon,name:_vp?_vp.name:laneNameStr(l.name||l.code,'g').replace(/ \\/$/,''),cat:meta.cat,brand:meta.brand,ordered:0,received:0,pos:new Set(),pids:new Set(),was:new Set()});}
    const e=map.get(key);if(canon0!==canon)e.was.add(canon0);""")
rep("""<div class="small mono muted">${esc(r.canon)} · ${[...r.pos].length} PO(s)${prodCheckChip(r.canon)}</div>""",
"""<div class="small mono muted">${esc(r.canon)}${r.was&&r.was.size?` <span style="font-family:inherit">was ${esc([...r.was].join(', '))}</span>`:''} · ${[...r.pos].length} PO(s)${prodCheckChip(r.canon)}</div>""")

# 4. PO line displays: Vasy code + "was <old code>"
rep("""<span class="mono small">${esc(laneCodeStr(l.code,l.lane))} <span class="chip ${l.lane==='g'?'gst'""","""<span class="mono small">${codeHTML(l.code,l.lane)} <span class="chip ${l.lane==='g'?'gst'""")
rep("""<div class="mono small muted">${esc(laneCodeStr(l.code,p.lane))}</div></td>""","""<div class="mono small muted">${codeHTML(l.code,p.lane)}</div></td>""")
rep("""<td class="mono small">${esc(laneCodeStr(l.code,p.lane))}</td><td class="r num">${NUM(l.qty)}</t""","""<td class="mono small">${codeHTML(l.code,p.lane)}</td><td class="r num">${NUM(l.qty)}</t""")
rep("""      <td class="small">${esc(l.name)}<div class="mono small muted">${esc(l.code)}</div></td>""","""      <td class="small">${esc(l.name)}<div class="mono small muted">${codeHTML(l.code)}</div></td>""")
rep("""const body=r.lines.map(l=>`<tr><td class="small">${esc(l.name)}<div class="mono small muted">${esc(l.code)}</div></td>""","""const body=r.lines.map(l=>`<tr><td class="small">${esc(l.name)}<div class="mono small muted">${codeHTML(l.code)}</div></td>""")
rep("""<div class="mono small muted">${esc(x.code||'')}${(x.flags||[]).includes('not-in-PO')""","""<div class="mono small muted">${codeHTML(x.code||'')}${(x.flags||[]).includes('not-in-PO')""",2)
rep("""    const inMaster=(typeof PRODUCTS!=='undefined')&&PRODUCTS.has(canon);
    const codeCell=inMaster
      ? `<div class="mono small muted">${esc(laneCodeStr(l.code,p.lane))} <span class="chip lite" style="font-size:.5rem">in master</span></div>`""",
"""    const _old=oldCodeOf(canon);   // [V1.1.15 R110] an old code is a known product: read-only, shown as its Vasy code
    const inMaster=((typeof PRODUCTS!=='undefined')&&PRODUCTS.has(canon))||!!(_old&&_old.vasy);
    const codeCell=inMaster
      ? `<div class="mono small muted">${codeHTML(l.code,p.lane)} <span class="chip lite" style="font-size:.5rem">${_old?'old code':'in master'}</span></div>`""")

# 5. Product data check
rep("""/* ===================== [V1.1.12 R106 → V1.1.14 R108] PRODUCT DATA — SUPABASE (VASY) ONLY =====================""",
"""/* ===================== [V1.1.12 R106 → V1.1.14 R108 → V1.1.15 R110] PRODUCT DATA — VASY CODES ONLY =====================
   [R110, products 2.0] one row per Vasy code; department + sub-category (and where it came from); tiles "no sub-category"
   and "Old codes → Vasy" (the Old Code Map, with how many PO lines still carry each old code).""")
rep("""function pckRows(){const toks=PCK.q?sTokens(PCK.q):null;const out=[];""","""function pckOldRows(){const toks=PCK.q?sTokens(PCK.q):null;const use=new Map();
  (typeof PODOCS!=='undefined'?PODOCS:[]).forEach(d=>(d.lines||[]).forEach(l=>{const c=v11Canon(l.code);if(OLDMAP.has(c))use.set(c,(use.get(c)||0)+1);}));
  const out=[];OLDMAP.forEach((o,c)=>{const vp=o.vasy?Map.prototype.get.call(PRODUCTS,o.vasy):null;
    if(toks){const t=c+' '+o.name+' '+(o.vasy||'')+' '+((vp&&vp.name)||'');const cc=sCompact(t);if(!sMatch(cc,sRev(cc),toks,sWords(t)))return;}
    out.push({c,o,vp,n:use.get(c)||0});});
  return out.sort((a,b)=>b.n-a.n||(a.o.vasy?0:1)-(b.o.vasy?0:1)||a.c.localeCompare(b.c));}
function pckOldHTML(){const R=pckOldRows();
  const rows=R.slice(0,PCK.lim).map(({c,o,vp,n})=>`<tr><td class="mono small">${esc(c)}</td><td class="small">${esc(o.name)}</td>
    <td class="mono small">${o.vasy?`<b>${esc(o.vasy)}</b>`:'<span class="chip lite">not in Vasy</span>'}</td><td class="small">${esc((vp&&vp.name)||'')}</td><td class="r num">${n||'·'}</td></tr>`).join('');
  return `<div class="small muted" style="margin:6px 0">${R.length} old code(s) — not products any more. PO lines saved with an old code show the Vasy code with "was &lt;old code&gt;", and the Vasy upload uses the Vasy code.${R.length>PCK.lim?` Showing ${PCK.lim} — <a class="linky" onclick="pckSet('lim',${PCK.lim+500})">show more</a>`:''}</div>
    <div style="overflow:auto;max-height:62vh"><table class="sp-tbl"><thead><tr><th>Old code</th><th>Old name</th><th>Vasy code</th><th>Vasy name</th><th class="r">PO lines with the old code</th></tr></thead>
    <tbody>${rows||'<tr><td colspan="5" class="small muted">Nothing matches.</td></tr>'}</tbody></table></div>`;}
function pckRows(){const toks=PCK.q?sTokens(PCK.q):null;const out=[];""")
rep("""    if(toks){const t=c+' '+(p.name||'')+' '+(p.mName||'')+' '+(p.gstCode||'')+' '+(p.nonCode||'');""","""    if(toks){const t=c+' '+(p.name||'')+' '+(p.mName||'')+' '+(p.gstCode||'')+' '+(p.nonCode||'')+' '+(p.subcat||'')+' '+(p.cat||'')+' '+(p.department||'');""")
rep("""function pckBodyHTML(){const R=pckRows();const two=""","""function pckBodyHTML(){if(PCK.flag==='__old')return pckOldHTML();const R=pckRows();const two=""")
rep("""<div class="mono small muted">${esc(c)}${p.gstCode&&p.gstCode!==c?' · w '+esc(p.gstCode):''}${p.nonCode?' · wo '+esc(p.nonCode):''}</div></td>""",
"""<div class="mono small muted">${esc(c)}${p.gstCode&&p.gstCode!==c?' · w '+esc(p.gstCode):''}${p.nonCode?' · wo '+esc(p.nonCode):''}</div><div class="small muted">${esc([p.department,p.cat].filter(Boolean).join(' › '))}${p.subcat?` › <b>${esc(p.subcat)}</b>${p.subcatSrc?` <span title="where the sub-category came from">(${esc(p.subcatSrc)})</span>`:''}`:(p.src==='Vasy'?' › <i>no sub-category</i>':'')}</div></td>""")
rep("""  const sbOK=by('Supabase')+by('Supabase+Master')>0,hasM=pckHasMaster(),""","""  const sbOK=by('Vasy')+by('Supabase')+by('Supabase+Master')>0,hasM=pckHasMaster(),isV2=by('Vasy')>0,""")
rep("""    :!sbOK?`<div class="small" style="color:var(--non);margin-top:6px"><b>⚠ The products are NOT coming from Supabase</b> — the sheet still has the old master-only sync. Deploy products 1.5 and run <b>syncProducts</b> once.</div>`
    :!hasNew?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet still has the old product sync (no stock / cost yet) — deploy products 1.5 and run <b>syncProducts</b> once.</div>`
    :hasM?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet's product sync still reads the old master sheet — deploy products 1.5 (V1.1.14) and run <b>syncProducts</b> once to stop that.</div>`""",
"""    :!sbOK?`<div class="small" style="color:var(--non);margin-top:6px"><b>⚠ The products are NOT coming from Supabase</b> — the sheet still has the old master-only sync. Deploy products 2.0 and run <b>syncProducts</b> once.</div>`
    :!hasNew?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet still has the old product sync (no stock / cost yet) — deploy products 2.0 and run <b>syncProducts</b> once.</div>`
    :hasM?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet's product sync still reads the old master sheet — deploy products 2.0 (V1.1.15) and run <b>syncProducts</b> once to stop that.</div>`
    :!isV2?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The product list still has the old codes (one product can show twice) — deploy products 2.0 (V1.1.15) and run <b>syncProducts</b> once.</div>`""")
rep("""          :`${NUM(all.length)} products from Vasy (Supabase) · <b>${NUM(fc['not in Vasy']||0)}</b> not in Vasy · <b>${NUM(fc['no purchase bill']||0)}</b> never bought since Apr 2024 (no cost)`}</span>""",
"""          :isV2?`${NUM(all.length)} products — Vasy codes only · <b>${NUM(fc['no purchase bill']||0)}</b> never bought since Apr 2024 (no cost) · <b>${NUM(fc['no sub-category']||0)}</b> without a sub-category`
          :`${NUM(all.length)} products from Vasy (Supabase) · <b>${NUM(fc['not in Vasy']||0)}</b> not in Vasy · <b>${NUM(fc['no purchase bill']||0)}</b> never bought since Apr 2024 (no cost)`}</span>""")
rep("""      ${(()=>{const n=all.filter(p=>p.vasyCode).length;return n?`""","""      ${(()=>{if(OLDMAP.size){const t=[...OLDMAP.values()].filter(o=>o.vasy).length;return `<div class="small" style="margin-top:6px;color:#9A6212"><b>${NUM(OLDMAP.size)} old code(s)</b> from the old master sheet are not products any more — ${NUM(t)} of them have the same product in Vasy. Old PO lines show the Vasy code with "was &lt;old code&gt;". <a class="linky" onclick="pckSet('flag','__old')">See the list</a>.</div>`;}
        const n=all.filter(p=>p.vasyCode).length;return n?`""")
rep("""      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the only source: name, MRP, selling, GST %, HSN, stock, and cost = the last Vasy purchase bill (blank when never bought since Apr 2024). The old master sheet is no longer used.""",
"""      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the only source: one row per Vasy code — name, department, category, MRP, selling, GST %, HSN, stock, and cost = the last Vasy purchase bill (blank when never bought since Apr 2024). Sub-category: the latest Vasy purchase bill, else the Vasy product export, else the old list (only for codes still in Vasy). The old master sheet is no longer used.""")
rep("""${tile('','All',all.length)}${tile('__any','⚠ Any difference',anyW,'#B8893A')}${PCK_WARN.concat(['no purchase bill','not in master']).filter(k=>fc[k]).map(k=>tile(k,k,fc[k],PCK_WARN.includes(k)?'#B8893A':'')).join('')}""",
"""${tile('','All',all.length)}${tile('__any','⚠ Any difference',anyW,'#B8893A')}${PCK_WARN.concat(['no purchase bill','no sub-category','not in master']).filter(k=>fc[k]).map(k=>tile(k,k,fc[k],PCK_WARN.includes(k)?'#B8893A':'')).join('')}${OLDMAP.size?tile('__old','Old codes → Vasy',OLDMAP.size,'#9A6212'):''}""")
rep("""function pckExcel(){const R=pckRows();
  if(!pckHasMaster()){   // [R108] Vasy only — no master columns
    const head=['Code','Vasy code (for an old code)','Name (Vasy)','w code','wo code','MRP w','Selling w','MRP wo','Selling wo','Cost w','Cost wo','Cost source','Stock w','Stock wo','Last bought','HSN','GST %','Unit','Brand','Category','Sub-category','Check'];
    const aoa=[head].concat(R.map(({c,p,f})=>[c,p.vasyCode||'',p.name,p.gstCode,p.nonCode,p.gstMrp||'',p.gstSp||'',p.nonMrp||'',p.nonSp||'',p.gstPrice||'',p.nonPrice||'',p.costSrc,p.stockW,p.stockWo,p.lastBuy,p.hsn,p.gstPct==null?'':p.gstPct,p.unit||'',p.brand||'',p.cat||'',p.subcat||'',f.join('; ')]));""",
"""function pckExcel(){
  if(PCK.flag==='__old'){const R=pckOldRows();   // [V1.1.15 R110] the Old Code Map
    const aoa=[['Old code','Old name','Vasy code','Vasy name','PO lines with the old code']].concat(R.map(({c,o,vp,n})=>[c,o.name,o.vasy||'not in Vasy',(vp&&vp.name)||'',n]));
    dlXLSX([{name:'Old codes',aoa}],'VT_Old_Codes_to_Vasy.xlsx');toast(R.length+' old code(s) downloaded.');return;}
  const R=pckRows();
  if(!pckHasMaster()){   // [R108] Vasy only — no master columns
    const head=['Code','Vasy code (for an old code)','Name (Vasy)','w code','wo code','MRP w','Selling w','MRP wo','Selling wo','Cost w','Cost wo','Cost source','Stock w','Stock wo','Last bought','HSN','GST %','Unit','Brand','Department','Category','Sub-category','Sub-category from','Check'];
    const aoa=[head].concat(R.map(({c,p,f})=>[c,p.vasyCode||'',p.name,p.gstCode,p.nonCode,p.gstMrp||'',p.gstSp||'',p.nonMrp||'',p.nonSp||'',p.gstPrice||'',p.nonPrice||'',p.costSrc,p.stockW,p.stockWo,p.lastBuy,p.hsn,p.gstPct==null?'':p.gstPct,p.unit||'',p.brand||'',p.department||'',p.cat||'',p.subcat||'',p.subcatSrc||'',f.join('; ')]));""")
rep("""prodcheck:'every product from Supabase (Vasy) — old codes, missing MRP and products never bought flagged'""","""prodcheck:'every Vasy product (Supabase) — missing MRP, sub-category and products never bought flagged; old codes → Vasy codes'""")
open(F,'w',encoding='utf-8').write(s)
print('R110 dashboard patched')
