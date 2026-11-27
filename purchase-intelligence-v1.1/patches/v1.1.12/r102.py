# R102 — bill window: Tab / Enter go w qty → w rate → wo qty → wo rate → next line; the cursor never jumps after a redraw
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R102 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep("""value="${l[f]===''||l[f]==null?'':l[f]}"${dis} oninput="v11BillSet('${k}','${f}',this.value)"${(f==='qtyG'||f==='qtyN')?` onchange="v11BillQtyDone('${k}')"`:''}>`;""",
    """value="${l[f]===''||l[f]==null?'':l[f]}"${dis} oninput="v11BillSet('${k}','${f}',this.value)"${(f==='qtyG'||f==='qtyN')?` onchange="v11BillQtyDone('${k}')"`:''}${/^(qty|rate)[GN]$/.test(f)?` onkeydown="v11BillKey(event,'${k}','${f}')" onwheel="this.blur()"`:''}>`;""")
rep('<div style="overflow:auto;max-height:52vh"><table class="sp-tbl"><thead><tr><th>#</th><th>Product</th><th>Shipment (POs)</th>',
    '<div id="b11-scroll" style="overflow:auto;max-height:52vh"><table class="sp-tbl"><thead><tr><th>#</th><th>Product</th><th>Shipment (POs)</th>')
rep("""function v11BillQtyDone(k){const l=v11BillLine(k);if(!l)return;const now=[+l.qtyG>0,+l.qtyN>0].join(',');
  const was=l._lanes;delete l._lanes;if(was!=null&&was!==now)v11BillModal();}""",
"""function v11BillQtyDone(k){const l=v11BillLine(k);if(!l)return;const now=[+l.qtyG>0,+l.qtyN>0].join(',');
  const was=l._lanes;delete l._lanes;
  // [V1.1.12 R102] the redraw waits until the cursor has moved, then puts it back where it went (it used to jump)
  if(was!=null&&was!==now)setTimeout(()=>{const a=document.activeElement;v11BillRedrawKeep(a&&a.id&&document.getElementById('b11-body').contains(a)?a.id:'');},0);}
/* [V1.1.12 R102] redraw the bill window without losing the cursor or the scroll position */
function v11BillRedrawKeep(focusId){const m=document.querySelector('#bill11-modal .modal'),sc=document.getElementById('b11-scroll');
  const t1=m?m.scrollTop:0,t2=sc?sc.scrollTop:0;v11BillModal();
  const m2=document.querySelector('#bill11-modal .modal'),sc2=document.getElementById('b11-scroll');if(m2)m2.scrollTop=t1;if(sc2)sc2.scrollTop=t2;
  if(focusId){const e=document.getElementById(focusId);if(e&&!e.disabled){e.focus();try{e.select();}catch(x){}}}}
/* [V1.1.12 R102] Tab / Enter: w qty → w rate → wo qty → wo rate → next line's w qty (Shift goes back) */
const B11_KEYS=['qtyG','rateG','qtyN','rateN'];
function v11BillKey(ev,k,f){if(!ev||(ev.key!=='Tab'&&ev.key!=='Enter'))return;
  const rows=[...document.querySelectorAll('#b11-body input[id^="b11-qtyG-"]')].filter(x=>{const tr=x.closest('tr');return !(tr&&tr.style.display==='none');}).map(x=>x.id.slice('b11-qtyG-'.length));
  let ri=rows.indexOf(k),fi=B11_KEYS.indexOf(f);if(ri<0||fi<0)return;
  const back=!!ev.shiftKey;let target='';
  for(let n=0;n<B11_KEYS.length*rows.length;n++){fi+=back?-1:1;
    if(fi>=B11_KEYS.length){fi=0;ri++;}if(fi<0){fi=B11_KEYS.length-1;ri--;}
    if(ri<0||ri>=rows.length)break;
    const id='b11-'+B11_KEYS[fi]+'-'+rows[ri];const e=document.getElementById(id);if(e&&!e.disabled){target=id;break;}}
  if(!target){if(ev.key==='Enter')ev.preventDefault();return;}     // last box: Tab carries on normally
  ev.preventDefault();
  const l=v11BillLine(k);const was=l&&l._lanes;const now=l?[+l.qtyG>0,+l.qtyN>0].join(','):'';
  if(l&&/^qty/.test(f)&&was!=null){delete l._lanes;if(was!==now){v11BillRedrawKeep(target);return;}}
  const e=document.getElementById(target);if(e){e.focus();try{e.select();}catch(x){}}}""")
open(F,'w',encoding='utf-8').write(s);print('R102 ok')
