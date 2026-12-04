# R108 — dashboard V1.1.14: Product data check without the master sheet (Vasy / Supabase only); version chip.
# Older syncs (products 1.3 / 1.4, master values filled) still show their master columns, so the order of deployment does not matter.
import sys
F=sys.argv[1]
s=open(F,encoding='utf-8').read()
def rep(old,new):
    global s
    n=s.count(old)
    if n!=1: sys.exit('R108 dash anchor x%d: %r'%(n,old[:100]))
    s=s.replace(old,new)

rep('>V1.1.13 · Vaigai</span>','>V1.1.14 · Vaigai</span>')
rep("""/* ===================== [V1.1.12 R106] PRODUCT DATA — SUPABASE (VASY) FIRST, MASTER SHEET BESIDE IT =====================
   The Products tab is built every night from Supabase (products 1.3): names, codes, MRP, selling, GST %, HSN, unit, stock
   and the cost from the LAST Vasy purchase bill. The master sheet is kept only to compare — its name / MRP / cost sit
   beside the Vasy values and the sync lists every difference ("Check"). This screen shows them. */""",
"""/* ===================== [V1.1.12 R106 → V1.1.14 R108] PRODUCT DATA — SUPABASE (VASY) ONLY =====================
   The Products tab is built every night from Supabase: names, codes, MRP, selling, GST %, HSN, unit, stock and the cost
   from the LAST Vasy purchase bill. [R108, products 1.5] the old Google master sheet is no longer read: its columns come
   blank and the master comparison flags are gone. A tab written by an older sync (master values filled) still shows them. */""")
rep("""function prodCheckChip(canon){const p=(typeof PRODUCTS!=='undefined')&&PRODUCTS.get(v11Canon(canon));const f=prodFlagsOf(p).filter(x=>PCK_WARN.includes(x));if(!f.length)return '';
  return ` <span class="chip" style="font-size:.52rem;padding:0 5px;background:#B8893A;color:#fff;border-color:transparent;cursor:help" title="Vasy and the master sheet differ: ${esc(f.join(', '))} — Analyse › Product data check">⚠ ${f.length}</span>`;}""",
"""function prodCheckChip(canon){const p=(typeof PRODUCTS!=='undefined')&&PRODUCTS.get(v11Canon(canon));const f=prodFlagsOf(p).filter(x=>PCK_WARN.includes(x));if(!f.length)return '';
  return ` <span class="chip" style="font-size:.52rem;padding:0 5px;background:#B8893A;color:#fff;border-color:transparent;cursor:help" title="Product data needs a look: ${esc(f.join(', '))} — Analyse › Product data check">⚠ ${f.length}</span>`;}
function pckHasMaster(){let h=false;PRODUCTS.forEach(p=>{if(!h&&(p.mName||+p.mMrpG>0||+p.mMrpN>0||+p.mCostG>0||+p.mCostN>0||p.src==='Master'||p.src==='Supabase+Master'))h=true;});return h;}   // [R108] only an older sync""")
rep("""  const rows=R.slice(0,PCK.lim).map(({c,p,f})=>`<tr><td class="small"><b>${esc(p.name||'')}</b>""",
"""  const sp=v=>(v===''||v==null||!(+v>0))?'·':INR2(+v);   // [R108] selling beside MRP
  const rows=R.slice(0,PCK.lim).map(({c,p,f})=>`<tr><td class="small"><b>${esc(p.name||'')}</b>""")
