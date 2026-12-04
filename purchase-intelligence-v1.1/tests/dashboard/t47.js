// V1.1.13: R98 full reason list · R99 PO History (results, reasons, fill, lateness, timeline, filters, Excel, reopen) ·
//          C3 supplier scorecard (+ chips in Ask by supplier and the PO Builder) · C4 monthly review · R100 old-code clean-up list
const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(process.argv[2]||'VT_Purchase_Intelligence_V1_1.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,url:'https://x.test/',beforeParse(w){w.__al=[];w.alert=m=>w.__al.push(String(m));w.confirm=()=>true;w.__pr='found stock';w.prompt=()=>w.__pr;w.__xl=[];}});
const w=dom.window;setTimeout(async()=>{const ev=c=>w.eval(c);const out=[];const ok=(n,v)=>{out.push([n,!!v]);console.log((v?'PASS ':'FAIL ')+n);};const wait=ms=>new Promise(r=>setTimeout(r,ms));
 ev(`liveSync=async()=>{};document.getElementById('btn-ops').click();VT_LIVE.url='';vtApiPost=async b=>({ok:true});dlXLSX=(sh,f)=>__xl.push({sh,f});
  const T=t8(),D=n=>d8add(T,n);
  applyLiveData({products:[{code:'A',name:'Alpha',gstMrp:10,gstSp:9,source:'Supabase+Master',check:''},{code:'B',name:'Beta',gstMrp:10,gstSp:9,source:'Supabase',check:''},
     {code:'OLDX',name:'20*27*22 MM CNC SLEEVE SS AH',source:'Supabase',check:'not in Vasy; old code',vasyCode:'NEWX'},{code:'NEWX',name:'20*27*22 MM CNC SLEEVE SS AH',gstMrp:29.33,gstSp:24.34,source:'Supabase',check:'not in master'}],
   productSync:{at:new Date().toISOString(),count:4,source:'Supabase + master (products 1.4)'},requests:[],tracking:[],poMeta:[],shipments:[],shipAllocs:[],bills:[],billLines:[]});
  const mo=D(0).slice(0,8)+'01', prev=(()=>{const d=new Date(T.slice(0,8)+'01T00:00:00');d.setDate(0);return f11Ymd(d).slice(0,8)+'10';})();
  const L=(date,recv,qty)=>({lotId:'L'+Math.random(),lotNo:'1',date,receivedAt:recv,createdAt:date,lines:[{i:0,qty}]});
  const po=(id,sup,lines,extra)=>Object.assign({poId:id,realNo:id,lane:'g',status:'sent',createdAt:D(-60),sentAt:D(-58),supplier:sup,lines,lots:[],notes:[]},extra||{});
  PODOCS=[
   po('PO-1','Zeta',[{code:'A',name:'Alpha',qty:100,price:10}],{expected:D(-30),closed:true,closedAt:mo,closedBy:'Anu',lots:[L(D(-50),D(-40),100)],notes:[{kind:'close',done:true,at:mo,by:'Anu',date:mo,result:'complete',steps:[],lines:[]}]}),
   po('PO-2','Zeta',[{code:'B',name:'Beta',qty:50,price:20}],{expected:D(-45),closed:true,closedAt:mo,closedBy:'Anu',lots:[L(D(-50),D(-35),30)],
      notes:[{kind:'close',done:true,at:mo,by:'Anu',date:mo,result:'short',reason:'Quality problem / rejected',note:'cracked',steps:['20 nos never shipped (1 product(s))'],lines:[{d:'PO-2',i:0,c:'B',o:50,r:30,t:0,x:20}]}]}),
   po('PO-3','Acme',[{code:'B',name:'Beta',qty:10,price:20}],{closed:true,closedAt:prev,closedBy:'Anu',notes:[{kind:'close',done:true,at:prev,by:'Anu',date:prev,result:'cancel',reason:'Customer cancelled the order',steps:[],lines:[{d:'PO-3',i:0,c:'B',o:10,r:0,t:0,x:10}]}]}),
   po('PO-4','Acme',[{code:'A',name:'Alpha',qty:5,price:10}],{closed:true,closedAt:prev,closedBy:'Anu',lots:[L(D(-50),D(-45),5)]}),
   po('PO-5','Zeta',[{code:'OLDX',name:'20*27*22 MM CNC SLEEVE SS AH',qty:7,price:16}])];
  PODOCS.forEach(lotMirror);PODOCS[1].lines[0].cancelledQty=20;PODOCS[2].lines[0].cancelledQty=10;
  V11={loaded:true,shipments:[],allocs:[],bills:[],billLines:[]};VT_MODE='mgmt';acApply();`);
 // ---------- reasons ----------
 const R=JSON.parse(ev(`JSON.stringify(CLOSE_REASONS.map(r=>r.label))`));console.log('   reasons:',R.length);
 ok('R98 every suggested reason is in the list (16), Other last',R.length===16&&['Quality problem / rejected','Customer cancelled the order','Supplier too late — not needed any more','Wrong item / specification','Bought locally / urgently elsewhere','Stock is enough now','Found a better rate elsewhere','MOQ / pack size not suitable','Got enough from another PO','Supplier cannot supply'].every(x=>R.includes(x))&&R[R.length-1]==='Other');
 ev(`closeOpen(['PO-5'])`);ok('R98 reasons grouped in the Close window',(t=>/Covered another way/.test(t)&&/Supplier side/.test(t)&&/Our side/.test(t))(ev(`document.getElementById('close-reason').innerHTML`)));
 ev(`closeSet('reason','quality')`);ok('R98 "Quality problem" ticks "back on Requests"',ev(`!!document.getElementById('close-back')&&document.getElementById('close-back').checked`));ev(`mClose('close-modal');CLOSE_CTX=null`);
 // ---------- R99 ----------
 const F=JSON.parse(ev(`JSON.stringify(posClosedDocs().map(histFacts).map(x=>({no:x.no,r:x.result,rsn:x.reason,fill:x.fill,late:x.late,lead:x.lead,vNot:x.vNot})))`));console.log('   facts',JSON.stringify(F));
 const f2=F.find(x=>x.no==='PO-2'),f1=F.find(x=>x.no==='PO-1'),f4=F.find(x=>x.no==='PO-4');
 ok('R99 facts: PO-2 short 60%, 10 days late, ₹400 not received; PO-1 complete 10 days early; PO-4 (closed before reasons, all arrived) complete',f2.r==='short'&&f2.fill===60&&f2.late===10&&f2.vNot===400&&f1.r==='complete'&&f1.late===-10&&f4.r==='complete'&&f4.rsn==='');
 ev(`navGo('analyse','history')`);await wait(10);const t1=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('R99 tiles: 4 closed · completed · short · cancelled · no reason · value never received',/4 ?POs closed/.test(t1)&&/1 ?⚠ Closed short/.test(t1)&&/1 ?✕ Cancelled/.test(t1)&&/No reason recorded/.test(t1)&&/value never received/.test(t1));
 ok('R99 list rows show result, reason, fill and lateness',/Quality problem \/ rejected/.test(t1)&&/fill 60%/.test(t1)&&/\+10d late/.test(t1));
 ev(`hist2Set('res','short')`);ok('R99 tile filter: only PO-2',(t=>/PO-2/.test(t)&&!/PO-1 /.test(t)&&!/PO-3/.test(t))(ev(`document.getElementById('pos-list').textContent`)));
 ev(`hist2Set('res','');hist2Set('per','month')`);ok('R99 period "This month" → PO-1, PO-2 only',(t=>/2 ?POs closed/.test(t))(ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ')));
 ev(`hist2Set('per','all');hist2Set('q','beta')`);ok('R99 search by product',(t=>/PO-2/.test(t)&&/PO-3/.test(t)&&!/PO-4/.test(t))(ev(`document.getElementById('pos-list').textContent`)));
 ev(`hist2Set('q','');hist2Toggle('PO-2')`);const ex=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('R99 open a row: close record, product table, timeline, reopen',/cracked/.test(ex)&&/Not received/.test(ex)&&/Timeline/.test(ex)&&/Sent to the supplier/.test(ex)&&/Reopen/.test(ex));
 ev(`histExcel()`);ok('R99 Excel: 3 sheets incl. supplier scorecard',(x=>x.sh.length===3&&/Supplier scorecard/.test(JSON.stringify(x))&&/Quality problem/.test(JSON.stringify(x)))(JSON.parse(ev(`JSON.stringify(__xl.slice(-1)[0])`))));
 // ---------- C3 ----------
 ev(`hist2Set('tab','sup')`);const sc=JSON.parse(ev(`JSON.stringify(supScoreBuild(histBase()).map(s=>({sup:s.sup,n:s.n,fill:s.fill,on:s.onTime,short:s.short})))`));console.log('   scorecard:',JSON.stringify(sc));
 ok('C3 scorecard: Zeta 2 POs, fill 87% (130/150), on time 50%, 1 short',(z=>z&&z.n===2&&z.fill===87&&z.on===50&&z.short===1)(sc.find(s=>s.sup==='Zeta'))&&/Zeta/.test(ev(`document.getElementById('pos-list').textContent`)));
 ok('C3 chip in the PO Builder / Ask by supplier',/fill 87% · on time 50%/.test(ev(`supScoreChip('Zeta')`))&&ev(`supScoreChip('Nobody')`)==='');
 ev(`VT_MODE='ops';acApply()`);ok('C3 chip hidden for Operations',ev(`supScoreChip('Zeta')`)==='');ev(`VT_MODE='mgmt';acApply();navGo('analyse','history')`);
 // ---------- short products / C4 / reasons ----------
 ev(`hist2Set('tab','prod')`);ok('Short products: Beta 2 POs, 30 not received',(r=>r.length===1&&r[0].c==='B'&&r[0].pos===2&&r[0].miss===30)(JSON.parse(ev(`JSON.stringify(histProdRows(histBase()).map(o=>({c:o.c,pos:o.pos,miss:o.miss})))`)))&&/Beta/.test(ev(`document.getElementById('pos-list').textContent`)));
 ev(`hist2Set('tab','month')`);const mr=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('C4 monthly review: this month 2 closed, 1 short with reason, suppliers + products',/Purchase review/.test(mr)&&/2 ?POs closed/.test(mr)&&/Closed without everything arriving \(1\)/.test(mr)&&/cracked/.test(mr));
 const months=JSON.parse(ev(`JSON.stringify(histMonths())`));ev(`hist2Set('month','${months[1]}')`);ok('C4 pick last month → PO-3 cancelled',/Customer cancelled/.test(ev(`document.getElementById('pos-list').textContent`)));
 ev(`histMonthExcel('${months[0]}')`);ok('C4 month Excel',/VT_Purchase_Review_/.test(ev(`__xl.slice(-1)[0].f`)));
 ev(`hist2Set('tab','rsn')`);ok('Reasons tab lists both reasons with counts',(t=>/Quality problem/.test(t)&&/Customer cancelled/.test(t)&&/<svg/.test(ev('document.getElementById("pos-list").innerHTML')))(ev(`document.getElementById('pos-list').textContent`)));
 // ---------- reopen from History ----------
 ev(`hist2Set('tab','list');VT_MODE='followup';acApply();poReopen('PO-2')`);ok('Reopen from History (Purchase team): PO-2 back, 20 expected again',ev(`!podocFind('PO-2').closed&&!(+podocFind('PO-2').lines[0].cancelledQty>0)`));
 // ---------- R100 ----------
 ev(`VT_MODE='mgmt';acApply();navGo('analyse','prodcheck')`);await wait(10);const pc=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('R100 Product data check: "1 old product code(s)" + clean-up tile',/1 old product code/.test(pc)&&/old code/.test(pc));
 ev(`pckSet('flag','old code')`);ok('R100 clean-up list shows OLDX → Vasy code NEWX',/old code — Vasy code NEWX/.test(ev(`document.getElementById('pck-body').textContent`)));
 ev(`pckExcel()`);ok('R100 Excel has the Vasy code column',/"Vasy code \(for an old code\)"/.test(ev(`JSON.stringify(__xl.slice(-1)[0])`))&&/NEWX/.test(ev(`JSON.stringify(__xl.slice(-1)[0])`)));
 ok('R100 the sync\'s Vasy code feeds the price fill (OLDX → NEWX prices)',ev(`(t=>t&&t.code==='NEWX')(prodTwin('OLDX',''))`));
 console.log('errors',errs.slice(0,5));const bad=out.filter(x=>!x[1]).length;console.log(bad?bad+' FAILED':'ALL PASS');process.exit(0);},1500);
