/* ===================== [V1.1.13 R99 · C3 · C4] PO HISTORY — RESULTS, REASONS, SUPPLIER SCORECARD, SHORT PRODUCTS, MONTHLY REVIEW =====================
   Every closed PO is shown with its result (✅ Completed / ⚠ Closed short / ✕ Cancelled), the reason, how much of the ordered
   quantity arrived (fill %), how long it stayed open, whether the goods came by the promised date, and the value never received.
   Tabs: List · Supplier scorecard (C3) · Short products · Monthly review (C4) · Reasons. Every tab downloads to Excel.
   The scorecard (last 12 months of closed POs) also shows as a small chip in Ask by supplier and the PO Builder. */
let HIST2={tab:'list',per:'all',res:'',rsn:'',sup:'',q:'',sort:'closed',month:'',open:new Set()};
function hist2Set(k,v){HIST2[k]=v;if(k==='q'){posRenderKeepFocus();return;}posRender();}
function hist2Toggle(id){if(HIST2.open.has(id))HIST2.open.delete(id);else HIST2.open.add(id);posRender();}
const HIST_PERIODS=[['all','All time'],['30','Last 30 days'],['90','Last 3 months'],['month','This month'],['lastmonth','Last month'],['fy','This financial year']];
function histPeriodRange(per){const T=t8();per=per||HIST2.per;
  if(per==='30')return [d8add(T,-30),T];if(per==='90')return [d8add(T,-90),T];if(per==='365')return [d8add(T,-365),T];
  if(per==='month')return [T.slice(0,8)+'01',T];
  if(per==='lastmonth'){const first=T.slice(0,8)+'01';const end=d8add(first,-1);return [end.slice(0,8)+'01',end];}
  if(per==='fy'){const y=+T.slice(0,4),m=+T.slice(5,7);return [(m>=4?y:y-1)+'-04-01',T];}
  return ['',''];}
function histFacts(p){
  const ci=poCloseInfo(p);let ord=0,recv=0,canc=0,exc=0,vOrd=0,vRecv=0,vNot=0;const lines=[];
  poUnitLines(p).forEach(u=>{const f=lineFunnel(u.doc,u.di);const q=+u.l.qty||0,pr=+u.l.price||0,miss=Math.max(0,q-f.received);
    ord+=q;recv+=f.received;canc+=f.cancelled;exc+=f.excess;vOrd+=q*pr;vRecv+=Math.min(f.received,q)*pr;vNot+=miss*pr;
    lines.push({c:v11Canon(u.l.code),n:prodName(u.l.code,u.l.name),q,recv:f.received,canc:f.cancelled,exc:f.excess,miss,pr});});
  let first='',last='';try{lotMigrate(p);}catch(e){}
  (poIsSplit(p)?poChildren(p):[p]).forEach(u=>(u.lots||[]).forEach(L=>{const r=dOnly(L.receivedAt);if(!r)return;if(!first||r<first)first=r;if(!last||r>last)last=r;}));
  const sent=dOnly(p.sentAt)||dOnly(p.createdAt),prom=dOnly(p.promised)||dOnly(p.expected),closed=dOnly(p.closedAt);
  const lead=(sent&&first)?daysBetween(sent,first):null,late=(prom&&last)?histDays(prom,last):null;   // late can be negative (early)
  return {p,no:fuNo(p),sup:p.supplier||'—',closed,ci,result:ci.result,reason:ci.result==='complete'?'':(ci.reason||'no reason recorded'),
    ord,recv,canc,exc,fill:ord?Math.min(100,Math.round(recv/ord*100)):0,vOrd,vRecv,vNot,
    daysOpen:(dOnly(p.createdAt)&&closed)?daysBetween(dOnly(p.createdAt),closed):null,first,last,prom,lead,late,onTime:late==null?null:late<=0,lines};}
