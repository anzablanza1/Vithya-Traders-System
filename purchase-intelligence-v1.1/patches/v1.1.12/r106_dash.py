# R106 — dashboard: product data from Supabase (Vasy) with the master sheet beside it; Product data check screen; ⚠ in By product
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R106 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep("  // requests\n  REQ=[];let idx=0;",
"""  // [V1.1.12 R106 · products 1.3] stock, HSN, last Vasy purchase, master values beside the Vasy ones, differences
  (d.products||[]).forEach(p=>{const code=String(p.code||'').trim().replace(/\\/+$/,'');const o=code&&PRODUCTS.get(code);if(!o)return;
    const n=v=>(v===''||v==null||isNaN(+v))?'':+v;
    Object.assign(o,{src:String(p.source||''),hsn:String(p.hsn||''),stockW:n(p.stockW),stockWo:n(p.stockWo),lastBuy:String(p.lastBuy||''),mName:String(p.mName||''),
      mMrpG:n(p.mMrpG),mMrpN:n(p.mMrpN),mCostG:n(p.mCostG),mCostN:n(p.mCostN),check:String(p.check||''),vasyUpd:String(p.vasyUpd||''),costSrc:String(p.costSrc||'')});});
  PROD_SYNC=d.productSync||{};
  // requests
  REQ=[];let idx=0;""")
rep("""    {k:'search',label:'Register · Search',s:'search',need:'intel'},{k:'fulldata',label:'Register · Full data',s:'fulldata',need:'intel'},{k:'supterms',label:'Lead time & MOQ',s:'pos',v:'supterms',need:'buyer'}]}];""",
"""    {k:'search',label:'Register · Search',s:'search',need:'intel'},{k:'fulldata',label:'Register · Full data',s:'fulldata',need:'intel'},{k:'supterms',label:'Lead time & MOQ',s:'pos',v:'supterms',need:'buyer'},
    {k:'prodcheck',label:'Product data check',s:'pos',v:'prodcheck',need:'buyer'}]}];   // [V1.1.12 R106]""")
rep("  if(POS_VIEW==='history'){if(VT_MODE==='ops'){POS_VIEW='dash';}else{el.innerHTML=posHistory();return;}}",
"""  if(POS_VIEW==='history'){if(VT_MODE==='ops'){POS_VIEW='dash';}else{el.innerHTML=posHistory();return;}}
  if(POS_VIEW==='prodcheck'){if(VT_MODE==='ops'){POS_VIEW='dash';}else{document.getElementById('pos-count').textContent='';el.innerHTML=posProdCheck();return;}}   // [V1.1.12 R106]""")
