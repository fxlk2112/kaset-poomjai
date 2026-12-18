const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const coreSource = fs.readFileSync(path.join(root, 'js', 'stock-count-core.js'), 'utf8');
const uiSource = fs.readFileSync(path.join(root, 'js', 'stock-count.js'), 'utf8');
function harness() {
  const session = new Map(), saves = [];
  const context = vm.createContext({
    S: {stock: [{id:'a',name:'ยาทดสอบ',category:'ยากำจัดวัชพืช',size:'500 ซีซี',unit:'ขวด',qty:3,openQty:.5,avgCost:100}],tasks:[],sales:[]},
    App: {confirm:(_,__,yes)=>yes()}, Auth: {session:{email:'qa@example.invalid'}, queueSave(){}},
    sessionStorage: {getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},
    document: {getElementById:()=>null}, window: {scrollTo(){}},
    stockIsSharedView:()=>false, stockReservationBreakdown:()=>({package:0,open:0,tracked:0,content:0}),
    esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;'), fmtNum:n=>String(n??0),
    dateLabel:s=>s, todayISO:()=> '2026-12-17', uid:()=> 'count-1',
    rerender(){}, toast(){}, setLocalDirty(){}, saveState:s=>saves.push(JSON.stringify(s)), storageSaveFailed:false
  });
  vm.runInContext(coreSource, context);
  vm.runInContext(uiSource, context);
  return {context, count: vm.runInContext('StockCount', context), session, saves};
}
test('stocktaking screen keeps inputs while filtering and saves once from review', () => {
  const h = harness(), c = h.count;
  c.open();
  assert.match(c.render(), /ยาทดสอบ/);
  c.set('a','sealed','2'); c.set('a','opened','250');
  c.search('ไม่มี'); assert.doesNotMatch(c.rowsHtml(), /ยาทดสอบ/);
  c.search('ยา'); assert.match(c.rowsHtml(), /value="2"/);
  c.check(); assert.equal(c.view,'review');
  c.setNote('นับชั้นยา'); c.save('record'); c.save('record');
  assert.equal(h.saves.length,1);
  assert.equal(h.context.S.stock[0].qty,3);
  assert.equal(h.context.S.stockCounts.length,1);
  assert.equal(h.context.S.tasks.length,0);
});
test('draft belongs to its original account', () => {
  const h=harness(), c=h.count;
  c.open(); c.set('a','sealed','2'); c.set('a','opened','250');
  h.context.Auth.session.email='another@example.invalid';
  c.check();
  assert.match(c.message,/บัญชี/);
  assert.equal(h.saves.length,0);
});

test('partial stock count explains the missing field and accepts explicit zero', () => {
  const {count} = harness();
  count.open();
  count.set('a', 'sealed', '11');
  assert.match(count.rowsHtml(), /ยังไม่กรอกของเปิดใช้แล้ว/);
  assert.match(count.rowsHtml(), /ไม่มี ใส่ 0/);
  count.check();
  assert.equal(count.view, 'form');
  assert.match(count.message, /ยาทดสอบ.*เปิดใช้แล้ว.*0/);
  assert.match(count.rowsHtml(), /aria-invalid="true"/);
  assert.match(count.rowsHtml(), /ยาทดสอบ.*เปิดใช้แล้ว.*0/);
  count.set('a', 'opened', '0');
  count.check();
  assert.equal(count.view, 'review');
  assert.equal(count.review.rows.length, 1);
});
