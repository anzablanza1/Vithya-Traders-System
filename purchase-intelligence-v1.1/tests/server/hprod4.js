// [V1.1.13 R100 · products 1.4] old codes (not in Vasy, same-name product in Vasy) → "old code" + Vasy Code — built on the hprod3 setup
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
 {parent_sku:'OLDBG',product_name:'V4 BEARING TUFLON/',category:'BEARING',sub_category:'',brand:'GEN',uom:'NOS',gst_item_code:null,nongst_item_code:'OLDBG/'},
 {parent_sku:'TWIN1',product_name:'SAME NAME TWICE',category:'X',sub_category:'',brand:'',uom:'NOS',gst_item_code:'TWIN1',nongst_item_code:null},{parent_sku:'TWIN2',product_name:'SAME NAME TWICE',category:'X',sub_category:'',brand:'',uom:'NOS',gst_item_code:'TWIN2',nongst_item_code:null},{parent_sku:'ORPH3',product_name:'SAME NAME TWICE/',category:'X',sub_category:'',brand:'',uom:'NOS',gst_item_code:'ORPH3',nongst_item_code:null},
 {parent_sku:'NEW2',product_name:'SB ONLY /',category:'C',sub_category:'S',brand:'B',uom:null,gst_item_code:null,nongst_item_code:'NEW2/'}];
const erp=[{item_code:'BG04VTF',data:JSON.stringify({productName:'V4 BEARING TUFLON',mrp:70,sellingPrice:58.1,taxRate:18,measurement:'NUMBERS',hsnCode:8483,active:true,updatedDate:'2026-11-20 10:00:00'})},
 {item_code:'BG04VTF/',data:JSON.stringify({productName:'V4 BEARING TUFLON /',mrp:59,sellingPrice:49,taxRate:0,measurement:'NUMBERS',active:false})},
 {item_code:'SLV1',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH',mrp:29.33,sellingPrice:24.34,taxRate:18,measurement:'NUMBERS',hsnCode:8413})},
 {item_code:'SLV1/',data:JSON.stringify({productName:'20*27*22 MM CNC SLEEVE SS AH /',mrp:31.8,sellingPrice:22.26,taxRate:0,measurement:'NUMBERS'})},
 {item_code:'TWIN1',data:JSON.stringify({productName:'SAME NAME TWICE',mrp:5,sellingPrice:5,taxRate:18})},{item_code:'TWIN2',data:JSON.stringify({productName:'SAME NAME TWICE',mrp:6,sellingPrice:6,taxRate:18})},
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
const H=sheets['Products'].data[0];console.log('synced',n,'| columns',H.length,'| last column:',H[H.length-1]);
const row=c=>{const r=sheets['Products'].data.find(x=>x[0]===c);const o={};H.forEach((h,i)=>o[h]=r[i]);return o;};
const o=row('OLDBG');console.log('OLDBG (sku_master only, same name as BG04VTF in Vasy): check =',JSON.stringify(o['Check']),'| Vasy Code =',o['Vasy Code']);
console.log('ORPH3 (two Vasy products share the name → no guess): check =',JSON.stringify(row('ORPH3')['Check']),'| Vasy Code =',JSON.stringify(row('ORPH3')['Vasy Code']));
console.log('BG04VTF (in Vasy): check =',JSON.stringify(row('BG04VTF')['Check']),'| Vasy Code =',JSON.stringify(row('BG04VTF')['Vasy Code']));
console.log('OLD1 (master only, no Vasy twin): check =',JSON.stringify(row('OLD1')['Check']));
const g=ctx.getProducts().find(p=>p.code==='OLDBG');console.log('getProducts OLDBG vasyCode:',g.vasyCode);
const rep=sheets['V1.1 Product Sync Report'].data.map(r=>r.filter(x=>x!==''&&x!=null).join(' | '));console.log(rep.filter(l=>/^Check: (old code|not in Vasy)/.test(l)).join('\\n'));
`);
