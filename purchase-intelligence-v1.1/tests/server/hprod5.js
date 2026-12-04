// [V1.1.14 R108 · products 1.5] the Google master sheet is NOT read any more — Supabase (Vasy) only.
// Checks: no openById call · Vasy MRP only (no master fallback) · cost = last Vasy bill only · "no purchase bill" info flag ·
// Master columns blank · Settings source · Supabase down → Products tab left unchanged · the old off-switch is ignored.
const vm=require('vm'),fs=require('fs');
let src=fs.readFileSync('harness.js','utf8');
src=src.replace("['Code.js','gc.js','LiveApi.js','ShipmentApi.js','BillApi.js']","['Code.js','gc.js','LiveApi.js','ShipmentApi.js','BillApi.js','ProductsApi.js','RegisterApi.js']");
src=src.split('\n[ctx.v11SelfTest')[0];src=src.replace('getRange(r,c,nr,nc){','getRange(r,c,nr,nc){if(typeof r==="string"){const m=r.match(/([A-Z])(\\d+):([A-Z])(\\d+)/);c=m[1].charCodeAt(0)-64;nc=m[3].charCodeAt(0)-63-c;nr=+m[4]-+m[2]+1;r=+m[2];}');
src=src.replace("getSheetId(){return 1;}","getSheetId(){return 2046213878;},getMaxColumns(){return 40;},insertColumnsAfter(){},clear(){this.data=[];},getDataRange(){const sh=this;return {getValues(){return sh.data.map(r=>r.slice());}};}");
eval(src+`
P.VT_SB_KEY='k';P.V11_PRODUCTS_SB='off';   // the old switch must be IGNORED now
let opened=0;ctx.SpreadsheetApp.openById=()=>{opened++;throw new Error('master sheet must not be opened');};
add('Settings');sheets['Settings'].data=[['Last PO Date','Counter'],['',0],[],['Last product sync','OLD-DATE'],['Products synced',1],[],['Product source','x']];
const sku=[{parent_sku:'BG04VTF',product_name:'V4 BEARING TUFLON',category:'BEARING',sub_category:'V4 BRG',brand:'GENERAL',uom:'NOS',gst_item_code:'BG04VTF',nongst_item_code:'BG04VTF/'},
 {parent_sku:'SLV1',product_name:'20*27*22 MM CNC SLEEVE SS AH',category:'SLEEVE',sub_category:'',brand:'GENERAL',uom:'NOS',gst_item_code:'SLV1',nongst_item_code:'SLV1/'},
 {parent_sku:'GONE9',product_name:'ONLY IN OLD SKU LIST',category:'X',sub_category:'',brand:'',uom:'NOS',gst_item_code:'GONE9',nongst_item_code:null}];
const erp=[{item_code:'BG04VTF',data:JSON.stringify({productName:'V4 BEARING TUFLON',mrp:70,sellingPrice:58.1,taxRate:18,measurement:'NUMBERS',hsnCode:8483,brand:'GEN-VASY',category:'BEARING'})},
 {item_code:'BG04VTF/',data:JSON.stringify({productName:'V4 BEARING TUFLON /',mrp:0,sellingPrice:0,taxRate:0,measurement:'NUMBERS'})},
 {item_code:'SLV1',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH',mrp:29.33,sellingPrice:24.34,taxRate:18,measurement:'NUMBERS'})},
 {item_code:'SLV1/',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH /',mrp:31.8,sellingPrice:22.26,taxRate:0,measurement:'NUMBERS'})},
 {item_code:'NEWV1',data:JSON.stringify({productName:'BRAND NEW IN VASY',mrp:0,sellingPrice:0,taxRate:18,measurement:'NUMBERS',brand:'TEXMO',category:'IMPELLER'})}];
const bills=[{id:2,item_code:'SLV1',bill_date:'03/08/2026',rate:'16',qty:'986',discount_1:'0',discount_2:'0',flat_discount_amount:'0'}];
let down=false;const urls=[];
ctx.UrlFetchApp={fetchAll:reqs=>reqs.map(r=>{const u=r.url;urls.push(u.split('?')[0].split('/').pop());const off=+u.match(/offset=(\\d+)/)[1];
  if(down)return {getResponseCode:()=>503,getContentText:()=>'down'};
  const t=u.includes('sku_master')?sku:u.includes('erp_snapshot')?erp:u.includes('stock_live')?[]:bills;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(off?[]:t)};})};
const n=ctx.syncProducts();
const H=sheets['Products'].data[0];const row=c=>{const r=sheets['Products'].data.find(x=>x[0]===c);const o={};H.forEach((h,i)=>o[h]=r[i]);return o;};
const ok=(l,c)=>console.log((c?'PASS ':'FAIL ')+l);
console.log('synced',n,'| tables read',[...new Set(urls)].join(', '),'| master sheet opened',opened,'times');
ok('switch off ignored — Supabase used, master never opened',n===4&&urls.includes('erp_snapshot')&&opened===0);
const b=row('BG04VTF'),s=row('SLV1'),g=row('GONE9'),v=row('NEWV1');
ok('MRP wo is blank (Vasy 0, no master fallback): '+JSON.stringify(b['NonGST MRP']),b['NonGST MRP']===''&&b['GST MRP']===70);
ok('cost = last Vasy bill (SLV1 w 16) and blank when no bill (BG04VTF): '+s['GST Price']+' / '+JSON.stringify(b['GST Price']),s['GST Price']===16&&b['GST Price']===''&&s['Cost Source']==='Vasy bill'&&b['Cost Source']==='');
ok('Master columns all blank',['BG04VTF','SLV1','GONE9','NEWV1'].every(c=>['Master Name','Master MRP w','Master MRP wo','Master Cost w','Master Cost wo'].every(h=>row(c)[h]==='')));
ok('source = Supabase for every row',['BG04VTF','SLV1','GONE9','NEWV1'].every(c=>row(c)['Source']==='Supabase'));
ok('flags — BG04VTF: '+b['Check'],b['Check']==='no purchase bill');
ok('flags — SLV1 clean: "'+s['Check']+'"',s['Check']==='');
ok('flags — GONE9: '+g['Check'],g['Check']==='not in Vasy');
ok('flags — NEWV1: '+v['Check']+' | brand/category from Vasy: '+v['Brand']+' / '+v['Category'],v['Check']==='no purchase bill; no MRP in Vasy'&&v['Brand']==='TEXMO'&&v['Category']==='IMPELLER');
ok('no master flags anywhere',!sheets['Products'].data.slice(1).some(r=>/master|differs/.test(String(r[25]))));
ok('Settings source: '+sheets['Settings'].data[6][1],sheets['Settings'].data[6][1]==='Supabase only (products 1.5 (V1.1.14))');
const rep=sheets['V1.1 Product Sync Report'].data.map(r=>r.filter(x=>x!==''&&x!=null).join(' | '));
ok('report has no master comparison lines',!rep.some(l=>/Only in master|from the master|Master MRP|Master sheet products/i.test(l)));
console.log(rep.filter(l=>/^(IN VASY|Products written|Source|In Vasy|Not in Vasy|No sub|Cost from|In Vasy, no|Check:)/.test(l)).join('\\n'));
const gp=ctx.getProducts().find(p=>p.code==='SLV1');ok('getProducts still reads the 29 columns (costSrc '+gp.costSrc+', mName "'+gp.mName+'")',gp.costSrc==='Vasy bill'&&gp.mName===''&&gp.gstPrice===16);
// Supabase down → the tab is NOT touched
const before=JSON.stringify(sheets['Products'].data),lastSync=sheets['Settings'].data[3][1];
down=true;const n2=ctx.syncProducts();
ok('Supabase down → Products tab unchanged, returns '+n2,JSON.stringify(sheets['Products'].data)===before&&n2===4&&opened===0);
ok('Supabase down → Last product sync not moved',sheets['Settings'].data[3][1]===lastSync);
ok('Supabase down → Settings says NOT synced: '+sheets['Settings'].data[6][1],/^NOT synced .* Supabase could not be read/.test(sheets['Settings'].data[6][1]));
ok('Supabase down → report says the tab was not changed',sheets['V1.1 Product Sync Report'].data.some(r=>/was NOT changed/.test(r.join(' '))));
ok('Code.js no longer has the master functions',typeof ctx.readMasterByCanon_==='undefined'&&typeof ctx.syncProductsMasterOnly_==='undefined'&&typeof ctx.MASTER_ID==='undefined');
`);
