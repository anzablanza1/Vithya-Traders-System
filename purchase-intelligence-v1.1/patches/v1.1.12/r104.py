# R104 — a closed PO is shown as closed wherever a shipment or bill lists it (one of three closed → only that one marked)
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R104 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep("function v11PoLabel(po){const p=podocFind(po);return (p&&p.realNo)?p.realNo:po;}",
"""function v11PoLabel(po){const p=podocFind(po);return (p&&p.realNo)?p.realNo:po;}
/* [V1.1.12 R104] is this PO (or its parent, for a split part) closed? */
function v11PoClosed(po){const p=po&&podocFind(po);if(!p)return false;try{return poIsClosedDoc(p);}catch(e){return !!p.closed;}}
function v11PoText(po){return v11PoLabel(po)+(v11PoClosed(po)?' (closed)':'');}
const VT_PO_CLOSED_MINI='<span class="chip" style="font-size:.52rem;padding:0 5px;margin-left:3px;background:#6B6359;color:#fff;border-color:transparent" title="this PO is closed — see Analyse › PO History">closed</span>';""")
rep("""function v11PoLink(po){return `<a class="linky mono" title="open the PO" onclick="event.stopPropagation();v11OpenPo('${esc(po)}')">${esc(v11PoLabel(po))}</a>`;}""",
"""function v11PoLink(po){return `<a class="linky mono" title="open the PO" onclick="event.stopPropagation();v11OpenPo('${esc(po)}')">${esc(v11PoLabel(po))}</a>${v11PoClosed(po)?VT_PO_CLOSED_MINI:''}`;}""")
rep("""function v11ShipLabel(sid){const s=v11ShipById(sid);if(!s)return sid;return s.shipmentNo+' · '+(dOnly(s.shipDate)||'')+' · '+(v11ShipPos(sid).map(v11PoLabel).join(', ')||'off-PO');}""",
"""function v11ShipLabel(sid){const s=v11ShipById(sid);if(!s)return sid;return s.shipmentNo+' · '+(dOnly(s.shipDate)||'')+' · '+(v11ShipPos(sid).map(v11PoText).join(', ')||'off-PO');}""")
rep("""function v11SvPart(a){const q=NUM(+a.qty||0);return a.type==='PO'?`${esc(v11PoLabel(a.poNumber))} <b>${q}</b>`:a.type==='EXCESS'?`<span style="color:var(--fn-excess)">excess <b>${q}</b> → ${esc(v11PoLabel(a.poNumber))}</span>`:`<span style="color:var(--non)">off-PO <b>${q}</b></span>`;}""",
"""function v11SvPart(a){const q=NUM(+a.qty||0),cl=a.poNumber&&v11PoClosed(a.poNumber)?VT_PO_CLOSED_MINI:'';return a.type==='PO'?`${esc(v11PoLabel(a.poNumber))}${cl} <b>${q}</b>`:a.type==='EXCESS'?`<span style="color:var(--fn-excess)">excess <b>${q}</b> → ${esc(v11PoLabel(a.poNumber))}</span>${cl}`:`<span style="color:var(--non)">off-PO <b>${q}</b></span>`;}""")
# bills list: name the closed POs when only some are closed (all closed → the existing "PO closed" chip)
rep("""        <td class="small mono">${sh.map(v11ShipLink).join('<br>')||'<span class="muted">none — empty</span>'}</td>""",
"""        <td class="small mono">${sh.map(v11ShipLink).join('<br>')||'<span class="muted">none — empty</span>'}${(()=>{const cl=v11BillClosedPos(b);return cl.length&&!v11BillClosedOnly(b)?`<div class="small" style="color:#6B6359;font-family:inherit">🔒 closed: ${cl.map(esc).join(', ')}</div>`:'';})()}</td>""")
rep("function v11BillTrack(b){return !!b&&!v11BillClosedOnly(b);}",
"""function v11BillTrack(b){return !!b&&!v11BillClosedOnly(b);}
function v11BillClosedPos(b){const out=new Set();[...new Set(v11BillLinesOf(b.billId).map(l=>l.shipmentId).filter(Boolean))].forEach(sid=>v11ShipPos(sid).forEach(po=>{if(v11PoClosed(po))out.add(v11PoLabel(po));}));return [...out];}   // [V1.1.12 R104]""")
open(F,'w',encoding='utf-8').write(s);print('R104 ok')