function histBase(per){const [s,e]=histPeriodRange(per);let L=posClosedDocs().map(histFacts);if(s)L=L.filter(x=>x.closed&&x.closed>=s&&x.closed<=e);return L;}
function histFilter(L){
  if(HIST2.sup)L=L.filter(x=>x.sup===HIST2.sup);
  if(HIST2.res==='late')L=L.filter(x=>x.late!=null&&x.late>0);else if(HIST2.res)L=L.filter(x=>x.result===HIST2.res);
  if(HIST2.rsn)L=L.filter(x=>x.reason===HIST2.rsn);
  if(HIST2.q){const toks=sTokens(HIST2.q);L=L.filter(x=>{const t=x.no+' '+x.p.poId+' '+x.sup+' '+x.reason+' '+x.lines.map(l=>l.n+' '+l.c).join(' ');const c=sCompact(t);return sMatch(c,sRev(c),toks,sWords(t));});}
  const S=HIST2.sort;
  L.sort(S==='fill'?(a,b)=>a.fill-b.fill:S==='late'?(a,b)=>(b.late==null?-1e9:b.late)-(a.late==null?-1e9:a.late):S==='lead'?(a,b)=>(b.lead||0)-(a.lead||0)
    :S==='not'?(a,b)=>b.vNot-a.vNot:S==='sup'?(a,b)=>a.sup.localeCompare(b.sup)||String(b.closed).localeCompare(String(a.closed)):(a,b)=>String(b.closed).localeCompare(String(a.closed)));
  return L;}
function histDays(a,b){const A=vtParseDate(a),B=vtParseDate(b);if(!A||!B)return null;const d=Math.round((B-A)/86400000);return isNaN(d)||Math.abs(d)>3650?null:d;}   // signed (daysBetween drops early dates)
const histAvg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;
const histInr=v=>'₹'+Math.round(+v||0).toLocaleString('en-IN');
/* ---------- C3 · supplier scorecard ---------- */
function supScoreBuild(L){const m=new Map();
  L.forEach(x=>{let s=m.get(x.sup);if(!s){s={sup:x.sup,n:0,ord:0,recv:0,lead:[],late:[],onT:0,onN:0,short:0,cancel:0,complete:0,vOrd:0,vNot:0,rsn:{}};m.set(x.sup,s);}
    s.n++;s.ord+=x.ord;s.recv+=Math.min(x.recv,x.ord);if(x.lead!=null)s.lead.push(x.lead);if(x.late!=null){s.late.push(x.late);s.onN++;if(x.late<=0)s.onT++;}
    s[x.result==='complete'?'complete':x.result==='short'?'short':'cancel']++;s.vOrd+=x.vOrd;s.vNot+=x.vNot;if(x.reason)s.rsn[x.reason]=(s.rsn[x.reason]||0)+1;});
  return [...m.values()].map(s=>Object.assign(s,{fill:s.ord?Math.round(s.recv/s.ord*100):null,onTime:s.onN?Math.round(s.onT/s.onN*100):null,avgLead:histAvg(s.lead),
    avgLate:histAvg(s.late),topRsn:Object.entries(s.rsn).sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+' ('+n+')')[0]||''})).sort((a,b)=>b.n-a.n||a.sup.localeCompare(b.sup));}
let SUPSCORE_MEMO={key:'',m:null};
function supScoreOf(sup){const closed=posClosedDocs();const key=closed.length+'|'+closed.map(p=>p.closedAt||'').join('').length+'|'+t8();
  if(SUPSCORE_MEMO.key!==key){const m=new Map();supScoreBuild(histBase('365')).forEach(s=>m.set(supKey(s.sup),s));SUPSCORE_MEMO={key,m};}
  return SUPSCORE_MEMO.m.get(supKey(sup))||null;}
function supScoreChip(sup){if(typeof VT_MODE!=='undefined'&&VT_MODE==='ops')return '';const s=supScoreOf(sup);if(!s||!s.n)return '';
  const bad=(s.fill!=null&&s.fill<80)||(s.onTime!=null&&s.onTime<60);
  return `<span class="chip ${bad?'':'lite'}" style="font-size:.58rem;${bad?'background:#FBEADB;color:#8A4B12;border-color:#E8B98A':''}" title="From ${s.n} closed PO(s) in the last 12 months: received ${s.fill==null?'—':s.fill+'%'} of the ordered quantity, came on time ${s.onTime==null?'—':s.onTime+'%'} of the time, ${s.avgLead==null?'':s.avgLead+' days on average from PO sent to first arrival, '}${s.short} closed short, ${s.cancel} cancelled. Analyse › PO History › Supplier scorecard.">📊 fill ${s.fill==null?'—':s.fill+'%'} · on time ${s.onTime==null?'—':s.onTime+'%'}</span>`;}
