# V1.1.13 — R98 reasons (owner 30 Nov: "add everything"), R99 PO History redesign, C3 supplier scorecard chips, C4 monthly review
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R99 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep('V1.1.12 · Vaigai</span>','V1.1.13 · Vaigai</span>')
rep("""const CLOSE_REASONS=[   // [R98] one place — the owner's wording goes here
  {k:'otherpo',label:'Got enough from another PO',link:'need'},
  {k:'cantsupply',label:'Supplier cannot supply',back:true},
  {k:'price',label:'Price or terms changed'},
  {k:'needgone',label:'Need is gone'},
  {k:'duplicate',label:'Duplicate PO / made by mistake',link:'opt'},
  {k:'shortok',label:'Short supply accepted'},
  {k:'moved',label:'Moved to a new PO',link:'need'},
  {k:'other',label:'Other',note:'need'}];""",
"""const CLOSE_REASONS=[   // [R98] one place — owner 30 Nov 2026: "add everything". g = group in the list; back = "balance back on Requests" ticked by default
  {k:'otherpo',label:'Got enough from another PO',link:'need',g:'Covered another way'},
  {k:'moved',label:'Moved to a new PO',link:'need',g:'Covered another way'},
  {k:'boughtelsewhere',label:'Bought locally / urgently elsewhere',g:'Covered another way'},
  {k:'duplicate',label:'Duplicate PO / made by mistake',link:'opt',g:'Covered another way'},
  {k:'cantsupply',label:'Supplier cannot supply',back:true,g:'Supplier side'},
  {k:'late',label:'Supplier too late — not needed any more',g:'Supplier side'},
  {k:'quality',label:'Quality problem / rejected',back:true,g:'Supplier side'},
  {k:'wrongitem',label:'Wrong item / specification',back:true,g:'Supplier side'},
  {k:'price',label:'Price or terms changed',g:'Supplier side'},
  {k:'cheaper',label:'Found a better rate elsewhere',g:'Supplier side'},
  {k:'moq',label:'MOQ / pack size not suitable',back:true,g:'Supplier side'},
  {k:'shortok',label:'Short supply accepted',g:'Our side'},
  {k:'needgone',label:'Need is gone',g:'Our side'},
  {k:'custcancel',label:'Customer cancelled the order',g:'Our side'},
  {k:'stockenough',label:'Stock is enough now',g:'Our side'},
  {k:'other',label:'Other',note:'need',g:'Other'}];""")
rep("""<option value="">— choose —</option>${CLOSE_REASONS.map(r=>`<option value="${r.k}"${r.k===C.reason?' selected':''}>${esc(r.label)}</option>`).join('')}</select>""",
"""<option value="">— choose —</option>${[...new Set(CLOSE_REASONS.map(r=>r.g||''))].map(g=>`<optgroup label="${esc(g)}">${CLOSE_REASONS.filter(r=>(r.g||'')===g).map(r=>`<option value="${r.k}"${r.k===C.reason?' selected':''}>${esc(r.label)}</option>`).join('')}</optgroup>`).join('')}</select>""")
# the redesigned History replaces the old one (kept under another name)
rep("function posHistory(){\n  const money=(typeof VT_MODE!=='undefined'&&VT_MODE!=='ops');\n  const closed=posClosedDocs();",
    "function posHistory_v9(){\n  const money=(typeof VT_MODE!=='undefined'&&VT_MODE!=='ops');\n  const closed=posClosedDocs();")
# C3 chips
rep("""        <a class="linky" style="font-weight:800;font-size:1rem" onclick="askFold(this)">${fold?'▸':'▾'} ${esc(x.sup)}</a>""",
    """        <a class="linky" style="font-weight:800;font-size:1rem" onclick="askFold(this)">${fold?'▸':'▾'} ${esc(x.sup)}</a>${supScoreChip(x.sup)}""")
rep("""     ${g.sup?poGroupLeadHTML(g.sup,g.rows):''}""","""     ${g.sup?poGroupLeadHTML(g.sup,g.rows):''}${g.sup?supScoreChip(g.sup):''}""")
rep("const sub={prodcheck:'","const sub={history:'closed POs — results, reasons, supplier scorecard, short products, monthly review',prodcheck:'")
mark='/* ===================== [V1.1.9c R92–R94] CONNECTION FROM ANY SCREEN'
if s.count(mark)!=1: sys.exit('mark')
s=s.replace(mark,open('/home/claude/work/patches/p49_hist.js',encoding='utf-8').read()+'\n'+mark)
open(F,'w',encoding='utf-8').write(s);print('R99 ok')
