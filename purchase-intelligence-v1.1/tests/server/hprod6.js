// [V1.1.15 R110 · products 2.0] Products tab = Vasy codes only · one-time frozen backup · one-time Old Code Map ·
// sub-category step 1 (Vasy bill → Vasy export → old list) · department · oldCodes in productSync · Supabase down → unchanged.
const vm=require('vm'),fs=require('fs');
let src=fs.readFileSync('harness.js','utf8');
src=src.replace("['Code.js','gc.js','LiveApi.js','ShipmentApi.js','BillApi.js']","['Code.js','gc.js','LiveApi.js','ShipmentApi.js','BillApi.js','ProductsApi.js','RegisterApi.js']");
src=src.split('\n[ctx.v11SelfTest')[0];
src=src.replace('getRange(r,c,nr,nc){','getRange(r,c,nr,nc){if(typeof r==="string"){const m=r.match(/([A-Z])(\\d+):([A-Z])(\\d+)/);c=m[1].charCodeAt(0)-64;nc=m[3].charCodeAt(0)-63-c;nr=+m[4]-+m[2]+1;r=+m[2];}');
src=src.replace("getSheetId(){return 1;}","getSheetId(){return 7;},getMaxColumns(){return 40;},insertColumnsAfter(){},clear(){this.data=[];},getDataRange(){const sh=this;return {getValues(){return sh.data.map(r=>r.slice());}};},copyTo(){const n=mkSheet('Copy of '+name);n.data=this.data.map(r=>r.slice());n.setName=function(x){n.name=x;sheets[x]=n;return n;};return n;}");
src=src.replace("clearContent(){return rg;}","clearContent(){for(let i=0;i<nr;i++){const row=sh.data[r-1+i];if(row)for(let j=0;j<nc;j++)row[c-1+j]='';}return rg;}");
src=src.replace("getSpreadsheetTimeZone:()=>'Asia/Kolkata'}","getSpreadsheetTimeZone:()=>'Asia/Kolkata',deleteSheet(s){delete sheets[s.name];}}");
eval(src+`
P.VT_SB_KEY='k';
add('Settings');sheets['Settings'].data=[['Last PO Date','Counter'],['',0],[],['Last product sync','OLD-DATE'],['Products synced',1],[],['Product source','x']];
add('Products');sheets['Products'].data=[['Canonical Code','Product Name'],['OLDBG','V4 BEARING TUFLON'],['BG04VTF','V4 BEARING TUFLON'],['GONE9','ONLY IN OLD LIST']];
const sku=[{parent_sku:'BG04VTF',product_name:'V4 BEARING TUFLON',sub_category:'V4 BRG',gst_item_code:'BG04VTF',nongst_item_code:'BG04VTF/'},
 {parent_sku:'OLDBG',product_name:'V4 BEARING TUFLON /',sub_category:'OLD SUB',gst_item_code:'OLDBG',nongst_item_code:'OLDBG/'},
 {parent_sku:'SLV1',product_name:'20*27*22 MM CNC SLEEVE SS AH',sub_category:'OLD SLEEVE SUB',gst_item_code:'SLV1',nongst_item_code:'SLV1/'},
 {parent_sku:'GONE9',product_name:'ONLY IN OLD LIST',sub_category:'X',gst_item_code:'GONE9',nongst_item_code:null}];
const erp=[{item_code:'BG04VTF',data:JSON.stringify({productName:'V4 BEARING TUFLON',mrp:70,sellingPrice:58.1,taxRate:18,measurement:'NUMBERS',hsnCode:8483,brand:'GENERAL',category:'BEARING',department:'BEARING AND SUPPORTS'})},
 {item_code:'BG04VTF/',data:JSON.stringify({productName:'V4 BEARING TUFLON /',mrp:0,sellingPrice:0,taxRate:0,measurement:'NUMBERS'})},
 {item_code:'SLV1',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH',mrp:29.33,sellingPrice:24.34,taxRate:18,measurement:'NUMBERS',brand:'GENERAL',category:'SLEEVE',department:'ROTATING AND STATIONERY PARTS'})},
 {item_code:'SLV1/',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH /',mrp:31.8,sellingPrice:22.26,taxRate:0,measurement:'NUMBERS'})},
 {item_code:'NEWV1/',data:JSON.stringify({productName:'BRAND NEW WO ONLY /',mrp:0,sellingPrice:0,taxRate:0,measurement:'NUMBERS',brand:'TEXMO',category:'IMPELLER',department:'ROTATING AND STATIONERY PARTS'})},
 {item_code:'EXP1',data:JSON.stringify({productName:'ONLY EXPORT SUB',mrp:10,sellingPrice:9,taxRate:18,measurement:'KILOGRAMS',category:'X'})}];
const bills=[{id:2,item_code:'SLV1',bill_date:'03/08/2026',rate:'16',qty:'10',discount_1:'0',discount_2:'0',flat_discount_amount:'0',department:'ROTATING AND STATIONERY PARTS',category:'SLEEVE',sub_category:'OLD BILL SUB'},
 {id:9,item_code:'SLV1/',bill_date:'05/09/2026',rate:'14.4',qty:'5',discount_1:'0',discount_2:'0',flat_discount_amount:'0',sub_category:'SS SLEEVE'},
 {id:11,item_code:'SLV1',bill_date:'05/09/2026',rate:'15',qty:'5',discount_1:'0',discount_2:'0',flat_discount_amount:'0',sub_category:'-'}];
const pexp=[{item_code:'EXP1',sub_category:'FROM EXPORT',loaded_at:'2026-10-10'}];
let down=false,skuDown=false;const urls=[];
ctx.UrlFetchApp={fetchAll:reqs=>reqs.map(r=>{const u=r.url;const t0=u.split('?')[0].split('/').pop();urls.push(t0);const off=+u.match(/offset=(\\d+)/)[1];
  if(down||(skuDown&&t0==='sku_master'))return {getResponseCode:()=>503,getContentText:()=>'down'};
  const t=t0==='sku_master'?sku:t0==='erp_snapshot'?erp:t0==='stock_live'?[{item_code:'SLV1',qty_w:5,qty_wo:2}]:t0==='product_data'?pexp:bills;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(off?[]:t)};})};
ctx.SpreadsheetApp.openById=()=>{throw new Error('no other spreadsheet may be opened');};
const n=ctx.syncProducts();
const H=sheets['Products'].data[0];const rowsP=sheets['Products'].data.slice(1).filter(r=>r[0]);
const row=c=>{const r=rowsP.find(x=>x[0]===c);if(!r)return null;const o={};H.forEach((h,i)=>o[h]=r[i]);return o;};
const ok=(l,c)=>console.log((c?'PASS ':'FAIL ')+l);
console.log('synced',n,'| products',rowsP.map(r=>r[0]).join(', '),'| tables read',[...new Set(urls)].join(', '));
ok('only Vasy codes are products (old OLDBG / GONE9 gone)',n===4&&!row('OLDBG')&&!row('GONE9')&&row('BG04VTF')&&row('SLV1')&&row('NEWV1')&&row('EXP1'));
ok('31 columns, last two Department + Subcategory From',H.length===31&&H[29]==='Department'&&H[30]==='Subcategory From');
const s=row('SLV1'),b=row('BG04VTF'),w=row('NEWV1'),x=row('EXP1');
ok('sub-category: latest bill with a value wins (SS SLEEVE, 5 Sep; "-" ignored): '+s['Subcategory']+' / '+s['Subcategory From'],s['Subcategory']==='SS SLEEVE'&&s['Subcategory From']==='Vasy bill');
ok('sub-category: Vasy export when no bill: '+x['Subcategory']+' / '+x['Subcategory From'],x['Subcategory']==='FROM EXPORT'&&x['Subcategory From']==='Vasy export');
ok('sub-category: old list only for a code still in Vasy: '+b['Subcategory']+' / '+b['Subcategory From'],b['Subcategory']==='V4 BRG'&&b['Subcategory From']==='old list');
ok('sub-category blank + flag when none: NEWV1 "'+w['Check']+'"',w['Subcategory']===''&&w['Subcategory From']===''&&/no sub-category/.test(w['Check']));
ok('department from Vasy: '+s['Department'],s['Department']==='ROTATING AND STATIONERY PARTS'&&w['Department']==='ROTATING AND STATIONERY PARTS');
ok('wo-only product: name stripped, brand/category from Vasy, wo code: '+w['Product Name']+' · '+w['Brand']+' · '+w['NonGST Code'],w['Product Name']==='BRAND NEW WO ONLY'&&w['Brand']==='TEXMO'&&w['GST Code']===''&&w['NonGST Code']==='NEWV1/');
ok('cost = last Vasy bill per lane (w 15, wo 14.4), Source "Vasy"',s['GST Price']===15&&s['NonGST Price']===14.4&&s['Source']==='Vasy'&&s['Cost Source']==='Vasy bill');
ok('flags: BG04VTF "'+b['Check']+'" · SLV1 "'+s['Check']+'"',b['Check']==='no purchase bill'&&s['Check']===''&&/no MRP in Vasy/.test(w['Check']));
ok('Master columns + Vasy Code blank',[b,s,w,x].every(o=>['Master Name','Master MRP w','Master MRP wo','Master Cost w','Master Cost wo','Vasy Code'].every(h=>o[h]==='')));
// backup
const bk=sheets['Products backup 2026-12'];
ok('backup tab taken once with the OLD list (OLDBG, GONE9 still in it)',bk&&bk.data.length===4&&bk.data.some(r=>r[0]==='GONE9')&&/^\\S/.test(P.V11_PROD_BACKUP_DONE||''));
// old code map
const om=sheets['Old Code Map'];const omr=c=>om.data.find(r=>r[0]===c);
ok('Old Code Map: OLDBG → BG04VTF, GONE9 → none, SLV1 / BG04VTF not listed',om&&omr('OLDBG')[4]==='BG04VTF'&&omr('GONE9')[4]===''&&/not in Vasy/.test(omr('GONE9')[6])&&!omr('SLV1')&&!omr('BG04VTF')&&om.data.length===3);
const info=ctx.readProductSyncInfo_();
ok('productSync carries oldCodes: '+JSON.stringify(info.oldCodes),JSON.stringify(info.oldCodes)===JSON.stringify([['OLDBG','BG04VTF','V4 BEARING TUFLON'],['GONE9','','ONLY IN OLD LIST']])&&/^Vasy codes only \\(products 2\\.0/.test(info.source));
const gp=ctx.getProducts().find(p=>p.code==='SLV1');ok('getProducts: department + subcatSrc',gp.department==='ROTATING AND STATIONERY PARTS'&&gp.subcatSrc==='Vasy bill'&&gp.subcategory==='SS SLEEVE');
const rep=sheets['V1.1 Product Sync Report'].data.map(r=>r.filter(v=>v!==''&&v!=null).join(' | '));
console.log(rep.filter(l=>/^(Products written|Old Code Map|Backup|No sub|Sub-category from|IN VASY)/.test(l)).join('\\n'));
ok('report: map built + backup taken',rep.some(l=>/Old Code Map \\| built now: 2 old codes, 1 with a same-name Vasy code/.test(l))&&rep.some(l=>/Backup of the old list \\| backup taken/.test(l)));
// second run: backup and map are frozen even if the backup tab is deleted and sku_master changes
delete sheets['Products backup 2026-12'];sku.push({parent_sku:'ZZOLD',product_name:'SOMETHING',gst_item_code:'ZZOLD'});
ctx.syncProducts();
ok('2nd run: backup not re-taken, map kept frozen (still 2 rows)',!sheets['Products backup 2026-12']&&sheets['Old Code Map'].data.length===3);
// sku_master unreadable → products still synced, old-list sub-category missing, map kept
skuDown=true;const n3=ctx.syncProducts();
ok('sku_master down → still '+n3+' products; BG04VTF sub-category now blank',n3===4&&row('BG04VTF')['Subcategory']===''&&sheets['V1.1 Product Sync Report'].data.some(r=>/sku_master \\(old list/.test(r.join(' '))));
skuDown=false;
// rebuildOldCodeMap rebuilds from today's sku_master (ZZOLD now included)
ctx.rebuildOldCodeMap();ok('rebuildOldCodeMap → 3 old codes',sheets['Old Code Map'].data.length===4);
// Supabase down → unchanged
const before=JSON.stringify(sheets['Products'].data),last=sheets['Settings'].data[3][1];down=true;const n2=ctx.syncProducts();
ok('Supabase down → Products tab unchanged, date not moved, NOT synced',JSON.stringify(sheets['Products'].data)===before&&n2===4&&sheets['Settings'].data[3][1]===last&&/^NOT synced/.test(sheets['Settings'].data[6][1]));
`);