/* ---------- timeline of one closed PO ---------- */
function histTimeline(x){const p=x.p,ev=[];const add=(d,t)=>{if(d)ev.push([dOnly(d),t]);};
  add(p.createdAt,'PO created');add(p.sentAt,'Sent to the supplier');if(x.prom)ev.push([x.prom,'⏰ Promised / expected by']);
  const ids=new Set([p.poId]);(PODOCS||[]).forEach(d=>{if(d&&d.parentPoId===p.poId)ids.add(d.poId);});
  const seenB=new Set();
  (V11.shipments||[]).forEach(s=>{if(s.status==='Cancelled'||!v11ShipPos(s.shipmentId).some(id=>ids.has(id)))return;
    add(s.shipDate,'🚚 Shipped '+(s.shipmentNo||''));add(s.arrivedAt,'📦 Arrived '+(s.shipmentNo||''));
    v11ShipBills(s.shipmentId).forEach(b=>{if(seenB.has(b.billId))return;seenB.add(b.billId);add(b.createdAt||b.readyAt,'🧾 Bill '+(b.billNo||''));if(b.vasyAt)add(b.vasyAt,'✅ Done in Vasy '+(b.billNo||''));});});
  (poIsSplit(p)?poChildren(p):[p]).forEach(u=>(u.lots||[]).forEach(L=>{if(typeof v11Lot==='function'&&v11Lot(L))return;add(L.date,'🚚 Lot '+lotDisplayId(u,L)+' shipped');add(L.receivedAt,'📦 Lot '+lotDisplayId(u,L)+' received');}));
  (p.notes||[]).forEach(n=>{if(n&&n.kind==='call')add(n.date||n.at,'📞 '+(n.text||'call'));if(n&&n.kind==='reopen')add(n.at,'↺ Reopened — '+(n.text||''));if(n&&n.kind==='close')add(n.date||n.at,closeRes(n.result)[0]+(n.reason?' — '+n.reason:''));});
  if(!(p.notes||[]).some(n=>n&&n.kind==='close'))add(p.closedAt,'Closed');
  ev.sort((a,b)=>a[0].localeCompare(b[0]));
  return `<div style="display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:.78rem">${ev.map(([d,t])=>`<span class="mono muted">${esc(d8show(d))}</span><span>${esc(t)}</span>`).join('')}</div>`;}
/* ---------- tabs ---------- */
function histTabs(){const T=[['list','List'],['sup','Supplier scorecard'],['prod','Short products'],['month','Monthly review'],['rsn','Reasons']];
  return `<span class="lane-toggle wrap">${T.map(([k,l])=>`<button class="${HIST2.tab===k?'active':''}" onclick="hist2Set('tab','${k}')">${l}</button>`).join('')}</span>`;}
