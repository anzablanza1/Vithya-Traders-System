// V1.1.14: R108 (version-aware from V1.1.15) Product data check with the master sheet retired (products 1.5: Supabase only, master columns blank)
const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(process.argv[2]||'VT_Purchase_Intelligence_V1_1.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,url:'https://x.test/',pretendToBeVisual:true,beforeParse(w){w.__al=[];w.alert=m=>w.__al.push(String(m));w.confirm=()=>true;w.prompt=()=>'x';w.__xl=[];}});
const w=dom.window;setTimeout(async()=>{const ev=c=>w.eval(c);const out=[];const ok=(n,v)=>{out.push([n,!!v]);console.log((v?'PASS ':'FAIL ')+n);};const wait=ms=>new Promise(r=>setTimeout(r,ms));
 ev(`liveSync=async()=>{};document.getElementById('btn-ops').click();VT_LIVE.url='';vtApiPost=async b=>({ok:true});dlXLSX=(sh,f)=>__xl.push({sh,f});
  applyLiveData({products:[
    {code:'SLV1',name:'20*27*22 MM CNC SLEEVE SS AH',gstCode:'SLV1',nonCode:'SLV1/',gstPrice:16,nonPrice:14.4,gstMrp:29.33,nonMrp:31.8,gstSp:24.34,nonSp:22.26,unit:'nos',gstPct:18,source:'Supabase',
      hsn:'8413',stockW:1282,stockWo:33,lastBuy:'2026-08-03',mName:'',mMrpG:'',mMrpN:'',mCostG:'',mCostN:'',check:'',vasyUpd:'2026-11-20',costSrc:'Vasy bill',subcategory:'SS SLEEVE'},
    {code:'BG04VTF',name:'V4 BEARING TUFLON',gstCode:'BG04VTF',nonCode:'BG04VTF/',gstPrice:'',nonPrice:'',gstMrp:70,nonMrp:'',gstSp:58.1,nonSp:'',source:'Supabase',hsn:'8483',stockW:12,stockWo:3,lastBuy:'',check:'no purchase bill',costSrc:''},
    {code:'NEWV1',name:'BRAND NEW IN VASY',gstCode:'NEWV1',gstMrp:'',gstSp:'',source:'Supabase',check:'no purchase bill; no MRP in Vasy',costSrc:''},
    {code:'GONE9',name:'ONLY IN OLD SKU LIST',gstCode:'GONE9',source:'Supabase',check:'not in Vasy',costSrc:''}],
   productSync:{at:new Date().toISOString(),count:4,source:'Supabase only (products 1.5 (V1.1.14))'},requests:[],tracking:[],poMeta:[],shipments:[],shipAllocs:[],bills:[],billLines:[]});
  VT_MODE='mgmt';acApply();`);
 ok('version chip V1.1.14 or later',/V1\.1\.(1[4-9]|[2-9]\d) · Vaigai/.test(ev(`document.querySelector('.nav-ver').textContent`)));
 ok('no master values → pckHasMaster() false',ev(`pckHasMaster()`)===false);
 ev(`navGo('analyse','prodcheck')`);await wait(10);const pc=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('summary: from Vasy · 1 not in Vasy · 2 never bought',/4 products from Vasy \(Supabase\) · 1 not in Vasy · 2 never bought since Apr 2024/.test(pc));
 ok('says the master sheet is no longer used + R109 note',/old master sheet is no longer used/.test(pc)&&/R109/.test(pc));
 ok('no master wording in counts, no Source filter',!/only in the master sheet/.test(pc)&&!ev(`[...document.querySelectorAll('#pos-list label')].some(l=>l.textContent==='Source')`));
 ok('no warning (Supabase only, synced today) — from V1.1.15 only the "still has the old codes" note',!/⚠ The/.test(pc.replace(/⚠ The product list still has the old codes[^.]*\./,'')));
 ok('tiles: no purchase bill (info), no MRP in Vasy, not in Vasy',/no purchase bill2/.test(pc)&&/no MRP in Vasy1/.test(pc)&&/not in Vasy1/.test(pc));
 const body=ev(`document.getElementById('pck-body').textContent`).replace(/\s+/g,' ').replace(/₹\s?/g,'');
 ok('selling shown beside MRP (sell 24.34 / 22.26)',/sell 24\.34/.test(body)&&/sell 22\.26/.test(body));
 ok('no "master" lines in the table',!/master/i.test(body));
 ok('"Any difference" = warnings only (NEWV1 + GONE9, not BG04VTF which only has no bill)',(()=>{ev(`pckSet('flag','__any')`);const t=ev(`document.getElementById('pck-body').textContent`);return /BRAND NEW/.test(t)&&/OLD SKU/.test(t)&&!/TUFLON/.test(t);})());
 ok('⚠ chip only for real warnings',ev(`prodCheckChip('BG04VTF')`)===''&&/⚠ 1/.test(ev(`prodCheckChip('NEWV1')`))&&/needs a look/.test(ev(`prodCheckChip('NEWV1')`)));
 ev(`pckSet('flag','');pckExcel()`);const x=ev(`JSON.stringify(__xl.slice(-1)[0])`);
 ok('Excel: no master columns, has Selling + Sub-category',!/master/i.test(x)&&/"Selling w"/.test(x)&&/"Sub-category"/.test(x)&&/SS SLEEVE/.test(x));
 // last sync could not read Supabase → red warning
 ev(`PROD_SYNC={at:new Date().toISOString(),count:4,source:'NOT synced 04 Dec 05:00 — Supabase could not be read (products 1.5 (V1.1.14))'};posRender()`);
 ok('Supabase-down sync → warning names it',/last product sync could not read Supabase/.test(ev(`document.getElementById('pos-list').textContent`)));
 // an older sync (master values filled) still shows the master view + asks to deploy 1.5
 ev(`PROD_SYNC={at:new Date().toISOString(),source:'Supabase + master (products 1.4 (V1.1.13))'};const p=PRODUCTS.get('SLV1');p.mName='OLD NAME';p.mMrpG=27;p.src='Supabase+Master';posRender()`);
 const pc2=ev(`document.getElementById('pos-list').textContent`).replace(/\s+/g,' ');
 ok('older sync: master counts + Source filter + "deploy products 1.5" warning',/in Vasy and master/.test(pc2)&&/deploy products (1\.5|2\.0)/.test(pc2)&&ev(`[...document.querySelectorAll('#pos-list label')].some(l=>l.textContent==='Source')`));
 console.log('errors',errs.slice(0,5));const bad=out.filter(x=>!x[1]).length;console.log(bad?bad+' FAILED':'ALL PASS');process.exit(0);},1500);
