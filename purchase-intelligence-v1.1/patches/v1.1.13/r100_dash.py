# R100 — dashboard: old codes from products 1.4 (Vasy Code), clean-up list in Product data check
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R100 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep("mMrpG:n(p.mMrpG),mMrpN:n(p.mMrpN),mCostG:n(p.mCostG),mCostN:n(p.mCostN),check:String(p.check||''),vasyUpd:String(p.vasyUpd||''),costSrc:String(p.costSrc||'')});});",
    "mMrpG:n(p.mMrpG),mMrpN:n(p.mMrpN),mCostG:n(p.mCostG),mCostN:n(p.mCostN),check:String(p.check||''),vasyUpd:String(p.vasyUpd||''),costSrc:String(p.costSrc||''),vasyCode:String(p.vasyCode||'').trim()});});")
rep("const PCK_WARN=['not in Vasy','name differs',","const PCK_WARN=['old code','not in Vasy','name differs',")
rep("""  const rows=R.slice(0,PCK.lim).map(({c,p,f})=>`<tr><td class="small"><b>${esc(p.name||'')}</b>""",
    """  const rows=R.slice(0,PCK.lim).map(({c,p,f})=>`<tr><td class="small"><b>${esc(p.name||'')}</b>${p.vasyCode?`<div class="small" style="color:#9A6212">old code — Vasy code <b class="mono">${esc(p.vasyCode)}</b></div>`:''}""")
rep("""const head=['Code','Name (Vasy)','Name (master)',""","""const head=['Code','Vasy code (for an old code)','Name (Vasy)','Name (master)',""")
rep("""  const aoa=[head].concat(R.map(({c,p,f})=>[c,p.name,p.mName,""","""  const aoa=[head].concat(R.map(({c,p,f})=>[c,p.vasyCode||'',p.name,p.mName,""")
rep("""      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the truth:""",
    """      ${(()=>{const n=all.filter(p=>p.vasyCode).length;return n?`<div class="small" style="margin-top:6px;color:#9A6212"><b>${n} old product code(s)</b> are not in Vasy, but a product with the same name is. New POs should use the Vasy code — <a class="linky" onclick="pckSet('flag','old code')">see the clean-up list</a> (⬇ Excel to share it).</div>`:'';})()}
      <div class="small muted" style="margin-top:4px">Vasy (Supabase) is the truth:""")
# the browser's own same-name match defers to the sync's answer when there is one
rep("""function prodTwin(code,name){if(typeof PRODUCTS==='undefined'||!PRODUCTS||!PRODUCTS.size)return null;
  const c=String(code||'').replace(/\\/+\\s*$/,'').trim();const m=c?PRODUCTS.get(c):null;
  if(prodHasVasy(m))return null;                                   // this code has its own Vasy price""",
"""function prodTwin(code,name){if(typeof PRODUCTS==='undefined'||!PRODUCTS||!PRODUCTS.size)return null;
  const c=String(code||'').replace(/\\/+\\s*$/,'').trim();const m=c?PRODUCTS.get(c):null;
  if(prodHasVasy(m))return null;                                   // this code has its own Vasy price
  if(m&&m.vasyCode&&m.vasyCode!==c&&PRODUCTS.get(m.vasyCode))return {code:m.vasyCode,p:PRODUCTS.get(m.vasyCode)};   // [V1.1.13 R100] the sync's answer""")
open(F,'w',encoding='utf-8').write(s);print('R100 dash ok')
