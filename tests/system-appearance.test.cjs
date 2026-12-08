const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function appearance({saved={},systemDark=false,reduced=false,denied=false}={}){
  const attributes={},listeners={},elements=new Map(),storage=new Map(Object.entries(saved));
  const input={value:'ร่างงานที่ยังไม่บันทึก'};elements.set('#draft',input);
  const doc={documentElement:{setAttribute:(k,v)=>attributes[k]=v,removeAttribute:k=>delete attributes[k],getAttribute:k=>attributes[k]},readyState:'loading',
    querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],getElementById:()=>null,addEventListener(){}};
  const context=vm.createContext({document:doc,localStorage:{getItem:k=>{if(denied)throw Error('denied');return storage.get(k);},setItem:(k,v)=>{if(denied)throw Error('denied');storage.set(k,v);}},
    matchMedia:q=>({matches:q.includes('color')?systemDark:reduced,addEventListener:(type,fn)=>listeners[q]=fn}),Event,Date,setInterval(){},addEventListener(){},dispatchEvent(){},render(){throw Error('Theme must not rebuild the form');}});
  vm.runInContext(fs.readFileSync('js/appearance.js','utf8'),context);
  return {api:context.AppAppearance,attributes,storage,input};
}
test('appearance resolves system and timed themes before content, retains device preference',()=>{
  const {api,attributes,storage,input}=appearance({systemDark:true});
  assert.equal(attributes['data-theme'],'dark');
  api.setTheme('light');assert.equal(attributes['data-theme'],undefined);assert.equal(storage.get('farmult-theme'),'light');
  assert.equal(input.value,'ร่างงานที่ยังไม่บันทึก');
  for(const [hour,dark] of [[0,true],[5,true],[6,false],[17,false],[18,true],[23,true]])assert.equal(api.resolve('auto',false,hour),dark);
  api.setTheme('unknown');assert.equal(api.getTheme(),'light');
});
test('reduced motion covers explicit scrolls, respects OS setting, and works with blocked storage',()=>{
  const local=appearance({denied:true});local.api.setTheme('dark');assert.equal(local.attributes['data-theme'],'dark');
  local.api.setMotion('calm');assert.equal(local.api.scrollBehavior(),'auto');assert.equal(local.attributes['data-motion'],'calm');
  local.api.setMotion('system');assert.equal(local.api.scrollBehavior(),'smooth');
  const os=appearance({reduced:true});os.api.setMotion('system');assert.equal(os.api.scrollBehavior(),'auto');
});
test('pagination clamps pages, resets filters, never changes the source or its total',()=>{
  const list=require('../js/list-navigation.js');list.clear();
  const source=Array.from({length:61},(_,id)=>Object.freeze({id,cost:10}));Object.freeze(source);
  let page=list.window('stock',source,{signature:'all'});assert.equal(page.items.length,25);
  list.change('stock','next');page=list.window('stock',source,{signature:'all'});assert.equal(page.start,25);
  list.resize('stock',50);page=list.window('stock',source,{signature:'all'});assert.equal(page.items.length,50);
  list.change('stock','next');page=list.window('stock',source,{signature:'all'});assert.equal(page.items.length,11);
  page=list.window('stock',source.slice(60),{signature:'search'});assert.equal(page.start,0);assert.equal(page.items[0].id,60);
  assert.equal(source.reduce((n,r)=>n+r.cost,0),610);
});
test('load more preserves order, resets on filters, and is scoped to its own history',()=>{
  const list=require('../js/list-navigation.js');list.clear();const source=Array.from({length:70},(_,i)=>i);
  list.window('plot-a',source,{mode:'more',signature:'done'});list.change('plot-a','more');
  assert.deepEqual(list.window('plot-a',source,{mode:'more',signature:'done'}).items,source.slice(0,50));
  assert.equal(list.window('plot-b',source,{mode:'more',signature:'done'}).end,25);
  assert.equal(list.window('plot-a',source,{mode:'more',signature:'planned'}).end,25);
  assert.match(list.html(list.window('special\"<>',source)),/special&amp;|special&quot;&lt;&gt;/);
});
test('ledger totals include every filtered row while only the current page is rendered',()=>{
  const list=require('../js/list-navigation.js');list.clear();
  const ledger=require('../js/ledger-preview.js');const elements={};
  for(const id of ['ledgerPlot','ledgerKind','ledgerFrom','ledgerTo','ledgerSearch','ledgerBody','ledgerCount','ledgerCost','ledgerRevenue','ledgerNet','ledgerEmpty','ledgerPagination'])elements[id]={value:'',textContent:'',innerHTML:'',hidden:false};
  global.document={getElementById:id=>elements[id]};global.FarmList=list;
  ledger.restoreFilters=false;ledger.rowHtml=row=>'<tr>'+row.topic+'</tr>';
  ledger.rows=Array.from({length:61},(_,i)=>({plot:'A',plotId:'A',cycle:'',title:'งาน',topic:'QA '+i,costType:'',description:'',note:'',date:'2026-12-01',kind:'รายจ่าย',amount:-10}));
  ledger.apply();assert.equal(elements.ledgerCost.textContent,'610.00');assert.equal((elements.ledgerBody.innerHTML.match(/<tr>/g)||[]).length,25);
  list.change('ledger','next');assert.equal(elements.ledgerCost.textContent,'610.00');assert.match(elements.ledgerBody.innerHTML,/QA 25/);
  elements.ledgerSearch.value='QA 60';ledger.apply();assert.equal(elements.ledgerCost.textContent,'10.00');assert.equal(elements.ledgerCount.textContent,'1');
  delete global.document;delete global.FarmList;
});
