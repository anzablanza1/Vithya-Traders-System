// V1.1.15: R110 products 2.0 — Vasy codes only; old codes shown as their Vasy code with "was <old code>"; By product merges them;
//          prices / upload use the Vasy code; Product data check: department, sub-category, Old codes → Vasy list
const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(process.argv[2]||'VT_Purchase_Intelligence_V1_1.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,url:'https://x.test/',pretendToBeVisual:true,beforeParse(w){w.__al=[];w.alert=m=>w.__al.push(String(m));w.confirm=()=>true;w.prompt=()=>'x';w.__xl=[];}});
const w=dom.window;setTimeout(async()=>{const ev=c=>w.eval(c);const out=[];const ok=(n,v)=>{out.push([n,!!v]);console.log((v?'PASS ':'FAIL ')+n);};const wait=ms=>new Promise(r=>setTimeout(r,ms));
 ev(`liveSync=async()=>{};document.getElementById('btn-ops').click();VT_LIVE.url='';vtApiPost=async b=>({ok:true});dlXLSX=(sh,f)=>__xl.push({sh,f});
  const T=t8(),D=n=>d8add(T,n);
  applyLiveData({products:[
    {code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',gstCode:'SLV1',nonCode:'SLV1/',gstPrice:16,nonPrice:14.4,gstMrp:29.33,nonMrp:31.8,gstSp:24.34,nonSp:22.26,unit:'nos',gstPct:18,source:'Vasy',
      hsn:'8413',stockW:5,stockWo:2,lastBuy:'2026-09-05',check:'',costSrc:'Vasy bill',category:'SLEEVE',subcategory:'SS SLEEVE',department:'ROTATING AND STATIONERY PARTS',subcatSrc:'Vasy bill'},
    {code:'BG04VTF',name:'V4 BEARING TUFLON',gstCode:'BG04VTF',nonCode:'BG04VTF/',gstMrp:70,nonMrp:59,gstSp:58.1,nonSp:49,source:'Vasy',check:'no purchase bill; no sub-category',costSrc:'',category:'BEARING',department:'BEARING AND SUPPORTS'}],
   productSync:{at:new Date().toISOString(),count:2,source:'Vasy codes only (products 2.0 (V1.1.15))',oldCodes:[['OLDBG','BG04VTF','V4 BEARING TUFLON'],['GONE9','','ONLY IN OLD LIST']]},
   requests:[],tracking:[],poMeta:[],shipments:[],shipAllocs:[],bills:[],billLines:[]});
  const po=(id,sup,lines,extra)=>Object.assign({poId:id,realNo:id,lane:'g',status:'sent',createdAt:D(-20),sentAt:D(-19),supplier:sup,lines,lots:[],notes:[]},extra||{});
  PODOCS=[po('PO-1','Zeta',[{code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',qty:10,price:16},{code:'OLDBG',name:'V4 BEARING TUFLON',qty:4,price:30}]),
    po('PO-2','Zeta',[{code:'BG04VTF',name:'V4 BEARING TUFLON',qty:6,price:31},{code:'GONE9',name:'ONLY IN OLD LIST',qty:2,price:5}])];
  PODOCS.forEach(lotMirror);VT_MODE='mgmt';acApply();`);
 ok('version chip V1.1.15',/V1\.1\.15 · Vaigai/.test(ev(`document.querySelector('.nav-ver').textContent`)));
 ok('PRODUCTS holds only the 2 Vasy codes; has(old)=false; forEach sees 2',ev(`PRODUCTS.size===2&&!PRODUCTS.has('OLDBG')&&(()=>{let n=0;PRODUCTS.forEach(()=>n++);return n;})()===2`));
 ok('get(old code) → the Vasy product (also with "/")',ev(`PRODUCTS.get('OLDBG').gstMrp===70&&PRODUCTS.get('OLDBG/').name==='V4 BEARING TUFLON'&&PRODUCTS.get('GONE9')===undefined`));
 ok('department / sub-category loaded',ev(`PRODUCTS.get('SLV1').department==='ROTATING AND STATIONERY PARTS'&&PRODUCTS.get('SLV1').subcatSrc==='Vasy bill'`));
 const h1=ev(`codeHTML('OLDBG','g')`),h2=ev(`codeHTML('OLDBG/')`),h3=ev(`codeHTML('GONE9','g')`),h4=ev(`codeHTML('SLV1','n')`);
 ok('codeHTML: OLDBG → BG04VTF "was OLDBG"',/^BG04VTF <span[^>]*>was OLDBG<\/span>$/.test(h1));
 ok('codeHTML: OLDBG/ → BG04VTF/ "was OLDBG/"',/^BG04VTF\/ <span[^>]*>was OLDBG\/<\/span>$/.test(h2));
 ok('codeHTML: GONE9 → "not in Vasy" tag; SLV1 plain',/^GONE9 <span[^>]*>not in Vasy<\/span>$/.test(h3)&&h4==='SLV1/');
 ok('prices + upload use the Vasy code (prodPriceCode / prodUpCode)',ev(`prodPriceCode('OLDBG','x')==='BG04VTF'&&prodUpCode('OLDBG','x','n')==='BG04VTF/'&&prodUpCode('OLDBG','x','g')==='BG04VTF'&&prodUpCode('SLV1','x','n')==='SLV1/'`));
 const rows=JSON.parse(ev(`JSON.stringify(posProductRows(PODOCS).map(r=>({c:r.canon,n:r.name,o:r.ordered,w:[...(r.was||[])]})))`));
 const bg=rows.find(r=>r.c==='BG04VTF');console.log('   By product:',JSON.stringify(rows));
 ok('By product: OLDBG merged into BG04VTF (4 + 6 = 10, was OLDBG), 3 rows',rows.length===3&&bg&&bg.o===10&&bg.w.join()==='OLDBG'&&!rows.some(r=>r.c==='OLDBG'));
 ev(`navGo('track','product')`);await wait(10);const bp=ev(`document.getElementById('pos-list').textContent`);
 ok('By product screen shows "was OLDBG"',/BG04VTF was OLDBG/.test(bp.replace(/\s+/g,' ')));
 ev(`poDetailOpen&&poDetailOpen('PO-1')`);await wait(10);const pd=ev(`document.body.textContent`).replace(/\s+/g,' ');
 ok('PO window line shows the Vasy code + was OLDBG',/BG04VTF was OLDBG/.test(pd));
 ev(`navGo('analyse','prodcheck')`);await wait(10);const pc=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('summary: Vasy codes only · 1 never bought · 1 without a sub-category',/2 products — Vasy codes only · 1 never bought since Apr 2024 \(no cost\) · 1 without a sub-category/.test(pc));
 ok('banner: 2 old codes, 1 with the same product in Vasy',/2 old code\(s\) from the old master sheet are not products any more — 1 of them have the same product in Vasy/.test(pc));
 ok('tiles: no sub-category + Old codes → Vasy',/no sub-category1/.test(pc)&&/Old codes → Vasy2/.test(pc));
 ok('no warning on a products 2.0 sync',!/⚠ The/.test(pc));
 ok('row shows department › category › sub-category (source)',/ROTATING AND STATIONERY PARTS › SLEEVE › SS SLEEVE \(Vasy bill\)/.test(ev(`document.getElementById('pck-body').textContent`).replace(/\s+/g,' ')));
 ev(`pckSet('flag','__old')`);const ol=ev(`document.getElementById('pck-body').textContent`).replace(/\s+/g,' ');
 ok('Old codes list: OLDBG → BG04VTF (1 PO line), GONE9 not in Vasy (1)',/OLDBG ?V4 BEARING TUFLON ?BG04VTF ?V4 BEARING TUFLON ?1/.test(ol)&&/GONE9 ?ONLY IN OLD LIST ?not in Vasy ?1/.test(ol));
 ev(`pckExcel()`);const x=ev(`JSON.stringify(__xl.slice(-1)[0])`);
 ok('Old codes Excel',/VT_Old_Codes_to_Vasy/.test(x)&&/"OLDBG","V4 BEARING TUFLON","BG04VTF"/.test(x));
 ev(`pckSet('flag','');pckExcel()`);const x2=ev(`JSON.stringify(__xl.slice(-1)[0])`);
 ok('Product Excel has Department + Sub-category from',/"Department"/.test(x2)&&/"Sub-category from"/.test(x2)&&/"Vasy bill"/.test(x2));
 // an older sync (products 1.5: old codes still products, no oldCodes) → warning
 ev(`PROD_SYNC={at:new Date().toISOString(),source:'Supabase only (products 1.5 (V1.1.14))'};prodAttachOldMap();PRODUCTS.forEach(p=>p.src='Supabase');posRender()`);
 ok('older sync → "deploy products 2.0" warning, no old-code tile',/still has the old codes/.test(ev(`document.getElementById('pos-list').textContent`))&&OLDMAP_SIZE());
 function OLDMAP_SIZE(){return ev(`OLDMAP.size`)===0;}
 console.log('errors',errs.slice(0,5));const bad=out.filter(x=>!x[1]).length;console.log(bad?bad+' FAILED':'ALL PASS');process.exit(0);},1500);