rep("""      <td class="r num">${two(p.gstMrp,p.mMrpG,true)}</td><td class="r num">${two(p.nonMrp,p.mMrpN,true)}</td>""",
"""      <td class="r num">${two(p.gstMrp,p.mMrpG,true)}<div class="small muted">sell ${sp(p.gstSp)}</div></td><td class="r num">${two(p.nonMrp,p.mMrpN,true)}<div class="small muted">sell ${sp(p.nonSp)}</div></td>""")
rep("""'<span style="color:var(--ok)">✓ same</span>'}</td></tr>`).join('');""","""'<span style="color:var(--ok)">✓ ok</span>'}</td></tr>`).join('');""")
rep("""<thead><tr><th>Product (Vasy name)</th><th class="r">MRP w</th><th class="r">MRP wo</th>""","""<thead><tr><th>Product (Vasy name)</th><th class="r">MRP / selling w</th><th class="r">MRP / selling wo</th>""")
rep("""  const sbOK=by('Supabase')+by('Supabase+Master')>0;
  const warn=!sbOK?`<div class="small" style="color:var(--non);margin-top:6px"><b>⚠ The products are NOT coming from Supabase</b> — the sheet's product sync is using the master sheet only. Deploy products 1.3 (it uses Supabase by default) and run <b>syncProducts</b> once.</div>`
    :!hasNew?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet still has the old product sync (no stock / cost / comparison yet) — deploy products 1.3 and run <b>syncProducts</b> once.</div>`""",
"""  const sbOK=by('Supabase')+by('Supabase+Master')>0,hasM=pckHasMaster(),failed=/^NOT synced/i.test(String((PROD_SYNC&&PROD_SYNC.source)||''));
  const warn=failed?`<div class="small" style="color:var(--non);margin-top:6px"><b>⚠ The last product sync could not read Supabase</b> — the list below is the last good one (${esc(PROD_SYNC.source)}). Open the sheet › V1.1 Product Sync Report, or run <b>syncProducts</b> again.</div>`
    :!sbOK?`<div class="small" style="color:var(--non);margin-top:6px"><b>⚠ The products are NOT coming from Supabase</b> — the sheet still has the old master-only sync. Deploy products 1.5 and run <b>syncProducts</b> once.</div>`
    :!hasNew?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet still has the old product sync (no stock / cost yet) — deploy products 1.5 and run <b>syncProducts</b> once.</div>`
    :hasM?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet's product sync still reads the old master sheet — deploy products 1.5 (V1.1.14) and run <b>syncProducts</b> once to stop that.</div>`""")
rep("""        <span class="small muted">${NUM(all.length)} products · <b>${NUM(by('Supabase+Master'))}</b> in Vasy and master · <b>${NUM(by('Supabase'))}</b> only in Vasy · <b>${NUM(by('Master'))}</b> only in the master sheet</span>""",
"""        <span class="small muted">${hasM?`${NUM(all.length)} products · <b>${NUM(by('Supabase+Master'))}</b> in Vasy and master · <b>${NUM(by('Supabase'))}</b> only in Vasy · <b>${NUM(by('Master'))}</b> only in the master sheet`
          :`${NUM(all.length)} products from Vasy (Supabase) · <b>${NUM(fc['not in Vasy']||0)}</b> not in Vasy · <b>${NUM(fc['no purchase bill']||0)}</b> never bought since Apr 2024 (no cost)`}</span>""")
