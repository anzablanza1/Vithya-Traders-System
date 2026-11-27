# R98 update (owner 27 Nov) — Operations, Purchase team and Management close; Purchase team and Management reopen · version chip
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R98b anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep('V1.1.11 · Vaigai</span>','V1.1.12 · Vaigai</span>')
rep("  if(!navOK('buyer')){toast('Closing a PO is for the Purchase team and Management.');return false;}return true;}",
    "  return true;}   // [V1.1.12 R98] owner 27 Nov: Operations, Purchase team and Management may close (View only may not)")
rep("  if(!navOK('mgmt')){toast('Only Management can reopen a closed PO.');return;}",
    "  if(!navOK('buyer')){toast('Only the Purchase team or Management can reopen a closed PO.');return;}   // [V1.1.12 R98] owner 27 Nov")
open(F,'w',encoding='utf-8').write(s);print('R98b ok')
