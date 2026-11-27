# R103 — Fund planning / All POs (By PO) preview & download: which lines to include, columns inside the preview, By-product sheet
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R103 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep("""function fundOrderedRows(){
  let rows=fundFilter(fundBuild());if(FUND_SEL.size)rows=rows.filter(r=>FUND_SEL.has(r.poId));
  return fundSort(rows);
}""","""function fundOrderedRows(){
  let rows=fundFilter(fundBuild());if(FUND_SEL.size)rows=rows.filter(r=>FUND_SEL.has(r.poId));
  return fundSort(fundExpLines(rows));   // [V1.1.12 R103] the lines chosen for the download
}
/* ===================== [V1.1.12 R103] WHICH LINES GO INTO THE PREVIEW / PDF / EXCEL ===================== */
const FUND_EXP_LINES=[['all','All lines','every line of the shown POs'],['open','Still to come','pending or on the way — hides lines fully received'],
  ['pending','Not shipped yet','pending qty above 0 — hides lines with nothing pending'],['transit','On the way','only lines in transit']];
let FUND_EXP=(()=>{const d={lines:'all',byprod:true};try{return Object.assign(d,JSON.parse(localStorage.getItem('vt_fund_exp')||'{}'));}catch(e){return d;}})();
let FUND_EXP_N={lines:0,hidden:0,pos:0};
function fundExpKeep(l){const m=FUND_EXP.lines;if(m==='pending')return +l.pending>0.0005;if(m==='transit')return +l.transit>0.0005;if(m==='open')return (+l.pending||0)+(+l.transit||0)>0.0005;return true;}
function fundExpLines(rows){let all=0,kept=0,pos=0;
  const out=rows.map(r=>{all+=r.lines.length;const lines=r.lines.filter(fundExpKeep);kept+=lines.length;if(!lines.length){pos++;return null;}
    return lines.length===r.lines.length?r:Object.assign({},r,{lines,T:fundTot(lines)});}).filter(Boolean);
  FUND_EXP_N={lines:kept,hidden:all-kept,pos};return out;}
function fundExpLabel(){const o=FUND_EXP_LINES.find(x=>x[0]===FUND_EXP.lines);return o?o[1]:'All lines';}
function fundExpSave(){try{localStorage.setItem('vt_fund_exp',JSON.stringify(FUND_EXP));}catch(e){}}
function fundExpSet(k,v){FUND_EXP[k]=v;fundExpSave();fundPreview();}
function fundPrevTog(kind,k){if(kind==='show')FUND_SHOW[k]=!FUND_SHOW[k];else if(kind==='amt')FUND_AMT[k]=!FUND_AMT[k];
  else if(kind==='sup')FUND_SHOW_SUP=!FUND_SHOW_SUP;else if(kind==='rate')FUND_SHOW_RATE=!FUND_SHOW_RATE;else if(kind==='notes')FUND_NOTES=!FUND_NOTES;
  try{posRender();}catch(e){}fundPreview();}
function fundExpHTML(){const ops=fundIsOps();const b=(on,js,l,t)=>`<button class="${on?'active':''}" ${t?`title="${esc(t)}"`:''} onclick="${js}">${l}</button>`;
  return `<div class="filters" style="align-items:flex-end;margin:0 0 6px;gap:12px">
    <div class="f"><label>Lines to include</label><span class="lane-toggle wrap" id="fp-lines">${FUND_EXP_LINES.map(([k,l,t])=>b(FUND_EXP.lines===k,`fundExpSet('lines','${k}')`,l,t)).join('')}</span></div>
    <div class="f"><label>Quantity columns</label><span class="lane-toggle wrap">${b(FUND_SHOW.po,"fundPrevTog('show','po')",'PO')}${b(FUND_SHOW.transit,"fundPrevTog('show','transit')",'Transit')}${b(FUND_SHOW.pending,"fundPrevTog('show','pending')",'Pending')}${b(FUND_SHOW.received,"fundPrevTog('show','received')",'Received')}</span></div>
    ${ops?'':`<div class="f"><label>₹ columns</label><span class="lane-toggle wrap">${b(FUND_AMT.po,"fundPrevTog('amt','po')",'PO ₹')}${b(FUND_AMT.transit,"fundPrevTog('amt','transit')",'Transit ₹')}${b(FUND_AMT.pending,"fundPrevTog('amt','pending')",'Pending ₹')}${b(FUND_AMT.received,"fundPrevTog('amt','received')",'Received ₹')}</span></div>
    <div class="f"><label>Also show</label><span class="lane-toggle wrap">${b(FUND_SHOW_SUP,"fundPrevTog('sup')",'Supplier')}${b(FUND_SHOW_RATE,"fundPrevTog('rate')",'Rate')}${b(FUND_NOTES,"fundPrevTog('notes')",'Notes column')}</span></div>`}
    <div class="f"><label>Excel</label><span class="lane-toggle">${b(FUND_EXP.byprod,"fundExpSet('byprod',"+(!FUND_EXP.byprod)+")",FUND_EXP.byprod?'✓ By-product sheet':'+ By-product sheet','adds a sheet with one row per product, all POs added up')}</span></div></div>
    <div class="small" style="margin-bottom:6px"><b>${FUND_EXP_N.lines}</b> line(s) in the download${FUND_EXP_N.hidden?` · <span style="color:var(--non)">${FUND_EXP_N.hidden} line(s) left out</span> (${esc(fundExpLabel().toLowerCase())})`:''}${FUND_EXP_N.pos?` · ${FUND_EXP_N.pos} PO(s) with nothing to show left out`:''}</div>`;}
function fundByProduct(rows){const m=new Map();
  rows.forEach(r=>r.lines.forEach(l=>{let o=m.get(l.code);if(!o){o={name:l.name,code:l.code,cat:l.cat||'',unit:l.unit||'nos',ord:0,transit:0,pending:0,rec:0,vPending:0,vTransit:0,pos:new Set()};m.set(l.code,o);}
    o.ord+=+l.ord||0;o.transit+=+l.transit||0;o.pending+=+l.pending||0;o.rec+=+l.rec||0;o.vPending+=+l.vPending||0;o.vTransit+=+l.vTransit||0;o.pos.add(r.no+(FUND_SHOW_SUP?' ('+r.supplier+')':''));}));
  return [...m.values()].sort((a,b)=>b.pending-a.pending||a.name.localeCompare(b.name));}""")