function posHistory(){
  const money=!(typeof VT_MODE!=='undefined'&&VT_MODE==='ops');
  if(!posClosedDocs().length)return `<div class="card"><div class="empty">No closed POs yet.<br>When a PO is done, press <b>✓ Close PO…</b> — it moves here with its result, reason, dates, shipments and bills.</div></div>`;
  const base=histBase();
  const cnt=k=>base.filter(x=>x.result===k).length,noR=base.filter(x=>x.reason==='no reason recorded').length,late=base.filter(x=>x.late!=null&&x.late>0).length;
  const vNot=base.reduce((a,x)=>a+x.vNot,0);
  const tile=(on,js,n,l,sub,col)=>`<div class="card ovc${on?' on':''}" style="cursor:pointer;${on?'outline:2px solid var(--ink)':''}" onclick="${js}"><div class="ovn" ${col?`style="color:${col}"`:''}>${n}</div><div class="ovl">${l}</div>${sub?`<div class="small muted">${sub}</div>`:''}</div>`;
  const pct=n=>base.length?Math.round(n/base.length*100)+'%':'';
  const tiles=`<div class="ovgrid">
    ${tile(!HIST2.res&&!HIST2.rsn,"HIST2.rsn='';hist2Set('res','')",base.length,'POs closed',esc((HIST_PERIODS.find(x=>x[0]===HIST2.per)||[])[1]||''))}
    ${tile(HIST2.res==='complete',"HIST2.rsn='';hist2Set('res','complete')",cnt('complete'),'✅ Completed',pct(cnt('complete')),'#1E7A46')}
    ${tile(HIST2.res==='short',"HIST2.rsn='';hist2Set('res','short')",cnt('short'),'⚠ Closed short',pct(cnt('short')),'#A4561E')}
    ${tile(HIST2.res==='cancel',"HIST2.rsn='';hist2Set('res','cancel')",cnt('cancel'),'✕ Cancelled',pct(cnt('cancel')),'#B3261E')}
    ${tile(HIST2.res==='late',"HIST2.rsn='';hist2Set('res','late')",late,'Came late','after the promised date','#B3261E')}
    ${tile(HIST2.rsn==='no reason recorded',"HIST2.res='';hist2Set('rsn','no reason recorded')",noR,'No reason recorded','closed before reasons were asked')}
    ${money?`<div class="card ovc" style="cursor:default"><div class="ovn">${histInr(vNot)}</div><div class="ovl">value never received</div><div class="small muted">ordered − received, at PO rate</div></div>`:''}</div>`;
  const sups=[...new Set(base.map(x=>x.sup))].sort();
  const rsns=[...new Set(base.map(x=>x.reason).filter(Boolean))].sort();
  const controls=`<div class="filters" style="align-items:flex-end;margin:10px 0">
    <div class="f"><label>Closed in</label><select class="po-in" onchange="hist2Set('per',this.value)">${HIST_PERIODS.map(([k,l])=>`<option value="${k}"${HIST2.per===k?' selected':''}>${l}</option>`).join('')}</select></div>
    <div class="f"><label>Search</label><input class="po-in" style="width:210px" placeholder="PO / product / supplier / reason" value="${esc(HIST2.q)}" oninput="hist2Set('q',this.value)"></div>
    ${money?`<div class="f"><label>Supplier</label><select class="po-in" onchange="hist2Set('sup',this.value)"><option value="">All</option>${sups.map(s=>`<option${HIST2.sup===s?' selected':''}>${esc(s)}</option>`).join('')}</select></div>`:''}
    <div class="f"><label>Reason</label><select class="po-in" onchange="hist2Set('rsn',this.value)"><option value="">All</option>${rsns.map(s=>`<option${HIST2.rsn===s?' selected':''}>${esc(s)}</option>`).join('')}</select></div>
    ${HIST2.tab==='list'?`<div class="f"><label>Sort</label><select class="po-in" onchange="hist2Set('sort',this.value)">${[['closed','Recently closed'],['fill','Lowest fill %'],['late','Most late'],['lead','Longest lead time'],['not','Most value not received'],['sup','Supplier']].map(o=>`<option value="${o[0]}"${HIST2.sort===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select></div>`:''}
    <span style="flex:1"></span><button class="btn ghost sm" onclick="histExcel()">⬇ Excel</button></div>`;
  const L=histFilter(base.slice());
  const body=HIST2.tab==='sup'?histSupHTML(L,money):HIST2.tab==='prod'?histProdHTML(L,money):HIST2.tab==='month'?histMonthHTML(money):HIST2.tab==='rsn'?histRsnHTML(base):histListHTML(L,money);
  return `<div class="card" style="margin-bottom:12px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><b>PO History</b><span class="small muted">closed POs — what came, what did not, and why</span><span style="flex:1"></span>${histTabs()}</div>
    ${HIST2.tab==='month'?'':tiles}${HIST2.tab==='month'?'':controls}</div>${body}`;}
function histListHTML(L,money){
  if(!L.length)return `<div class="card"><div class="empty">No closed PO matches.</div></div>`;
  const canRe=navOK('buyer');
  return `<div class="small muted" style="margin-bottom:6px">${L.length} closed PO(s)</div>`+L.map(x=>{const id=x.p.poId,open=HIST2.open.has(id);
    return `<div class="card" style="margin-bottom:8px;padding:0;border-left:4px solid ${closeRes(x.result)[1]}">
      <div style="display:flex;gap:8px;align-items:center;padding:9px 12px;cursor:pointer;flex-wrap:wrap" onclick="hist2Toggle('${esc(id)}')">
        <span class="small muted" style="width:12px">${open?'▾':'▸'}</span><b class="mono small">${esc(x.no)}</b>
        ${money?`<b class="small" style="color:var(--gst)">${esc(x.sup)}</b>`:''}${closeChip(x.result)}
        ${x.reason?`<span class="small" style="${x.reason==='no reason recorded'?'color:var(--ink-soft);font-style:italic':''}">${esc(x.reason)}</span>`:''}
        <span style="flex:1"></span>
        <span class="small" title="received of ordered">fill <b>${x.fill}%</b> <span class="muted">(${NUM(x.recv)}/${NUM(x.ord)})</span></span>
        ${x.daysOpen!=null?`<span class="chip lite" style="font-size:.56rem" title="created → closed">open ${x.daysOpen}d</span>`:''}
        ${x.lead!=null?`<span class="chip lite" style="font-size:.56rem" title="sent → first arrival">lead ${x.lead}d</span>`:''}
        ${x.late!=null?`<span class="chip ${x.late>0?'':'lite'}" style="font-size:.56rem;${x.late>0?'background:var(--danger,#D93025);color:#fff;border-color:transparent':''}">${x.late>0?'+'+x.late+'d late':'on time'}</span>`:''}
        ${money&&x.vNot>0.5?`<span class="small" style="color:#A4561E" title="ordered − received, at PO rate">${histInr(x.vNot)} not received</span>`:''}
        <span class="small muted">closed ${esc(d8show(x.closed))}</span></div>
      ${open?`<div style="border-top:1px solid var(--line-2);padding:10px 12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px">
        <div>${poCloseInfoHTML(x.p)}<div style="overflow:auto"><table class="sp-tbl"><thead><tr><th>Product</th><th class="r">Ordered</th><th class="r">Received</th><th class="r">Not received</th><th class="r">Excess</th></tr></thead><tbody>${
          x.lines.map(l=>`<tr><td class="small">${esc(l.n)}<div class="mono small muted">${esc(l.c)}</div></td><td class="r num">${NUM(l.q)}</td><td class="r num">${NUM(l.recv)}</td><td class="r num" style="${l.miss>0?'color:#A4561E;font-weight:700':''}">${l.miss?NUM(l.miss):'—'}</td><td class="r num">${l.exc?NUM(l.exc):'—'}</td></tr>`).join('')}</tbody></table></div></div>
        <div><b class="small">Timeline</b><div style="margin-top:6px">${histTimeline(x)}</div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn ghost sm" onclick="poDetailOpen('${esc(id)}')">Open the PO ›</button>${canRe?`<button class="btn ghost sm" onclick="poReopen('${esc(id)}')">↺ Reopen…</button>`:''}</div></div></div>`:''}</div>`;}).join('');}
function histSupHTML(L,money){const S=supScoreBuild(L);if(!S.length)return `<div class="card"><div class="empty">No closed PO in this period.</div></div>`;
  const c=(v,good,bad,suf)=>v==null?'<span class="muted">—</span>':`<b style="color:${v>=good?'var(--ok)':v<bad?'var(--non)':'#9A6212'}">${v}${suf||''}</b>`;
  return `<div class="card"><div class="small muted" style="margin-bottom:6px">How each supplier did on the POs closed in this period. Fill = received ÷ ordered quantity · On time = last arrival by the promised date · Lead = days from PO sent to first arrival. The same figures for the last 12 months show as 📊 in Ask by supplier and the PO Builder.</div>
    <div style="overflow:auto"><table class="sp-tbl"><thead><tr><th>Supplier</th><th class="r">POs</th><th class="r">Fill</th><th class="r">On time</th><th class="r">Avg lead</th><th class="r">Avg late</th><th class="r">✅</th><th class="r">⚠ short</th><th class="r">✕ cancelled</th>${money?'<th class="r">Ordered ₹</th><th class="r">Not received ₹</th>':''}<th>Top reason</th></tr></thead><tbody>${
    S.map(s=>`<tr><td><a class="linky" onclick="HIST2.sup='${esc(s.sup).replace(/'/g,'&#39;')}';hist2Set('tab','list')">${esc(s.sup)}</a></td><td class="r num">${s.n}</td><td class="r num">${c(s.fill,95,80,'%')}</td><td class="r num">${c(s.onTime,80,60,'%')}</td>
      <td class="r num">${s.avgLead==null?'—':s.avgLead+'d'}</td><td class="r num">${s.avgLate==null?'—':(s.avgLate>0?'+':'')+s.avgLate+'d'}</td><td class="r num">${s.complete}</td><td class="r num">${s.short||'—'}</td><td class="r num">${s.cancel||'—'}</td>
      ${money?`<td class="r num">${histInr(s.vOrd)}</td><td class="r num">${s.vNot>0.5?histInr(s.vNot):'—'}</td>`:''}<td class="small">${esc(s.topRsn)}</td></tr>`).join('')}</tbody></table></div></div>`;}
function histProdRows(L){const m=new Map();
  L.forEach(x=>x.lines.forEach(l=>{if(!(l.miss>0.0005))return;let o=m.get(l.c);if(!o){o={c:l.c,n:l.n,pos:0,miss:0,v:0,sups:new Set(),rsn:{}};m.set(l.c,o);}
    o.pos++;o.miss+=l.miss;o.v+=l.miss*l.pr;o.sups.add(x.sup);if(x.reason)o.rsn[x.reason]=(o.rsn[x.reason]||0)+1;}));
  return [...m.values()].sort((a,b)=>b.pos-a.pos||b.miss-a.miss);}
function histProdHTML(L,money){const R=histProdRows(L);if(!R.length)return `<div class="card"><div class="empty">No product was left short in this period. 👍</div></div>`;
  return `<div class="card"><div class="small muted" style="margin-bottom:6px">Products that did not fully arrive on closed POs (closed short or cancelled), most often first.</div>
    <div style="overflow:auto"><table class="sp-tbl"><thead><tr><th>Product</th><th class="r">POs short</th><th class="r">Qty not received</th>${money?'<th class="r">Value</th><th>Suppliers</th>':''}<th>Reasons</th></tr></thead><tbody>${
    R.slice(0,300).map(o=>`<tr><td class="small">${esc(o.n)}<div class="mono small muted">${esc(o.c)}</div></td><td class="r num"><b>${o.pos}</b></td><td class="r num">${NUM(o.miss)}</td>${money?`<td class="r num">${histInr(o.v)}</td><td class="small">${esc([...o.sups].join(', '))}</td>`:''}<td class="small">${esc(Object.entries(o.rsn).sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+(n>1?' ×'+n:'')).join(' · '))}</td></tr>`).join('')}</tbody></table></div></div>`;}
function histMonths(){return [...new Set(posClosedDocs().map(p=>(dOnly(p.closedAt)||'').slice(0,7)).filter(Boolean))].sort().reverse();}
function histMonthData(m){const L=posClosedDocs().map(histFacts).filter(x=>(x.closed||'').slice(0,7)===m);return L;}
function histMonthHTML(money){const M=histMonths();if(!M.length)return `<div class="card"><div class="empty">No closed POs yet.</div></div>`;
  const m=HIST2.month&&M.includes(HIST2.month)?HIST2.month:M[0];const L=histMonthData(m);const cnt=k=>L.filter(x=>x.result===k).length;
  const mName=new Date(m+'-01T00:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  const shortL=L.filter(x=>x.result!=='complete');const S=supScoreBuild(L);const P=histProdRows(L).slice(0,15);
  const vR=L.reduce((a,x)=>a+x.vRecv,0),vN=L.reduce((a,x)=>a+x.vNot,0),lateN=L.filter(x=>x.late>0).length;
  return `<div class="card" style="margin-bottom:10px"><div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">
      <div class="f"><label>Month</label><select class="po-in" style="min-width:190px" onchange="hist2Set('month',this.value)">${M.map(x=>`<option value="${x}"${x===m?' selected':''}>${new Date(x+'-01T00:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</option>`).join('')}</select></div>
      <b style="font-size:1.05rem">Purchase review — ${esc(mName)}</b><span style="flex:1"></span><button class="btn ghost sm" onclick="histMonthExcel('${m}')">⬇ Excel for ${esc(mName)}</button></div>
    <div class="ovgrid" style="margin-top:10px">
      <div class="card ovc" style="cursor:default"><div class="ovn">${L.length}</div><div class="ovl">POs closed</div></div>
      <div class="card ovc" style="cursor:default"><div class="ovn" style="color:#1E7A46">${cnt('complete')}</div><div class="ovl">✅ Completed</div></div>
      <div class="card ovc" style="cursor:default"><div class="ovn" style="color:#A4561E">${cnt('short')}</div><div class="ovl">⚠ Closed short</div></div>
      <div class="card ovc" style="cursor:default"><div class="ovn" style="color:#B3261E">${cnt('cancel')}</div><div class="ovl">✕ Cancelled</div></div>
      <div class="card ovc" style="cursor:default"><div class="ovn">${lateN}</div><div class="ovl">came late</div></div>
      ${money?`<div class="card ovc" style="cursor:default"><div class="ovn">${histInr(vR)}</div><div class="ovl">value received</div></div><div class="card ovc" style="cursor:default"><div class="ovn" style="color:#A4561E">${histInr(vN)}</div><div class="ovl">value never received</div></div>`:''}</div></div>
    <div class="card" style="margin-bottom:10px"><b class="small">Closed without everything arriving (${shortL.length})</b>${shortL.length?`<div style="overflow:auto;margin-top:6px"><table class="sp-tbl"><thead><tr><th>PO</th>${money?'<th>Supplier</th>':''}<th>Result</th><th>Reason</th><th class="r">Fill</th>${money?'<th class="r">Not received ₹</th>':''}</tr></thead><tbody>${
      shortL.map(x=>`<tr><td class="mono small"><a class="linky" onclick="poDetailOpen('${esc(x.p.poId)}')">${esc(x.no)}</a></td>${money?`<td class="small">${esc(x.sup)}</td>`:''}<td>${closeChip(x.result)}</td><td class="small">${esc(x.reason)}${x.ci&&x.ci.note?` <span class="muted">— ${esc(x.ci.note)}</span>`:''}</td><td class="r num">${x.fill}%</td>${money?`<td class="r num">${histInr(x.vNot)}</td>`:''}</tr>`).join('')}</tbody></table></div>`:'<div class="small" style="color:var(--ok);margin-top:4px">✓ Every PO closed this month was completed.</div>'}</div>
    <div class="card" style="margin-bottom:10px"><b class="small">Suppliers this month</b>${histSupHTML(L,money).replace(/^<div class="card">/,'<div>')}</div>
    <div class="card"><b class="small">Products left short this month</b>${P.length?histProdHTML(L,money).replace(/^<div class="card">/,'<div>'):'<div class="small" style="color:var(--ok);margin-top:4px">✓ None.</div>'}</div>`;}
function histRsnHTML(base){const R={};base.forEach(x=>{if(x.reason)R[x.reason]=(R[x.reason]||[]).concat([x]);});
  const arr=Object.entries(R).sort((a,b)=>b[1].length-a[1].length);
  if(!arr.length)return `<div class="card"><div class="empty">Every PO in this period was completed — no reasons to show.</div></div>`;
  return `<div class="card"><div class="small muted" style="margin-bottom:6px">Why POs were closed without everything arriving. Click a reason to see its POs.</div>
    <div style="max-width:560px">${svgBars(arr.slice(0,10).map(([k,L])=>({label:k,v:L.length})),{w:560,h:150,color:'#A4561E'})}</div>
    <table class="sp-tbl" style="margin-top:8px"><thead><tr><th>Reason</th><th class="r">POs</th><th class="r">⚠ short</th><th class="r">✕ cancelled</th><th class="r">Qty not received</th></tr></thead><tbody>${
    arr.map(([k,L])=>`<tr><td><a class="linky" onclick="HIST2.res='';HIST2.rsn='${esc(k).replace(/'/g,'&#39;')}';hist2Set('tab','list')">${esc(k)}</a></td><td class="r num">${L.length}</td><td class="r num">${L.filter(x=>x.result==='short').length}</td><td class="r num">${L.filter(x=>x.result==='cancel').length}</td><td class="r num">${NUM(L.reduce((a,x)=>a+Math.max(0,x.ord-x.recv),0))}</td></tr>`).join('')}</tbody></table></div>`;}
/* ---------- Excel ---------- */
function histListAoa(L,money){return [['PO','Supplier','Closed','Result','Reason','Note','Linked PO','Ordered qty','Received qty','Fill %','Days open','Lead days (sent → first arrival)','Promised','Last arrival','Days late'].concat(money?['Ordered ₹','Received ₹','Not received ₹']:[]).concat(['Closed by','Steps not done when closed'])]
  .concat(L.map(x=>[x.no,money?x.sup:'',x.closed,closeRes(x.result)[0].replace(/^\S+\s/,''),x.reason,(x.ci&&x.ci.note)||'',(x.ci&&x.ci.link)||'',r3(x.ord),r3(x.recv),x.fill,x.daysOpen==null?'':x.daysOpen,x.lead==null?'':x.lead,x.prom,x.last,x.late==null?'':x.late]
    .concat(money?[Math.round(x.vOrd),Math.round(x.vRecv),Math.round(x.vNot)]:[]).concat([(x.ci&&x.ci.by)||x.p.closedBy||'',((x.ci&&x.ci.steps)||[]).join('; ')])));}
function histSupAoa(L,money){return [['Supplier','POs','Fill %','On time %','Avg lead days','Avg days late','Completed','Closed short','Cancelled'].concat(money?['Ordered ₹','Not received ₹']:[]).concat(['Top reason'])]
  .concat(supScoreBuild(L).map(s=>[s.sup,s.n,s.fill==null?'':s.fill,s.onTime==null?'':s.onTime,s.avgLead==null?'':s.avgLead,s.avgLate==null?'':s.avgLate,s.complete,s.short,s.cancel].concat(money?[Math.round(s.vOrd),Math.round(s.vNot)]:[]).concat([s.topRsn])));}
function histProdAoa(L,money){return [['Product','Code','POs short','Qty not received'].concat(money?['Value','Suppliers']:[]).concat(['Reasons'])]
  .concat(histProdRows(L).map(o=>[o.n,o.c,o.pos,r3(o.miss)].concat(money?[Math.round(o.v),[...o.sups].join(', ')]:[]).concat([Object.keys(o.rsn).join('; ')])));}
function histExcel(){const money=VT_MODE!=='ops';const L=histFilter(histBase().slice());
  dlXLSX([{name:'Closed POs',aoa:histListAoa(L,money)},{name:'Supplier scorecard',aoa:histSupAoa(L,money)},{name:'Short products',aoa:histProdAoa(L,money)}],'VT_PO_History.xlsx');toast(L.length+' closed PO(s) downloaded.');}
function histMonthExcel(m){const money=VT_MODE!=='ops';const L=histMonthData(m);
  dlXLSX([{name:'Closed POs '+m,aoa:histListAoa(L,money)},{name:'Suppliers '+m,aoa:histSupAoa(L,money)},{name:'Short products '+m,aoa:histProdAoa(L,money)}],'VT_Purchase_Review_'+m+'.xlsx');toast('Review for '+m+' downloaded.');}
