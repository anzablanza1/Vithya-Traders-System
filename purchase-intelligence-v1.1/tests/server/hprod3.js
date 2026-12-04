// [V1.1.12 R106 · products 1.3] Supabase by default, stock + last Vasy purchase cost — [V1.1.14 R108] master comparison retired, sheet data below is ignored
const vm=require('vm'),fs=require('fs');
let src=fs.readFileSync('harness.js','utf8');
src=src.replace("['Code.js','gc.js','LiveApi.js','ShipmentApi.js','BillApi.js']","['Code.js','gc.js','LiveApi.js','ShipmentApi.js','BillApi.js','ProductsApi.js','RegisterApi.js']");
src=src.split('\n[ctx.v11SelfTest')[0];src=src.replace('getRange(r,c,nr,nc){','getRange(r,c,nr,nc){if(typeof r==="string"){const m=r.match(/([A-Z])(\\d+):([A-Z])(\\d+)/);c=m[1].charCodeAt(0)-64;nc=m[3].charCodeAt(0)-63-c;nr=+m[4]-+m[2]+1;r=+m[2];}');
src=src.replace("getSheetId(){return 1;}","getSheetId(){return 2046213878;},getMaxColumns(){return 40;},insertColumnsAfter(){},clear(){this.data=[];},getDataRange(){const sh=this;return {getValues(){return sh.data.map(r=>r.slice());}};}");
eval(src+`
P.VT_SB_KEY='k';delete P.V11_PRODUCTS_SB;   // no switch set → Supabase must still be used (R106)
const M=mkSheet('M');M.data=[['description','code no','brand','category','subcategory','no tax','mrp'],
 ['V4 BEARING TUFLON','BG04VTF','GEN','BEARING','V4',40,60],['V4 BEARING TUFLON /','BG04VTF/','GEN','BEARING','V4',38,58],
 ['20*27*22 MM CNC SLEEVE SS AH OLD NAME','SLV1','GEN','SLEEVE','',15.9,29.33],
 ['OLD MASTER ONLY ITEM','OLD1','GEN','X','Y',10,15]];
ctx.SpreadsheetApp.openById=()=>({getSheets:()=>[M]});
const sku=[{parent_sku:'BG04VTF',product_name:'V4 BEARING TUFLON',category:'BEARING',sub_category:'V4 BRG',brand:'GENERAL',uom:'NOS',gst_item_code:'BG04VTF',nongst_item_code:'BG04VTF/'},
 {parent_sku:'SLV1',product_name:'20*27*22 MM CNC SLEEVE SS AH',category:'SLEEVE',sub_category:'',brand:'GENERAL',uom:'NOS',gst_item_code:'SLV1',nongst_item_code:'SLV1/'},
 {parent_sku:'NEW2',product_name:'SB ONLY /',category:'C',sub_category:'S',brand:'B',uom:null,gst_item_code:null,nongst_item_code:'NEW2/'}];
const erp=[{item_code:'BG04VTF',data:JSON.stringify({productName:'V4 BEARING TUFLON',mrp:70,sellingPrice:58.1,taxRate:18,measurement:'NUMBERS',hsnCode:8483,active:true,updatedDate:'2026-11-20 10:00:00'})},
 {item_code:'BG04VTF/',data:JSON.stringify({productName:'V4 BEARING TUFLON /',mrp:59,sellingPrice:49,taxRate:0,measurement:'NUMBERS',active:false})},
 {item_code:'SLV1',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH',mrp:29.33,sellingPrice:24.34,taxRate:18,measurement:'NUMBERS',hsnCode:8413})},
 {item_code:'SLV1/',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH /',mrp:31.8,sellingPrice:22.26,taxRate:0,measurement:'NUMBERS'})},
 {item_code:'NEW2/',data:JSON.stringify({productName:'SB ONLY /',mrp:12,sellingPrice:12,taxRate:0,measurement:'KILOGRAMS'})}];
const stock=[{item_code:'BG04VTF',qty_w:'12',qty_wo:'3'},{item_code:'SLV1',qty_w:'1282',qty_wo:'33'}];
const bills=[{id:1,item_code:'SLV1',bill_date:'31/07/2026',rate:'15.5',qty:'506',discount_1:'0',discount_2:'0',flat_discount_amount:'0'},
 {id:2,item_code:'SLV1',bill_date:'03/08/2026',rate:'16',qty:'986',discount_1:'0',discount_2:'0',flat_discount_amount:'0'},
 {id:3,item_code:'SLV1/',bill_date:'03/08/2026',rate:'16',qty:'249',discount_1:'10',discount_2:'0',flat_discount_amount:'0'},
 {id:4,item_code:'BG04VTF',bill_date:'01/04/2026',rate:'41',qty:'10',discount_1:'0',discount_2:'0',flat_discount_amount:'0'}];
let fail={};const urls=[];
ctx.UrlFetchApp={fetchAll:reqs=>reqs.map(r=>{const u=r.url;urls.push(u.split('?')[0].split('/').pop());const off=+u.match(/offset=(\\d+)/)[1];
  const t=u.includes('sku_master')?'sku':u.includes('erp_snapshot')?'erp':u.includes('stock_live')?'stock':'bills';
  if(fail[t])return {getResponseCode:()=>401,getContentText:()=>'permission denied'};
  const all={sku,erp,stock,bills}[t];return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(off?[]:all)};})};
const n=ctx.syncProducts();
const H=sheets['Products'].data[0];console.log('synced',n,'| columns',H.length,'| tables read',[...new Set(urls)].join(', '));
const row=c=>{const r=sheets['Products'].data.find(x=>x[0]===c);const o={};H.forEach((h,i)=>o[h]=r[i]);return o;};
const s=row('SLV1');console.log('SLV1:',JSON.stringify(s));
console.log('  cost w = last Vasy bill 16 (not master 15.9):',s['GST Price']===16,'| cost wo after 10% discount 14.4:',s['NonGST Price']===14.4,'| cost source:',s['Cost Source']);
console.log('  stock',s['Stock w'],s['Stock wo'],'| HSN',s['HSN'],'| last purchase',s['Last Purchase'],'| master name kept:',s['Master Name'],'| check:',s['Check']);
const b=row('BG04VTF');console.log('BG04VTF check:',b['Check'],'| master MRP w',b['Master MRP w'],'vs Vasy',b['GST MRP'],'| updated',b['Vasy Updated']);
console.log('NEW2 check:',row('NEW2')['Check'],'| NEW2 cost source:',JSON.stringify(row('NEW2')['Cost Source']),'| OLD1 (master-only) gone [R108]:',!sheets['Products'].data.some(r=>r[0]==='OLD1'));
const g=ctx.getProducts().find(p=>p.code==='SLV1');console.log('getProducts SLV1:',JSON.stringify({stockW:g.stockW,lastBuy:g.lastBuy,mName:g.mName,mCostG:g.mCostG,check:g.check,costSrc:g.costSrc,gstPrice:g.gstPrice}));
const rep=sheets['V1.1 Product Sync Report'].data.map(r=>r.filter(x=>x!==''&&x!=null).join(' | '));console.log(rep.filter(l=>/^Check:|Cost from|stock_live rows|purchase_bill_data rows|Optional/.test(l)).join('\\n'));
add('Settings');const d=JSON.parse(ctx.handleApi_('data',{},{token:'x'}));console.log('data reply has productSync:',JSON.stringify(d.productSync));
// optional tables refused → sync still writes everything else
fail={stock:1,bills:1};urls.length=0;console.log('stock + bills refused → synced',ctx.syncProducts(),'| cost source falls back:',row('SLV1')['Cost Source'],row('SLV1')['GST Price'],'| report:',sheets['V1.1 Product Sync Report'].data.map(r=>r.join(' ')).filter(l=>/Optional/.test(l)).join(''));
// [V1.1.14 R108] the old switch is ignored: still Supabase
fail={};P.V11_PRODUCTS_SB='off';urls.length=0;console.log('V11_PRODUCTS_SB=off is ignored [R108] → synced',ctx.syncProducts(),'| Supabase called:',urls.length>0,'| source',sheets['Products'].data[1][15]);
`);