rep("  document.getElementById('fp-order').innerHTML=fundOrderHTML();\n  document.getElementById('fp-body').innerHTML=",
    "  document.getElementById('fp-order').innerHTML=fundExpHTML()+'<div>'+fundOrderHTML()+'</div>';   // [V1.1.12 R103]\n  document.getElementById('fp-body').innerHTML=(rows.length?'':`<div class=\"empty\">No lines match \"${esc(fundExpLabel())}\" — pick another option above.</div>`)+")
rep("""    doc.text('Open POs · '+new Date().toLocaleDateString('en-GB')+' · ordered by '+(FUND_ORDER.filter(Boolean).join(' → ')||'—')+(FUND_DIR<0?' (desc)':' (asc)'),12,19.5);""",
    """    doc.text('Open POs · '+new Date().toLocaleDateString('en-GB')+' · ordered by '+(FUND_ORDER.filter(Boolean).join(' → ')||'—')+(FUND_DIR<0?' (desc)':' (asc)')+(FUND_EXP.lines!=='all'?' · lines: '+fundExpLabel():''),12,19.5);""")
rep("""  const g=[['Vithya Traders — Fund Planning'],['Ordered by',FUND_ORDER.filter(Boolean).join(' → ')],['Generated',new Date().toLocaleString('en-GB')],[]];""",
    """  const g=[['Vithya Traders — Fund Planning'],['Ordered by',FUND_ORDER.filter(Boolean).join(' → ')],['Lines',fundExpLabel()],['Generated',new Date().toLocaleString('en-GB')],[]];""")
rep("""  dlXLSX([{name:'Fund (grouped)',aoa:g},{name:'Fund (full data)',aoa:flat}],'VT_Fund_Planning.xlsx');""",
    """  const sheets=[{name:'Fund (grouped)',aoa:g},{name:'Fund (full data)',aoa:flat}];
  if(FUND_EXP.byprod){const bp=[['Item','Code','Category','UOM','PO Qty','Transit Qty','Received Qty','Pending Qty'].concat(FUND_SHOW_RATE?['Transit Value','Pending Value']:[]).concat(['POs'])];   // [V1.1.12 R103]
    fundByProduct(rows).forEach(o=>bp.push([o.name,o.code,o.cat,o.unit,r3(o.ord),r3(o.transit),r3(o.rec),r3(o.pending)].concat(FUND_SHOW_RATE?[r3(o.vTransit),r3(o.vPending)]:[]).concat([[...o.pos].join(', ')])));
    sheets.push({name:'By product',aoa:bp});}
  dlXLSX(sheets,'VT_Fund_Planning.xlsx');""")
open(F,'w',encoding='utf-8').write(s);print('R103 ok')
