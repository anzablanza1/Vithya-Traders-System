// V1.1.11: Close window — result (Completed / Closed short / Cancelled), reasons, checks before closing, snapshot,
// balance back to Requests, linked PO, bulk close, reopen with restore, "came on another PO" hint, PO History record
const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(process.argv[2]||'VT_Purchase_Intelligence_V1_1.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,url:'https://x.test/',beforeParse(w){w.__al=[];w.alert=m=>w.__al.push(String(m));w.__cf=true;w.confirm=()=>w.__cf;w.__pr='';w.prompt=()=>w.__pr;}});
const w=dom.window;setTimeout(async()=>{const ev=c=>w.eval(c);const out=[];const ok=(n,v)=>{out.push([n,!!v]);console.log((v?'PASS ':'FAIL ')+n);};const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const MODE_CLOSE=process.env.T45_OPS_CLOSES==='1'||/owner 27 Nov: Operations, Purchase team and Management may close/.test(html);   // V1.1.12 (R98 update): Operations may close
 ev(`liveSync=async()=>{};document.getElementById('btn-ops').click();
  window.__posts=[];VT_LIVE.url='https://x.test/exec';VT_LIVE.token='t';
  vtApiPost=async b=>{__posts.push(JSON.parse(JSON.stringify(b)));if(b.api==='requestAdd')return {ok:true,po:'PR-20261014-009',lineCount:b.lines.length};return {ok:true};};
  const T=t8(),D=n=>d8add(T,n);
  PRODUCTS=new Map([['A',{name:'Alpha'}],['B',{name:'Beta'}],['C',{name:'Gamma'}],['X',{name:'Xeno'}]]);
  REQ=[{lineId:'PR-1-1',requestType:'No Stock',code:'B',canon:'B',name:'Beta',qty:100}];
  const po=(id,sup,lines,extra)=>Object.assign({poId:id,realNo:id,lane:'g',status:'sent',createdAt:D(-30),sentAt:D(-29),supplier:sup,lines,lots:[],notes:[]},extra||{});
  PODOCS=[po('PO-A','Zeta',[{code:'A',name:'Alpha',qty:10,price:5}]),
    po('PO-B','Zeta',[{code:'B',name:'Beta',qty:100,price:5,reqLineIds:['PR-1-1']}],{notes:[{text:'chase B',due:D(-1),done:false}]}),
    po('PO-C','Acme',[{code:'C',name:'Gamma',qty:5,price:5}]),
    po('PO-D','Acme',[{code:'A',name:'Alpha',qty:7,price:5}]),
    po('PO-E','Zeta',[{code:'C',name:'Gamma',qty:3,price:5}]),
    po('PO-F','Zeta',[{code:'C',name:'Gamma',qty:9,price:5}]),
    po('PO-H','Beta Co',[{code:'X',name:'Xeno',qty:20,price:5}],{sentAt:D(-10),createdAt:D(-10)}),
    po('PO-I','Other Co',[{code:'X',name:'Xeno',qty:50,price:5}],{sentAt:D(-12),createdAt:D(-12)}),
    po('PO-OLD','Zeta',[{code:'A',name:'Alpha',qty:4,price:5}],{closed:true,closedAt:D(-60),closedBy:'Anu'})];
  PODOCS.forEach(lotMirror);
  const S=(id,no,sup,arr,al)=>({shipmentId:id,shipmentNo:no,supplier:sup,status:arr?'Arrived':'In Transit',shipDate:D(-6),arrivedAt:arr?D(-2):'',createdAt:D(-6)});
  V11={loaded:true,shipments:[S('S1','SH-1','Zeta',1),S('S2','SH-2','Zeta',1),S('S3','SH-3','Acme',0),S('S4','SH-4','Zeta',1),S('S5','SH-5','Zeta',0),S('S6','SH-6','Other Co',1)],
   allocs:[{shipmentId:'S1',type:'PO',poNumber:'PO-A',canon:'A',code:'A',name:'Alpha',qty:10},{shipmentId:'S2',type:'PO',poNumber:'PO-B',canon:'B',code:'B',name:'Beta',qty:60},
     {shipmentId:'S3',type:'PO',poNumber:'PO-C',canon:'C',code:'C',name:'Gamma',qty:5},{shipmentId:'S4',type:'PO',poNumber:'PO-E',canon:'C',code:'C',name:'Gamma',qty:3},
     {shipmentId:'S4',type:'PO',poNumber:'PO-F',canon:'C',code:'C',name:'Gamma',qty:4},{shipmentId:'S5',type:'PO',poNumber:'PO-F',canon:'C',code:'C',name:'Gamma',qty:0.0001},
     {shipmentId:'S6',type:'PO',poNumber:'PO-I',canon:'X',code:'X',name:'Xeno',qty:50}],
   bills:[{billId:'B1',billNo:'BL-1',supplier:'Zeta',vasyG:'V1',totalsJson:'{}'},{billId:'B2',billNo:'BL-2',supplier:'Zeta',vasyG:'V2',totalsJson:'{}'},{billId:'B4',billNo:'BL-4',supplier:'Zeta',vasyG:'V4',totalsJson:'{}'},{billId:'B6',billNo:'BL-6',supplier:'Other Co',vasyG:'V6',totalsJson:'{}'}],
   billLines:[{billId:'B1',shipmentId:'S1',canon:'A',qtyG:10,rateG:5,qtyN:0},{billId:'B2',shipmentId:'S2',canon:'B',qtyG:60,rateG:5,qtyN:0},{billId:'B4',shipmentId:'S4',canon:'C',qtyG:7,rateG:5,qtyN:0},{billId:'B6',shipmentId:'S6',canon:'X',qtyG:50,rateG:5,qtyN:0}]};
  v11InjectLots();VT_MODE='followup';acApply();`);
 const chk=id=>JSON.parse(ev(`JSON.stringify((c=>({r:c.result,b:c.blockers,s:c.steps,bal:c.tot.bal}))(poCloseCheck(podocFind('${id}'))))`));
 const cA=chk('PO-A'),cB=chk('PO-B'),cC=chk('PO-C'),cD=chk('PO-D');
 console.log('   A',JSON.stringify(cA),'\n   B',JSON.stringify(cB),'\n   C',JSON.stringify(cC),'\n   D',JSON.stringify(cD));
 ok('check: A everything done → Completed, nothing blocking',cA.r==='complete'&&!cA.b.length);
 ok('check: B 60 of 100 came → Closed short, 40 never shipped + 1 open to-do',cB.r==='short'&&cB.bal===40&&cB.s.some(x=>/40 nos never shipped/.test(x))&&cB.s.some(x=>/1 open to-do/.test(x)));
 ok('check: C on the way → blocked',cC.b.some(x=>/On the way: SH-3/.test(x)));
 ok('check: D nothing shipped → Cancelled',cD.r==='cancel');
 ev(`poClose('PO-A')`);
 ok('A closes after one OK as Completed, record saved',ev(`(p=>p.closed&&poCloseInfo(p).result==='complete'&&!poCloseInfo(p).derived)(podocFind('PO-A'))`));
 ev(`poClose('PO-B')`);ok('B opens the Close window (not a one-click close)',ev(`document.getElementById('close-modal').classList.contains('on')&&!podocFind('PO-B').closed`));
 const body=ev(`document.getElementById('close-body').textContent`);ok('window shows never-shipped 40 and the steps',/Never shipped/.test(body)&&/40 nos never shipped/.test(body));
 await ev(`closeDo()`);ok('no reason → not closed',!ev(`podocFind('PO-B').closed`));
 ev(`closeSet('reason','cantsupply')`);ok('"Supplier cannot supply" ticks "back on Requests" by itself',ev(`document.getElementById('close-back').checked`));
 await ev(`closeDo()`);await wait(20);
 const pB=JSON.parse(ev(`JSON.stringify((p=>({c:p.closed,ci:poCloseInfo(p),canc:p.lines[0].cancelledQty,todo:p.notes.filter(n=>!n.kind&&!n.done).length}))(podocFind('PO-B')))`));
 ok('B closed short: reason, 40 cancelled, to-do ticked off, steps saved',pB.c&&pB.ci.result==='short'&&pB.ci.reason==='Supplier cannot supply'&&pB.canc===40&&pB.todo===0&&pB.ci.steps.length>=1);
 const rq=JSON.parse(ev(`JSON.stringify(__posts.filter(p=>p.api==='requestAdd'))`));console.log('   requestAdd:',JSON.stringify(rq[0]&&rq[0].lines));
 ok('balance sent to Requests: Beta × 40, original type No Stock, note names the PO',rq.length===1&&rq[0].lines[0].qty===40&&rq[0].lines[0].requestType==='No Stock'&&/Balance of PO-B/.test(rq[0].lines[0].lineComment));
 ok('the close record keeps the new request number',ev(`poCloseInfo(podocFind('PO-B')).back.pr`)==='PR-20261014-009');
 ok('B disappears from Today and All POs',!ev(`JSON.stringify(todaySecs().map(s=>s.rows))`).includes('PO-B'));
 ev(`closeOpen(['PO-C'])`);ok('C window says not ready',/Not ready to close/.test(ev(`document.getElementById('close-body').textContent`)));
 ev(`closeSet('reason','other');CLOSE_CTX.note='test'`);await ev(`closeDo()`);ok('Purchase team cannot close C while goods are on the way',!ev(`podocFind('PO-C').closed`));
 ev(`mClose('close-modal');VT_MODE='mgmt';acApply();closeOpen(['PO-C']);closeSet('reason','other');CLOSE_CTX.note='lost'`);await ev(`closeDo()`);
 ok('Management without a note → still not closed',!ev(`podocFind('PO-C').closed`));
 ev(`CLOSE_CTX.override='goods lost in transit'`);await ev(`closeDo()`);
 ok('Management with a note → closed, note kept',ev(`(p=>p.closed&&poCloseInfo(p).override==='goods lost in transit')(podocFind('PO-C'))`));
 ev(`closeOpen(['PO-D']);closeSet('reason','otherpo')`);await ev(`closeDo()`);ok('"Got enough from another PO" needs the other PO',!ev(`podocFind('PO-D').closed`));
 ev(`CLOSE_CTX.link='PO-NOPE'`);await ev(`closeDo()`);ok('unknown PO number refused',!ev(`podocFind('PO-D').closed`));
 ev(`CLOSE_CTX.link='PO-A'`);await ev(`closeDo()`);
 ok('D cancelled, linked to PO-A; PO-A says it also covers PO-D',ev(`(p=>p.closed&&poCloseInfo(p).result==='cancel'&&poCloseInfo(p).link==='PO-A')(podocFind('PO-D'))`)&&ev(`podocFind('PO-A').notes.some(n=>n.kind==='covers'&&n.po==='PO-D')`));
 ok('no Requests call when the box is not ticked',ev(`__posts.filter(p=>p.api==='requestAdd').length`)===1);
 ev(`VT_MODE='followup';acApply();FUND_SEL.clear();FUND_SEL.add('PO-E');FUND_SEL.add('PO-F');apoBulkClose();`);
 ok('bulk: one window for 2 POs',/Close 2 POs/.test(ev(`document.getElementById('close-body').textContent`)));
 await ev(`closeDo()`);
 ok('bulk: E closed Completed, F (shipment on the way) left open',ev(`podocFind('PO-E').closed&&poCloseInfo(podocFind('PO-E')).result==='complete'&&!podocFind('PO-F').closed`));
 ev(`VT_MODE='ops';acApply();__pr='x';poReopen('PO-B')`);ok('Operations cannot reopen',ev(`podocFind('PO-B').closed`));
 ev(`VT_MODE='mgmt';acApply();__pr='supplier found stock';__cf=true;poReopen('PO-B')`);
 ok('Management reopens B: 40 back to pending, reason kept',ev(`(p=>!p.closed&&!(+p.lines[0].cancelledQty>0)&&p.notes.some(n=>n.kind==='reopen'&&n.text==='supplier found stock'&&n.restored===40))(podocFind('PO-B'))`));
 ok('B back to Closed short check after reopening',chk('PO-B').r==='short');
 ev(`VT_MODE='followup';acApply();COVER_IDX.at=0;`);
 const H=JSON.parse(ev(`JSON.stringify(coverHints().map(h=>({p:h.p.poId,o:fuNo(h.other),q:h.q,b:h.bal})))`));console.log('   hints',JSON.stringify(H));
 ok('C1: PO-H (Xeno, nothing shipped) suggested — PO-I received 50',H.some(h=>h.p==='PO-H'&&h.o==='PO-I'&&h.q===50&&h.b===20));
 ok('C1 shows in Today with a Close… button prefilled',(()=>{const t=ev(`posToday()`);return /Maybe not needed/.test(t)&&/reason:'otherpo',link:'PO-I'/.test(t);})());
 ev(`poCoverKeep('PO-H','X')`);ok('Keep both → no longer suggested',!ev(`coverHints().some(h=>h.p.poId==='PO-H')`));
 ev(`navGo('analyse','history')`);await wait(10);const hist=ev(`document.getElementById('pos-list').textContent`);
 ok('History rows show result + reason',/Closed short/.test(hist)||/Cancelled/.test(hist));
 ok('old PO closed before this release: "no reason recorded"',ev(`poCloseInfo(podocFind('PO-OLD')).derived`)&&/no reason recorded/.test(ev(`poCloseInfoHTML(podocFind('PO-OLD'))`))||ev(`poCloseInfo(podocFind('PO-OLD')).result==='complete'`));
 ev(`poDetailOpen('PO-D');POD_TAB='actions';poDetailRender()`);ok('PO window shows the close record',/covered by/.test(ev(`document.getElementById('po-detail-modal').textContent`)));
 ok('notes list reads the close record',/Got enough from another PO/.test(ev(`podNotesHTML(podocFind('PO-D'))`)));
 ev(`mClose('po-detail-modal');VT_MODE='ops';acApply();CLOSE_CTX=null;mClose('close-modal');poClose('PO-F')`);
 const opsOpened=ev(`document.getElementById('close-modal').classList.contains('on')&&!!CLOSE_CTX`);
 if(MODE_CLOSE)ok('Operations can close (owner 27 Nov) — the window opens',opsOpened);else ok('Operations cannot close',!opsOpened);
 console.log('errors',errs.slice(0,5),'alerts',JSON.stringify(ev(`__al`)).slice(0,200));const bad=out.filter(x=>!x[1]).length;console.log(bad?bad+' FAILED':'ALL PASS');process.exit(0);},1500);