rep("v==='fund'||v==='allpos'||v==='analytics'||v==='history'","v==='fund'||v==='allpos'||v==='analytics'||v==='history'||v==='prodcheck'")
rep("const sub={fixlist:'","const sub={prodcheck:'every product from Supabase (Vasy), with the master sheet beside it — differences flagged',fixlist:'")
# By product: ⚠ when Vasy and the master disagree
rep("""          <div style="width:190px;flex-shrink:0">${nameCell}<div class="small mono muted">${esc(r.canon)} · ${[...r.pos].length} PO(s)</div></div>""",
"""          <div style="width:190px;flex-shrink:0">${nameCell}<div class="small mono muted">${esc(r.canon)} · ${[...r.pos].length} PO(s)${prodCheckChip(r.canon)}</div></div>""")
mark='/* ===================== [V1.1.9c R92–R94] CONNECTION FROM ANY SCREEN'
if s.count(mark)!=1: sys.exit('mark')
block=r"""/* ===================== [V1.1.12 R106] PRODUCT DATA — SUPABASE (VASY) FIRST, MASTER SHEET BESIDE IT =====================
   The Products tab is built every night from Supabase (products 1.3): names, codes, MRP, selling, GST %, HSN, unit, stock
   and the cost from the LAST Vasy purchase bill. The master sheet is kept only to compare — its name / MRP / cost sit
   beside the Vasy values and the sync lists every difference ("Check"). This screen shows them. */
var PROD_SYNC={};   // var: applyLiveData may run before this line is reached
let PCK={flag:'',q:'',src:'',lim:300};
const PCK_WARN=['not in Vasy','name differs','MRP w differs','MRP wo differs','cost w differs','cost wo differs','no MRP in Vasy','inactive in Vasy'];
function prodFlagsOf(p){return String((p&&p.check)||'').split(/\s*;\s*/).filter(Boolean);}
function prodCheckChip(canon){const p=(typeof PRODUCTS!=='undefined')&&PRODUCTS.get(v11Canon(canon));const f=prodFlagsOf(p).filter(x=>PCK_WARN.includes(x));if(!f.length)return '';
  return ` <span class="chip" style="font-size:.52rem;padding:0 5px;background:#B8893A;color:#fff;border-color:transparent;cursor:help" title="Vasy and the master sheet differ: ${esc(f.join(', '))} — Analyse › Product data check">⚠ ${f.length}</span>`;}
function pckSet(k,v){PCK[k]=v;if(k!=='lim')PCK.lim=300;if(k==='q'){const el=document.getElementById('pck-body');if(el){el.innerHTML=pckBodyHTML();return;}}posRender();}
function pckRows(){const toks=PCK.q?sTokens(PCK.q):null;const out=[];
  PRODUCTS.forEach((p,c)=>{const f=prodFlagsOf(p);
    if(PCK.flag==='__any'&&!f.some(x=>PCK_WARN.includes(x)))return;
    if(PCK.flag&&PCK.flag!=='__any'&&!f.includes(PCK.flag))return;
    if(PCK.src&&String(p.src||'')!==PCK.src)return;
    if(toks){const t=c+' '+(p.name||'')+' '+(p.mName||'')+' '+(p.gstCode||'')+' '+(p.nonCode||'');const cc=sCompact(t);if(!sMatch(cc,sRev(cc),toks,sWords(t)))return;}
    out.push({c,p,f});});
  return out.sort((a,b)=>b.f.filter(x=>PCK_WARN.includes(x)).length-a.f.filter(x=>PCK_WARN.includes(x)).length||String(a.p.name).localeCompare(String(b.p.name)));}
function pckBodyHTML(){const R=pckRows();const two=(v,m,money,pct)=>{const f=x=>(x===''||x==null||!(+x>0))?'·':(money?INR2(+x):NUM(+x));const d=(+v>0&&+m>0&&Math.abs(v-m)/m>(pct||0.01));
    return `${f(v)}${+m>0?`<div class="small ${d?'':'muted'}" style="${d?'color:var(--non);font-weight:700':''}">master ${f(m)}</div>`:''}`;};
  const rows=R.slice(0,PCK.lim).map(({c,p,f})=>`<tr><td class="small"><b>${esc(p.name||'')}</b>${p.mName&&prodNormName(p.mName)!==prodNormName(p.name)?`<div class="small" style="color:var(--non)">master: ${esc(p.mName)}</div>`:''}<div class="mono small muted">${esc(c)}${p.gstCode&&p.gstCode!==c?' · w '+esc(p.gstCode):''}${p.nonCode?' · wo '+esc(p.nonCode):''}</div></td>
      <td class="r num">${two(p.gstMrp,p.mMrpG,true)}</td><td class="r num">${two(p.nonMrp,p.mMrpN,true)}</td>
      <td class="r num">${two(p.gstPrice,p.mCostG,true,0.05)}${p.costSrc?`<div class="small muted">${esc(p.costSrc)}</div>`:''}</td><td class="r num">${two(p.nonPrice,p.mCostN,true,0.05)}</td>
      <td class="r num">${p.stockW===''||p.stockW==null?'·':NUM(p.stockW)} / ${p.stockWo===''||p.stockWo==null?'·':NUM(p.stockWo)}</td>
      <td class="small mono">${esc(d8show(p.lastBuy)||'·')}</td><td class="small mono">${esc(p.hsn||'·')}</td>
      <td class="small">${f.length?f.map(x=>`<span class="chip" style="font-size:.55rem;margin:1px;${PCK_WARN.includes(x)?'background:#B8893A;color:#fff;border-color:transparent':''}">${esc(x)}</span>`).join(''):'<span style="color:var(--ok)">✓ same</span>'}</td></tr>`).join('');
  return `<div class="small muted" style="margin:6px 0">${R.length} product(s)${R.length>PCK.lim?` · showing ${PCK.lim} — <a class="linky" onclick="pckSet('lim',${PCK.lim+500})">show more</a> or download Excel for all`:''}</div>
    <div style="overflow:auto;max-height:62vh"><table class="sp-tbl"><thead><tr><th>Product (Vasy name)</th><th class="r">MRP w</th><th class="r">MRP wo</th><th class="r">Cost w</th><th class="r">Cost wo</th><th class="r">Stock w / wo</th><th>Last bought</th><th>HSN</th><th>Check</th></tr></thead>
    <tbody>${rows||'<tr><td colspan="9" class="small muted">Nothing matches.</td></tr>'}</tbody></table></div>`;}
function posProdCheck(){
  if(!PRODUCTS.size)return `<div class="card"><div class="empty">No products loaded — connect the live sheet first.</div></div>`;
  const all=[...PRODUCTS.values()];const by=k=>all.filter(p=>String(p.src||'')===k).length;
  const fc={};all.forEach(p=>prodFlagsOf(p).forEach(f=>fc[f]=(fc[f]||0)+1));
  const anyW=all.filter(p=>prodFlagsOf(p).some(x=>PCK_WARN.includes(x))).length;
  const hasNew=all.some(p=>'check' in p&&(p.src||p.hsn||p.check||p.lastBuy||p.stockW!==''));
  const at=PROD_SYNC&&PROD_SYNC.at?new Date(PROD_SYNC.at):null,age=at&&!isNaN(at)?Math.floor((Date.now()-at.getTime())/86400000):null;
  const sbOK=by('Supabase')+by('Supabase+Master')>0;
  const warn=!sbOK?`<div class="small" style="color:var(--non);margin-top:6px"><b>⚠ The products are NOT coming from Supabase</b> — the sheet's product sync is using the master sheet only. Deploy products 1.3 (it uses Supabase by default) and run <b>syncProducts</b> once.</div>`
    :!hasNew?`<div class="small" style="color:#9A6212;margin-top:6px">⚠ The sheet still has the old product sync (no stock / cost / comparison yet) — deploy products 1.3 and run <b>syncProducts</b> once.</div>`
    :(age!=null&&age>2?`<div class="small" style="color:var(--non);margin-top:6px">⚠ Products were last synced ${age} days ago — the nightly sync is not running. Run <b>v11ProductSyncAt5am</b> once in the Apps Script.</div>`:'');
  const tile=(k,l,n,col)=>`<button class="${PCK.flag===k?'on':''}" onclick="pckSet('flag','${k}')" ${col?`style="${PCK.flag===k?'':'border-color:'+col}"`:''}>${esc(l)}<span class="n">${n}</span></button>`;
  return `<div class="card" style="margin-bottom:10px">
      <div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><b>Product data</b>
        <span class="small muted">${NUM(all.length)} products · <b>${NUM(by('Supabase+Master'))}</b> in Vasy and master · <b>${NUM(by('Supabase'))}</b> only in Vasy · <b>${NUM(by('Master'))}</b> only in the master sheet</span>
        <span style="flex:1"></span><span class="small muted">${at&&!isNaN(at)?'last sync '+esc(vtTs(at)):''}${PROD_SYNC&&PROD_SYNC.source?' · '+esc(PROD_SYNC.source):''}</span>
        <button class="btn ghost sm" onclick="pckExcel()">⬇ Excel</button></div>
      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the truth: name, MRP, selling, GST %, HSN, stock, and cost = the last Vasy purchase bill. The master sheet is shown beside it only to spot differences.</div>${warn}
      <div class="qv" style="margin:8px 0 0">${tile('','All',all.length)}${tile('__any','⚠ Any difference',anyW,'#B8893A')}${PCK_WARN.concat(['not in master']).filter(k=>fc[k]).map(k=>tile(k,k,fc[k],PCK_WARN.includes(k)?'#B8893A':'')).join('')}</div>
      <div class="filters" style="align-items:flex-end;margin-top:8px"><div class="f"><label>Search</label><input class="po-in" style="width:260px" placeholder="name / code / size (e.g. 30*40)" value="${esc(PCK.q)}" oninput="pckSet('q',this.value)"></div>
        <div class="f"><label>Source</label><select class="po-in" onchange="pckSet('src',this.value)">${[['','All'],['Supabase+Master','Vasy + master'],['Supabase','Only in Vasy'],['Master','Only in master']].map(o=>`<option value="${o[0]}"${PCK.src===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select></div></div></div>
    <div class="card" id="pck-body">${pckBodyHTML()}</div>`;}
function pckExcel(){const R=pckRows();const head=['Code','Name (Vasy)','Name (master)','w code','wo code','MRP w (Vasy)','MRP w (master)','MRP wo (Vasy)','MRP wo (master)','Selling w','Selling wo','Cost w','Cost wo','Cost source','Cost w (master)','Cost wo (master)','Stock w','Stock wo','Last bought','HSN','GST %','Unit','Brand','Category','Source','Check'];
  const aoa=[head].concat(R.map(({c,p,f})=>[c,p.name,p.mName,p.gstCode,p.nonCode,p.gstMrp||'',p.mMrpG,p.nonMrp||'',p.mMrpN,p.gstSp||'',p.nonSp||'',p.gstPrice||'',p.nonPrice||'',p.costSrc,p.mCostG,p.mCostN,p.stockW,p.stockWo,p.lastBuy,p.hsn,p.gstPct==null?'':p.gstPct,p.unit||'',p.brand||'',p.cat||'',p.src,f.join('; ')]));
  dlXLSX([{name:'Product data check',aoa}],'VT_Product_Data_Check.xlsx');toast(R.length+' product(s) downloaded.');}
"""
s=s.replace(mark,block+'\n'+mark)
open(F,'w',encoding='utf-8').write(s);print('R106 dash ok')
