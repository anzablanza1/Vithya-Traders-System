// V1.1.10: closed POs out of every tracking screen (R95) · scope names (R96) · MRP / selling from the Vasy code with the same name (R97)
const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(process.argv[2]||'VT_Purchase_Intelligence_V1_1.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,url:'https://x.test/',beforeParse(w){w.__al=[];w.alert=m=>w.__al.push(String(m));w.confirm=()=>true;}});
const w=dom.window;setTimeout(async()=>{const ev=c=>w.eval(c);const out=[];const ok=(name,v)=>{out.push([name,v]);console.log((v?'PASS ':'FAIL ')+name);};
 ev(`liveSync=async()=>{};document.getElementById('btn-ops').click();VT_LIVE.url='';
  window.__posts=[];vtApiPost=async b=>{__posts.push(b);return {ok:true};};
  const T=t8(),D=n=>d8add(T,n);
  PRODUCTS=new Map([['OLD1',{name:'20*27*22 MM CNC SLEEVE SS AH',gstSp:0,nonSp:0,gstMrp:0,nonMrp:0,nonCode:'OLD1/'}],
    ['VAS1',{name:'20*27*22 MM CNC SLEEVE SS AH',gstSp:24.34,nonSp:22.26,gstMrp:29.33,nonMrp:31.8,gstCode:'VAS1',nonCode:'VAS1/'}],
    ['B',{name:'Beta',gstSp:10,nonSp:10,gstMrp:12,nonMrp:12}],['D1',{name:'Twin name',gstSp:5,gstMrp:6}],['D2',{name:'Twin name',gstSp:7,gstMrp:8}],['D0',{name:'Twin name'}]]);
  PODOCS=[{poId:'PO-1',realNo:'PO-1',lane:'g',status:'sent',createdAt:D(-30),sentAt:D(-29),supplier:'Zeta Ltd',promised:D(-10),lines:[{code:'B',name:'Beta',qty:10,price:5}],
       lots:[{lotId:'L1',lotNo:'1',shippedAt:D(-12),createdAt:D(-12),lines:[{i:0,code:'B',name:'Beta',qty:4}]}],notes:[{text:'call about B',due:D(-1)}]},
    {poId:'PO-2',realNo:'PO-2',lane:'g',status:'sent',createdAt:D(-9),sentAt:D(-8),supplier:'Acme',lines:[{code:'OLD1',name:'20*27*22 MM CNC SLEEVE SS AH',qty:5,price:20},{code:'D0',name:'Twin name',qty:1,price:1}],lots:[]}];
  PODOCS.forEach(lotMirror);
  V11={loaded:true,shipments:[{shipmentId:'S1',shipmentNo:'SH-1',supplier:'Zeta Ltd',status:'In Transit',shipDate:D(-6),expected:D(-2),createdAt:D(0)},
     {shipmentId:'S2',shipmentNo:'SH-2',supplier:'Acme',status:'Arrived',shipDate:D(-4),arrivedAt:D(-1),expected:D(-2),lr:'LR2',createdAt:D(-4)}],
   allocs:[{shipmentId:'S1',type:'PO',poNumber:'PO-1',canon:'B',code:'B',name:'Beta',qty:3},{shipmentId:'S2',type:'PO',poNumber:'PO-2',canon:'OLD1',code:'OLD1',name:'20*27*22 MM CNC SLEEVE SS AH',qty:5}],
   bills:[{billId:'B1',billNo:'BL-1',supplier:'Zeta Ltd',readyAt:D(-1),totalsJson:'{}',createdAt:D(-1)},{billId:'B2',billNo:'BL-2',supplier:'Acme',readyAt:D(-1),totalsJson:'{}',createdAt:D(-1)}],
   billLines:[{billId:'B1',shipmentId:'S1',canon:'B',code:'B',name:'Beta',qtyG:3,rateG:5,qtyN:0,rateN:0,tax:18,mrpG:null,spG:null},
     {billId:'B2',lineId:'x2',shipmentId:'S2',canon:'OLD1',code:'OLD1',name:'20*27*22 MM CNC SLEEVE SS AH',qtyG:5,rateG:20,qtyN:0,rateN:0,tax:18,mrpG:0,spG:null}]};
  try{v11InjectLots();}catch(e){}VT_MODE='mgmt';acApply();`);
 const look=()=>({
   brief:ev(`JSON.stringify(briefBuild().actions)`).includes('PO-1'),
   briefSup:ev(`[...briefBuild().sup.keys()].includes('Zeta Ltd')`),
   today:ev(`JSON.stringify(todaySecs().map(s=>s.rows))`).includes('SH-1')||ev(`JSON.stringify(todaySecs().map(s=>s.rows))`).includes('BL-1'),
   todayPo:ev(`JSON.stringify(todaySecs().map(s=>s.rows))`).includes('PO-1'),
   ask:ev(`askBuild().some(x=>x.sup==='Zeta Ltd'&&(x.ships.length||x.pos.length))`),
   cal:(ev(`posFuCal()`)||'').includes('SH-1'),
   fix:JSON.stringify(ev(`fixBuild().map(x=>x.rows.map(r=>r.ref))`)).includes('SH-1'),
   shipov:(ev(`posShipOverview()`)||'').includes('SH-1'),
   billov:(ev(`posBillOverview()`)||'').includes('BL-1'),
   remind:ev(`posReminders().some(r=>r.p.poId==='PO-1')`),
   board:(ev(`posKanban()`)||'').includes('PO-1'),
   goods:(ev(`posGoodsCheck()`)||'').includes('PO-1')});
 const before=look();
 ev(`podocFind('PO-1').closed=true;podocFind('PO-1').closedAt=t8();if(window.vtClosedReset)vtClosedReset();`);
 const after=look();
 console.log('before close:',JSON.stringify(before));console.log('after close: ',JSON.stringify(after));
 ok('R95 test is real — PO-1 visible in Daily brief / Today / Ask / calendar / fix list / overviews before closing',before.brief&&before.today&&before.ask&&before.cal&&before.fix&&before.shipov&&before.billov&&before.remind);
 ok('R95 after closing: nothing of PO-1 in any tracking screen',Object.values(after).every(v=>!v));
 ev(`navGo('ships','ships')`);await new Promise(r=>setTimeout(r,10));
 ok('Shipments "In progress" hides SH-1',!ev(`document.getElementById('ships-list').textContent`).includes('SH-1'));
 ev(`v11ShipsScope('all')`);ok('Shipments "All incl. done" shows SH-1 with "PO closed"',/SH-1\s*PO closed/.test(ev(`document.getElementById('ships-list').textContent`)));
 ev(`v11ShipsScope('open')`);
 ok('R96 PO scope labels',ev(`document.getElementById('pos-scope').textContent.trim()`)==='⏳ PendingPending + received');
 ok('R96 shipment scope labels',ev(`document.getElementById('ships-scope').textContent.trim()`)==='⏳ In progressAll incl. done');
 // ---------- R97 ----------
 const d=ev(`JSON.stringify(v11DefMS('S2','OLD1','g'))`);console.log('   OLD1 w →',d,'| wo →',ev(`JSON.stringify(v11DefMS('S2','OLD1','n'))`));
 ok('R97 old code gets MRP 29.33 / selling 24.34 from the Vasy code with the same name',d==='{"mrp":29.33,"sp":24.34}');
 ok('R97 two Vasy products with one name → no guessing',ev(`prodTwin('D0','Twin name')`)===null);
 const vr=JSON.parse(ev(`JSON.stringify(v11VasyRows('B2'))`));console.log('   upload row:',JSON.stringify(vr.gRows[0].slice(0,6)),'| problems:',JSON.stringify(vr.bad));
 ok('R97 upload uses the Vasy code + Vasy MRP/selling even though the bill saved 0 / blank',vr.gRows[0][0]==='VAS1'&&vr.gRows[0][4]===29.33&&vr.gRows[0][5]===24.34&&!vr.bad.length);
 ev(`v11BillOpen('B2')`);const body=ev(`document.getElementById('b11-body').textContent`);
 ok('R97 bill view shows ≈ Vasy values and the old-code note',body.includes('≈ 29.33')&&body.includes('≈ 24.34')&&body.includes('old code · Vasy code VAS1')&&body.includes('Vasy has them'));
 ok('R97 no red "Vasy has none" warning when Vasy has it',!body.includes('Vasy has none'));
 ev(`v11BillEdit()`);ok('R97 ✎ Edit fills the saved 0 / blank',ev(`B11.lines[0].mrpG===29.33&&B11.lines[0].spG===24.34`));
 ev(`mClose('bill11-modal')`);
 const fx=JSON.parse(ev(`JSON.stringify(fixBuild().map(x=>({k:x.k,rows:x.rows.map(r=>r.txt)})))`));
 ok('R97 fix list: no "missing MRP" for a line Vasy can fill; old code listed',!(fx.find(x=>x.k==='mrp0').rows.length)&&JSON.stringify(fx.find(x=>x.k==='oldcode').rows).includes('old OLD1 → Vasy VAS1'));
 ok('R97 MI preview row for the old code gets Vasy prices',ev(`(r=>r.mrp===29.33&&r.sp===24.34&&r.vasyCode==='VAS1')(miMkRow(null,{code:'OLD1',name:'x'},0,'g',1,'k',20))`));
 ok('R97 code with its own Vasy price is untouched',ev(`(r=>r.sp===10&&!r.vasyCode)(miMkRow(null,{code:'B',name:'Beta'},0,'g',1,'k',5))`));
 console.log('errors',errs.slice(0,5));const bad=out.filter(x=>!x[1]).length;console.log(bad?bad+' FAILED':'ALL PASS');process.exit(0);},1500);
