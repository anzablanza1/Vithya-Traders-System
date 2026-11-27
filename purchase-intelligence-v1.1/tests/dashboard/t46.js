// V1.1.12: R102 bill Tab order / cursor kept · R103 download lines filter · R104 closed PO marked in shipments & bills ·
//          R105 size search · R106 product data from Supabase with master comparison · R98 who can close / reopen
const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(process.argv[2]||'VT_Purchase_Intelligence_V1_1.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,url:'https://x.test/',pretendToBeVisual:true,beforeParse(w){w.__al=[];w.alert=m=>w.__al.push(String(m));w.confirm=()=>true;w.__pr='why';w.prompt=()=>w.__pr;w.__xl=[];}});
const w=dom.window;setTimeout(async()=>{const ev=c=>w.eval(c);const out=[];const ok=(n,v)=>{out.push([n,!!v]);console.log((v?'PASS ':'FAIL ')+n);};const wait=ms=>new Promise(r=>setTimeout(r,ms));
 ev(`liveSync=async()=>{};document.getElementById('btn-ops').click();VT_LIVE.url='';vtApiPost=async b=>({ok:true});dlXLSX=(sh,f)=>__xl.push({sh,f});
  const T=t8(),D=n=>d8add(T,n);
  applyLiveData({products:[
    {code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',gstCode:'SLV1',nonCode:'SLV1/',gstPrice:16,nonPrice:14.4,gstMrp:29.33,nonMrp:31.8,gstSp:24.34,nonSp:22.26,unit:'nos',gstPct:18,source:'Supabase+Master',
      hsn:'8413',stockW:1282,stockWo:33,lastBuy:'2026-08-03',mName:'20*27*22 CNC SLEEVE OLD',mMrpG:27,mMrpN:'',mCostG:15.9,mCostN:'',check:'name differs; MRP w differs',vasyUpd:'2026-11-20',costSrc:'Vasy bill'},
    {code:'S3040',name:'30*40*31 MM SLEEVE SS',gstCode:'S3040',gstPrice:20,gstMrp:40,gstSp:35,source:'Supabase',check:'not in master',costSrc:'Vasy bill'},
    {code:'B3940',name:'30*39*40 MM DM BUSH LTB4',gstCode:'B3940',gstMrp:50,gstSp:40,source:'Supabase+Master',check:''},
    {code:'T1728',name:'17*28*30(40*5) MM DM T BUSH LTB4',gstCode:'T1728',gstMrp:60,gstSp:50,source:'Supabase+Master',check:''},
    {code:'OLD9',name:'OLD MASTER ITEM',gstMrp:10,source:'Master',check:'not in Vasy'}],
   productSync:{at:new Date().toISOString(),count:5,source:'Supabase + master (products 1.3 (V1.1.12))'},requests:[],tracking:[],poMeta:[],shipments:[],shipAllocs:[],bills:[],billLines:[]});
  const po=(id,sup,lines,extra)=>Object.assign({poId:id,realNo:id,lane:'g',status:'sent',createdAt:D(-20),sentAt:D(-19),supplier:sup,lines,lots:[],notes:[]},extra||{});
  PODOCS=[po('PO-1','Zeta',[{code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',qty:100,price:16},{code:'S3040',name:'30*40*31 MM SLEEVE SS',qty:10,price:20},{code:'B3940',name:'30*39*40 MM DM BUSH LTB4',qty:5,price:30}]),
    po('PO-2','Zeta',[{code:'T1728',name:'17*28*30(40*5) MM DM T BUSH LTB4',qty:8,price:40}]),
    po('PO-3','Zeta',[{code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',qty:30,price:16}])];
  PODOCS.forEach(lotMirror);
  V11={loaded:true,shipments:[{shipmentId:'S1',shipmentNo:'SH-1',supplier:'Zeta',status:'Arrived',shipDate:D(-5),arrivedAt:D(-2)},{shipmentId:'S2',shipmentNo:'SH-2',supplier:'Zeta',status:'In Transit',shipDate:D(-3)}],
   allocs:[{shipmentId:'S1',type:'PO',poNumber:'PO-1',canon:'SLV1',code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',qty:100},{shipmentId:'S1',type:'PO',poNumber:'PO-1',canon:'S3040',code:'S3040',qty:4},
     {shipmentId:'S1',type:'PO',poNumber:'PO-3',canon:'SLV1',code:'SLV1',qty:30},{shipmentId:'S2',type:'PO',poNumber:'PO-2',canon:'T1728',code:'T1728',qty:3}],
   bills:[{billId:'B1',billNo:'BL-1',supplier:'Zeta',totalsJson:'{}',vasyG:'V1'}],
   billLines:[{billId:'B1',lineId:'l1',shipmentId:'S1',canon:'SLV1',code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',qtyG:130,rateG:16,qtyN:0,rateN:0,tax:18,mrpG:29.33,spG:24.34},
     {billId:'B1',lineId:'l2',shipmentId:'S1',canon:'S3040',code:'S3040',name:'30*40*31 MM SLEEVE SS',qtyG:4,rateG:20,qtyN:0,rateN:0,tax:18,mrpG:40,spG:35}]};
  v11InjectLots();VT_MODE='mgmt';acApply();`);
 // ---------- R102 ----------
 ev(`v11BillOpen('B1');v11BillEdit();`);
 const k0=ev(`B11.lines[0].k`),k1=ev(`B11.lines[1].k`);const id=(f,k)=>'b11-'+f+'-'+k;
 const tab=(f,k,shift)=>{const e=ev(`document.getElementById('${id(f,k)}')`);e.focus();e.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Tab',shiftKey:!!shift,bubbles:true,cancelable:true}));return ev(`document.activeElement&&document.activeElement.id`);};
 const seq=[tab('qtyG',k0),tab('rateG',k0),tab('qtyN',k0),tab('rateN',k0)];console.log('   Tab path:',seq.join(' → '));
 ok('R102 Tab: w qty → w rate → wo qty → wo rate → next line w qty',seq.join()===[id('rateG',k0),id('qtyN',k0),id('rateN',k0),id('qtyG',k1)].join());
 ok('R102 Shift+Tab goes back (next line w qty → this line wo rate)',tab('qtyG',k1,true)===id('rateN',k0));
 ok('R102 Enter moves like Tab',(()=>{const e=ev(`document.getElementById('${id('qtyG',k0)}')`);e.focus();e.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return ev(`document.activeElement.id`)===id('rateG',k0);})());
 // typing a w qty that moves the whole line to w (wo lane changes) → the window redraws; the cursor must land in w rate
 ev(`(()=>{const e=document.getElementById('${id('qtyG',k0)}');e.focus();e.value='100';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 ev(`(()=>{const e=document.getElementById('${id('qtyN',k0)}');e.value='30';})();v11BillSet('${k0}','qtyN',30)`);   // the line now has both w and wo
 const lanesBefore=ev(`B11.lines[0].qtyG+'/'+B11.lines[0].qtyN`);
 const after=tab('qtyN',k0);await wait(30);
 ok('R102 lane change redraws but the cursor stays on the next box (wo rate)',after===id('rateN',k0)&&ev(`document.activeElement.id`)===id('rateN',k0));
 ev(`(()=>{const e=document.getElementById('${id('qtyG',k0)}');e.focus();e.value='130';e.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('${id('rateG',k1)}').focus();e.dispatchEvent(new Event('change',{bubbles:true}));})()`);await wait(30);
 ok('R102 click elsewhere after a lane change → cursor stays where you clicked',ev(`document.activeElement&&document.activeElement.id`)===id('rateG',k1));
 console.log('   lanes',lanesBefore,'→',ev(`B11.lines[0].qtyG+'/'+B11.lines[0].qtyN`));
 ev(`mClose('bill11-modal')`);
 // ---------- R103 ----------
 ev(`FUND_SEL.clear();navGo('analyse','fund');fundPreview();`);
 const n0=ev(`fundOrderedRows().reduce((a,r)=>a+r.lines.length,0)`);
 ev(`fundExpSet('lines','pending')`);
 const P=JSON.parse(ev(`JSON.stringify(fundOrderedRows().map(r=>({no:r.no,l:r.lines.map(l=>l.code+':'+l.pending)})))`));console.log('   all lines',n0,'| not shipped yet:',JSON.stringify(P));
 ok('R103 "Not shipped yet" keeps only lines with pending > 0, drops POs with none',P.every(r=>r.l.every(x=>+x.split(':')[1]>0))&&!P.some(r=>r.no==='PO-3'));
 ok('R103 preview says how many lines were left out',/line\(s\) left out/.test(ev(`document.getElementById('fp-order').textContent`)));
 ev(`fundExpSet('lines','transit')`);ok('R103 "On the way" = only PO-2 (shipment in transit)',ev(`fundOrderedRows().map(r=>r.no).join()`)==='PO-2');
 ev(`fundExpSet('lines','pending');fundExport()`);const xl=ev(`JSON.stringify(__xl.slice(-1)[0])`);
 ok('R103 Excel: lines label + By-product sheet, only pending lines',/"Lines","Not shipped yet"/.test(xl)&&/"By product"/.test(xl)&&!/PO-3/.test(xl));
 ev(`fundPrevTog('show','received')`);ok('R103 column switch inside the preview works',ev(`FUND_SHOW.received===false&&!/Received qty/.test(document.getElementById('fp-body').innerHTML)`));
 ev(`fundPrevTog('show','received');fundExpSet('lines','all');mClose('fundprev-modal')`);
 ok('R103 the choice is remembered on this PC',(()=>{ev(`fundExpSet('lines','open')`);const v=ev(`localStorage.getItem('vt_fund_exp')`);ev(`fundExpSet('lines','all');mClose('fundprev-modal')`);return /"open"/.test(v);})());
 // ---------- R104 ----------
 ev(`podocFind('PO-3').closed=true;vtClosedReset();`);
 ok('R104 shipment label marks only the closed PO',ev(`v11ShipLabel('S1')`)==='SH-1 · '+ev(`dOnly(V11.shipments[0].shipDate)`)+' · PO-1, PO-3 (closed)');
 ev(`v11ShipEdit('S1')`);const sv=ev(`document.getElementById('ship11-modal')?document.getElementById('ship11-modal').textContent:document.body.textContent`);
 ok('R104 shipment window: PO-3 shows "closed", PO-1 does not',/PO-3closed/.test(sv.replace(/\s+/g,''))&&!/PO-1closed/.test(sv.replace(/\s+/g,'')));
 try{ev(`mClose('ship11-modal')`);}catch(e){}
 ev(`navGo('bills','bills');v11ShipsScope('all')`);await wait(10);const bl=ev(`document.getElementById('ships-list').textContent`);
 console.log('   bills list:',bl.replace(/\s+/g,' ').slice(0,300));ok('R104 bills list names the closed PO (not all closed → no "PO closed" chip)',/closed: PO-3/.test(bl)&&!/PO closed/.test(bl));
 ev(`v11BillOpen('B1')`);ok('R104 bill window shows PO-3 (closed)',/PO-3 \(closed\)/.test(ev(`document.getElementById('b11-body').textContent`)));ev(`mClose('bill11-modal')`);
 // ---------- R105 ----------
 ev(`navGo('track','product');posSetQ('3040')`);await wait(10);const bp=ev(`posProductRows(PODOCS.filter(p=>p&&!p.parentPoId)).map(r=>r.name).join(' | ')`);console.log('   By product "3040":',bp);
 ok('R105 "3040" → 30*40*31 only (not 30*39*40, not 17*28*30(40*5))',/30\*40\*31/.test(bp)&&!/30\*39\*40/.test(bp)&&!/17\*28/.test(bp));
 ev(`posSetQ('30*40')`);ok('R105 "30*40" → same',ev(`posProductRows(PODOCS.filter(p=>p&&!p.parentPoId)).map(r=>r.name).join()`)==='30*40*31 MM SLEEVE SS');
 ev(`posSetQ('40*5')`);ok('R105 "40*5" still finds 17*28*30(40*5)',/17\*28\*30/.test(ev(`posProductRows(PODOCS.filter(p=>p&&!p.parentPoId)).map(r=>r.name).join()`)));
 ev(`posSetQ('sleeve 20')`);ok('R105 words still work ("sleeve 20")',/20\*27\*22/.test(ev(`posProductRows(PODOCS.filter(p=>p&&!p.parentPoId)).map(r=>r.name).join()`)));
 ev(`posSetQ('')`);
 // ---------- R106 ----------
 ok('R106 product fields from the sheet (stock, last bought, master name, check)',ev(`(p=>p.stockW===1282&&p.lastBuy==='2026-08-03'&&p.mName==='20*27*22 CNC SLEEVE OLD'&&p.costSrc==='Vasy bill')(PRODUCTS.get('SLV1'))`));
 ev(`navGo('analyse','prodcheck')`);await wait(10);const pc=ev(`document.getElementById('pos-list').textContent`);
 ok('R106 Product data check: counts by source, difference tiles, master beside Vasy',/1 only in the master sheet/.test(pc.replace(/\s+/g,' '))&&/Any difference/.test(pc)&&/master 27/.test(pc.replace(/\s+/g,' ').replace(/₹\s?/g,''))&&/name differs/.test(pc));
 ev(`pckSet('flag','__any')`);ok('R106 "Any difference" lists SLV1 and OLD9, not B3940',(t=>/CNC SLEEVE/.test(t)&&/OLD MASTER/.test(t)&&!/30\*39\*40/.test(t))(ev(`document.getElementById('pck-body').textContent`)));
 ev(`pckExcel()`);ok('R106 Excel download',/Product data check/.test(ev(`JSON.stringify(__xl.slice(-1)[0])`)));
 ok('R106 ⚠ next to a mismatched product in By product',/⚠ 2/.test(ev(`prodCheckChip('SLV1')`))&&ev(`prodCheckChip('B3940')`)==='');
 ev(`PROD_SYNC={};[...PRODUCTS.values()].forEach(p=>p.src='Master');posRender()`);ok('R106 warns when the products are not from Supabase',/NOT coming from Supabase/.test(ev(`document.getElementById('pos-list').textContent`)));
 ev(`VT_MODE='ops';acApply();navGo('analyse','prodcheck')`);ok('R106 Operations cannot open it (costs)',!/Product data/.test(ev(`document.getElementById('pos-list').textContent`)));
 // ---------- R98 update ----------
 ev(`VT_MODE='ops';acApply();CLOSE_CTX=null;closeOpen(['PO-2'])`);ok('R98 Operations can open the Close window now',ev(`!!CLOSE_CTX&&document.getElementById('close-modal').classList.contains('on')`));ev(`mClose('close-modal')`);
 ev(`VT_MODE='followup';acApply();poReopen('PO-3')`);ok('R98 Purchase team can reopen',!ev(`podocFind('PO-3').closed`));
 ev(`podocFind('PO-3').closed=true;VT_MODE='ops';acApply();poReopen('PO-3')`);ok('R98 Operations still cannot reopen',ev(`podocFind('PO-3').closed`));
 console.log('errors',errs.slice(0,5));const bad=out.filter(x=>!x[1]).length;console.log(bad?bad+' FAILED':'ALL PASS');process.exit(0);},1500);
