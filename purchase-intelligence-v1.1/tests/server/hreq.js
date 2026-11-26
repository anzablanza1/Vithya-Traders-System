// [server 2.9] requestAdd: the balance of a closed-short PO goes back on PO Requests as new Pending lines
const fs=require('fs');
eval(fs.readFileSync('hbase.js','utf8')+`
const api=(a,b)=>JSON.parse(ctx.handleApi_(a,{},Object.assign({token:'x'},b||{})));
if(!ctx.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Settings'))add('Settings');
const st=ctx.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Settings');st.getRange(2,1,1,2).setValues([[new Date().toISOString().slice(0,10).replace(/-/g,''),4]]);
const rq=ctx.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('PO Requests');const before=rq.getLastRow();
let r=api('requestAdd',{by:'Anu',comment:'Re-order from closed PO(s)',lines:[{code:'111',name:'Bearing',qty:40,requestType:'No Stock',lineComment:'Balance of PO-7 (closed short — Supplier cannot supply)'},{code:'',name:'New thing',qty:2,isNew:true,requestType:'weird'},{code:'9',name:'zero',qty:0}]});
console.log('add:',r.ok,r.po,'lines',r.lineCount,'| rows added',rq.getLastRow()-before);
const last=rq.getRange(rq.getLastRow()-1,1,2,13).getValues();last.forEach(x=>console.log('  ',x.join(' | ')));
console.log('counter now:',st.getRange(2,2).getValue(),'| next PR number continues the form numbering:',/-005$/.test(r.po));
console.log('audit:',(()=>{const a=ctx.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Audit Log');return a?a.getDataRange().getValues().some(x=>x.indexOf('REQUEST_ADD')>=0):false;})());
console.log('no lines:',api('requestAdd',{lines:[]}).error,'| all zero:',api('requestAdd',{lines:[{qty:0}]}).error,'| counter unchanged by a refused call:',st.getRange(2,2).getValue());
console.log('bad token:',JSON.parse(ctx.handleApi_('requestAdd',{},{token:'nope',lines:[{qty:1,name:'x'}]})).ok);
`);