rep("""      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the truth: name, MRP, selling, GST %, HSN, stock, and cost = the last Vasy purchase bill. The master sheet is shown beside it only to spot differences.</div>${warn}""",
"""      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the only source: name, MRP, selling, GST %, HSN, stock, and cost = the last Vasy purchase bill (blank when never bought since Apr 2024). The old master sheet is no longer used. MRP / selling are the one rate Supabase gets for each code — Vasy's master rate and batch rates side by side is planned work (R109).</div>${warn}""")
rep("""${PCK_WARN.concat(['not in master']).filter(k=>fc[k])""","""${PCK_WARN.concat(['no purchase bill','not in master']).filter(k=>fc[k])""")
rep("""        <div class="f"><label>Source</label><select class="po-in" onchange="pckSet('src',this.value)">${[['','All'],['Supabase+Master','Vasy + master'],['Supabase','Only in Vasy'],['Master','Only in master']].map(o=>`<option value="${o[0]}"${PCK.src===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select></div></div></div>""",
"""        ${hasM?`<div class="f"><label>Source</label><select class="po-in" onchange="pckSet('src',this.value)">${[['','All'],['Supabase+Master','Vasy + master'],['Supabase','Only in Vasy'],['Master','Only in master']].map(o=>`<option value="${o[0]}"${PCK.src===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select></div>`:''}</div></div>""")
rep("""function pckExcel(){const R=pckRows();const head=['Code','Vasy code (for an old code)','Name (Vasy)','Name (master)','w code','wo code','MRP w (Vasy)','MRP w (master)','MRP wo (Vasy)','MRP wo (master)','Selling w','Selling wo','Cost w','Cost wo','Cost source','Cost w (master)','Cost wo (master)','Stock w','Stock wo','Last bought','HSN','GST %','Unit','Brand','Category','Source','Check'];
  const aoa=[head].concat(R.map(({c,p,f})=>[c,p.vasyCode||'',p.name,p.mName,p.gstCode,p.nonCode,p.gstMrp||'',p.mMrpG,p.nonMrp||'',p.mMrpN,p.gstSp||'',p.nonSp||'',p.gstPrice||'',p.nonPrice||'',p.costSrc,p.mCostG,p.mCostN,p.stockW,p.stockWo,p.lastBuy,p.hsn,p.gstPct==null?'':p.gstPct,p.unit||'',p.brand||'',p.cat||'',p.src,f.join('; ')]));""",
"""function pckExcel(){const R=pckRows();
  if(!pckHasMaster()){   // [R108] Vasy only — no master columns
    const head=['Code','Vasy code (for an old code)','Name (Vasy)','w code','wo code','MRP w','Selling w','MRP wo','Selling wo','Cost w','Cost wo','Cost source','Stock w','Stock wo','Last bought','HSN','GST %','Unit','Brand','Category','Sub-category','Check'];
    const aoa=[head].concat(R.map(({c,p,f})=>[c,p.vasyCode||'',p.name,p.gstCode,p.nonCode,p.gstMrp||'',p.gstSp||'',p.nonMrp||'',p.nonSp||'',p.gstPrice||'',p.nonPrice||'',p.costSrc,p.stockW,p.stockWo,p.lastBuy,p.hsn,p.gstPct==null?'':p.gstPct,p.unit||'',p.brand||'',p.cat||'',p.subcat||'',f.join('; ')]));
    dlXLSX([{name:'Product data check',aoa}],'VT_Product_Data_Check.xlsx');toast(R.length+' product(s) downloaded.');return;}
  const head=['Code','Vasy code (for an old code)','Name (Vasy)','Name (master)','w code','wo code','MRP w (Vasy)','MRP w (master)','MRP wo (Vasy)','MRP wo (master)','Selling w','Selling wo','Cost w','Cost wo','Cost source','Cost w (master)','Cost wo (master)','Stock w','Stock wo','Last bought','HSN','GST %','Unit','Brand','Category','Source','Check'];
  const aoa=[head].concat(R.map(({c,p,f})=>[c,p.vasyCode||'',p.name,p.mName,p.gstCode,p.nonCode,p.gstMrp||'',p.mMrpG,p.nonMrp||'',p.mMrpN,p.gstSp||'',p.nonSp||'',p.gstPrice||'',p.nonPrice||'',p.costSrc,p.mCostG,p.mCostN,p.stockW,p.stockWo,p.lastBuy,p.hsn,p.gstPct==null?'':p.gstPct,p.unit||'',p.brand||'',p.cat||'',p.src,f.join('; ')]));""")
rep("""prodcheck:'every product from Supabase (Vasy), with the master sheet beside it — differences flagged'""","""prodcheck:'every product from Supabase (Vasy) — old codes, missing MRP and products never bought flagged'""")
open(F,'w',encoding='utf-8').write(s)
print('R108 dashboard patched')
