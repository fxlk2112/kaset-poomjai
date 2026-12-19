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

test('sealed count alone keeps opened stock without asking for zero', () => {
  const {context, count} = harness();
  count.open();
  count.set('a', 'sealed', '11');
  assert.match(count.rowsHtml(), /ของเปิดใช้แล้วไม่ได้ตรวจ · คงยอดเดิม/);
  assert.doesNotMatch(count.rowsHtml(), /ไม่มี ใส่ 0/);
  assert.equal(count.progressText(), 'พร้อมตรวจ 1 รายการ · คงยอดบางช่อง 1 รายการ');
  count.check();
  assert.equal(count.view, 'review');
  assert.equal(count.review.rows.length, 1);
  assert.equal(count.review.rows[0].counted.opened, .5);
  assert.match(count.render(), /คงเดิม/);
  context.document.getElementById = id => id === 'stockCountConfirm' ? {checked:true} : null;
  count.setNote('ตรวจเฉพาะขวดเต็ม'); count.save('apply');
  assert.equal(context.S.stock[0].openQty, .5);
  assert.equal(context.S.stockCounts[0].items[0].countedFields.opened, false);
  assert.match(count.historyHtml(), /ของเปิด.*ไม่ได้ตรวจ · คงเดิม/);
  assert.match(count.historyHtml(), /data-record-id="count-1" onclick="StockCountReport.open\(this.dataset.recordId\)">ดูยอดก่อนนับและผลต่างรอบนี้/);
  assert.match(count.historyHtml(), /ของเต็ม ก่อนนับ 3 → นับจริง 11 ขวด/);
  assert.match(count.historyHtml(), /ของเปิด ก่อนนับ 250 ซีซี \(ไม่ได้ตรวจ · คงเดิม\)/);
  delete context.S.stockCounts[0].items[0].before;
  assert.match(count.historyHtml(), /ของเต็ม ก่อนนับ — → นับจริง 11 ขวด/);
});

test('counting a subset now leaves untouched stock for a fresh round tomorrow', () => {
  const {context, count, saves} = harness();
  context.S.stock.push({id:'b',name:'ยารอบหน้า',category:'ยากำจัดวัชพืช',size:'1 ลิตร',unit:'ขวด',qty:8,openQty:0});
  count.open();
  count.set('a','sealed','2'); count.set('a','opened','250');
  assert.equal(count.progressText(), 'พร้อมตรวจ 1 รายการ');
  count.setScope('counted');
  assert.match(count.rowsHtml(), /ยาทดสอบ/);
  assert.doesNotMatch(count.rowsHtml(), /ยารอบหน้า/);
  count.check();
  assert.match(count.render(), /สินค้าอื่นไม่เปลี่ยนยอด/);
  context.document.getElementById = id => id === 'stockCountConfirm' ? {checked:true} : null;
  count.setNote('นับชั้นแรก'); count.save('apply');
  assert.equal(saves.length, 1);
  assert.equal(context.S.stock[0].qty, 2);
  assert.equal(context.S.stock[1].qty, 8);
  assert.equal(context.S.stockCounts[0].items.length, 1);
  context.todayISO = () => '2026-12-18';
  count.open();
  assert.equal(count.progressText(), 'พร้อมตรวจ 0 รายการ');
  count.set('b','sealed','7');
  count.check(); count.setNote('นับวันถัดมา'); count.save('record');
  assert.equal(context.S.stockCounts.length, 2);
  assert.equal(context.S.stockCounts[1].items[0].id, 'b');
  assert.equal(context.S.stockCounts[1].date, '2026-12-18');
  assert.equal(context.S.stock[0].qty, 2);
  assert.equal(context.S.stock[1].qty, 8);
});

test('a single-field item can be excluded from this round without treating blank as zero', () => {
  const {context, count} = harness();
  context.S.stock.push({id:'b',name:'ยารอบหน้า',category:'ยากำจัดวัชพืช',size:'1 ลิตร',unit:'ขวด',qty:8,openQty:0});
  count.open();
  count.set('a','sealed','2'); count.set('a','opened','250');
  count.set('b','sealed','0');
  assert.equal(count.progressText(), 'พร้อมตรวจ 2 รายการ · คงยอดบางช่อง 1 รายการ');
  count.removeFromRound({closest:()=>({querySelector:()=>({dataset:{id:'b'}})})});
  assert.equal(count.progressText(), 'พร้อมตรวจ 1 รายการ');
  assert.equal(count.draft.entries.b, undefined);
  count.check();
  assert.equal(count.view,'review');
  assert.equal(count.review.rows.length, 1);
  assert.equal(count.review.rows[0].id, 'a');
});

test('stocktaking filters by existing product category without losing a different category count', () => {
  const {context, count} = harness();
  context.S.stock.push(
    {id:'b',name:'ยากันโรค',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:4,openQty:0},
    {id:'c',name:'สารปรับน้ำ',category:'สารปรับสภาพน้ำ',unit:'ขวด',size:'1 ลิตร',qty:2,openQty:0},
    {id:'d',name:'ปุ๋ยสูตรหนึ่ง',category:'ปุ๋ยเคมี',unit:'ถุง',size:'1 กก',qty:8,openQty:0},
    {id:'e',name:'ไม่มีหมวด',category:'',unit:'ขวด',size:'1 ลิตร',qty:1,openQty:0}
  );
  count.open();
  assert.match(count.render(), /ประเภทสาร \/ หมวด/);
  assert.match(count.categoryOptionsHtml(), /ยากำจัดโรคพืช \(1\)/);
  assert.match(count.categoryOptionsHtml(), /ยากำจัดวัชพืช \(1\)/);
  assert.doesNotMatch(count.categoryOptionsHtml(), /ปุ๋ยเคมี/);
  count.setCategory('ยากำจัดโรคพืช');
  assert.match(count.rowsHtml(), /ยากันโรค/);
  assert.doesNotMatch(count.rowsHtml(), /ยาทดสอบ/);
  count.set('b', 'sealed', '3');
  count.setCategory('ยากำจัดวัชพืช');
  count.set('a', 'sealed', '2');
  assert.match(count.rowsHtml(), /value="2"/);
  count.setScope('counted');
  count.setCategory('ยากำจัดโรคพืช');
  assert.match(count.rowsHtml(), /value="3"/);
  count.check();
  assert.equal(count.view, 'review');
  assert.deepEqual(Array.from(count.review.rows, row => row.id).sort(), ['a', 'b']);
  count.edit();
  count.setScope('all');
  count.setCategory('__none__');
  assert.match(count.rowsHtml(), /ไม่มีหมวด/);
  assert.doesNotMatch(count.rowsHtml(), /ยากันโรค/);
});

test('validation reveals a hidden category item that needs correction', () => {
  const {context, count} = harness();
  context.S.stock.push({id:'b',name:'ยากันโรค',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:4,openQty:0});
  count.open();
  count.set('b', 'sealed', '-1');
  count.setCategory('ยากำจัดวัชพืช');
  count.check();
  assert.equal(count.view, 'form');
  assert.equal(count.scope, 'all');
  assert.equal(count.category, '');
  assert.match(count.rowsHtml(), /ยากันโรค/);
});

test('only explicitly selected uncounted products become zero after final apply', () => {
  const {context, count} = harness();
  context.S.stock.push(
    {id:'b',name:'ปุ๋ยที่ตรวจว่าไม่มี',category:'ปุ๋ยเคมี',unit:'ถุง',size:'1 กก',qty:4,openQty:.5},
    {id:'c',name:'ยาไว้ตรวจรอบหน้า',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:8,openQty:.25},
    {id:'d',name:'หมดอยู่แล้ว',category:'ยากำจัดวัชพืช',unit:'ขวด',size:'1 ลิตร',qty:0,openQty:0},
    {id:'e',name:'กรอกบางช่อง',category:'ยากำจัดวัชพืช',unit:'ขวด',size:'1 ลิตร',qty:2,openQty:.5}
  );
  count.open();
  count.set('a', 'sealed', '2');
  count.set('e', 'sealed', '1');
  count.setScope('medicine');
  count.setCategory('ยากำจัดวัชพืช');
  count.check();
  assert.deepEqual(Array.from(count.remainingItems(), item => item.id).sort(), ['b','c']);
  assert.match(count.missingHtml(), /ปุ๋ยที่ตรวจว่าไม่มี/);
  assert.doesNotMatch(count.missingHtml(), /กรอกบางช่อง/);
  count.markMissingZero(['b', 'not-an-item']);
  assert.equal(count.draft.entries.b.sealed, '0');
  assert.equal(count.draft.entries.b.opened, '0');
  assert.equal(count.review.rows.find(row => row.id === 'b').confirmedMissing, true);
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 4);
  assert.match(count.render(), /ยืนยันว่าไม่มีของ/);
  count.setNote('ตรวจคลังครบและยืนยันปุ๋ยหมด');
  context.document.getElementById = id => id === 'stockCountConfirm' ? {checked:true} : null;
  count.save('apply');
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 0);
  assert.equal(context.S.stock.find(item => item.id === 'b').openQty, 0);
  assert.equal(context.S.stock.find(item => item.id === 'c').qty, 8);
  assert.equal(context.S.stock.find(item => item.id === 'c').openQty, .25);
  assert.equal(context.S.stock.find(item => item.id === 'd').qty, 0);
  assert.equal(context.S.stock.length, 5);
  assert.equal(context.S.stockCounts[0].items.find(row => row.id === 'b').confirmedMissing, true);
  assert.match(count.historyHtml(), /ปุ๋ยที่ตรวจว่าไม่มี · ยืนยันว่าไม่มีของ/);
});

test('cancelled no-stock confirmation leaves the uncounted item unchanged', () => {
  const {context, count} = harness();
  context.S.stock.push({id:'b',name:'ยาอีกขวด',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:3,openQty:0});
  context.App.confirm = () => {};
  count.open(); count.set('a', 'sealed', '2'); count.check();
  count.markMissingZero(['b']);
  assert.equal(count.draft.entries.b, undefined);
  assert.equal(count.review.rows.length, 1);
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 3);
});

test('editing a confirmed empty item removes its special history label', () => {
  const {context, count} = harness();
  context.S.stock.push({id:'b',name:'ยาอีกขวด',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:3,openQty:0});
  count.open(); count.set('a', 'sealed', '2'); count.check();
  count.markMissingZero(['b']);
  assert.equal(count.review.rows.find(row => row.id === 'b').confirmedMissing, true);
  count.edit(); count.set('b', 'sealed', '1'); count.check();
  assert.equal(count.review.rows.find(row => row.id === 'b').confirmedMissing, false);
});

test('confirmed empty item cannot apply while its stock is reserved', () => {
  const {context, count} = harness();
  context.S.stock.push({id:'b',name:'ยาจองแล้ว',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:3,openQty:0});
  context.stockReservationBreakdown = (_, id) => ({package:id === 'b' ? 1 : 0,open:0,tracked:0,content:0});
  count.open(); count.set('a', 'sealed', '2'); count.check();
  count.markMissingZero(['b']);
  assert.equal(count.review.blocked, 1);
  count.setNote('ตรวจแล้วยืนยันว่าไม่มี');
  context.document.getElementById = id => id === 'stockCountConfirm' ? {checked:true} : null;
  count.save('apply');
  assert.match(count.message, /จองตามแผน/);
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 3);
});

test('a saved count can be followed by a zero-only round for products never counted', () => {
  const {context, count, saves} = harness();
  context.S.stock.push(
    {id:'b',name:'ยาไม่มีของจริง',category:'ยากำจัดโรคพืช',unit:'ขวด',size:'1 ลิตร',qty:5,openQty:.25},
    {id:'c',name:'ยายังรอตรวจ',category:'ยากำจัดวัชพืช',unit:'ขวด',size:'1 ลิตร',qty:7,openQty:0}
  );
  count.open(); count.set('a', 'sealed', '2'); count.check();
  count.setNote('นับรายการแรกแล้ว');
  context.document.getElementById = id => id === 'stockCountConfirm' ? {checked:true} : null;
  count.save('apply');
  assert.equal(context.S.stockCounts.length, 1);
  assert.equal(context.S.stock.find(item => item.id === 'a').qty, 2);
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 5);
  assert.match(count.historyHtml(), /ตรวจรายการที่ยังมีในระบบ/);

  count.openMissing();
  assert.equal(count.view, 'missing');
  assert.deepEqual(Array.from(count.neverCountedItems(), item => item.id).sort(), ['b', 'c']);
  assert.match(count.missingPageHtml(), /ยาไม่มีของจริง/);
  assert.doesNotMatch(count.missingHtml(true), /ยาทดสอบ/);
  count.setMissingScope('all');
  assert.match(count.missingHtml(true), /ยาทดสอบ/);
  count.setMissingScope('never');
  count.markMissingZero(['b']);
  assert.equal(count.view, 'review');
  assert.deepEqual(Array.from(count.review.rows, row => row.id), ['b']);
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 5);
  count.setNote('ตรวจชั้นยาอีกครั้ง พบว่ารายการนี้หมด');
  count.save('apply');
  assert.equal(saves.length, 2);
  assert.equal(context.S.stockCounts.length, 2);
  assert.deepEqual(Array.from(context.S.stockCounts[0].items, row => row.id), ['a']);
  assert.deepEqual(Array.from(context.S.stockCounts[1].items, row => row.id), ['b']);
  assert.equal(context.S.stock.find(item => item.id === 'a').qty, 2);
  assert.equal(context.S.stock.find(item => item.id === 'b').qty, 0);
  assert.equal(context.S.stock.find(item => item.id === 'b').openQty, 0);
  assert.equal(context.S.stock.find(item => item.id === 'c').qty, 7);
});

test('history lets the user correct one counted product with an audit revision', () => {
  const {context, count, saves} = harness();
  count.open(); count.set('a','sealed','2'); count.check(); count.setNote('นับชั้นยา');
  context.document.getElementById = id => id === 'stockCountConfirm' ? {checked:true} : null;
  count.save('apply');
  assert.match(count.historyHtml(), /แก้ผลนับ/);
  assert.match(count.historyHtml(), /ค้นชื่อหรือรหัสในรอบนี้/);
  count.openCorrection('count-1','a');
  assert.equal(count.view,'correction');
  assert.match(count.render(), /ผลนับเดิม/);
  count.setCorrection('sealed','1'); count.setCorrection('note','จดจำนวนผิด');
  count.checkCorrection();
  assert.equal(count.view,'correctionReview');
  assert.match(count.render(), /บันทึกและปรับยอดปัจจุบัน/);
  context.uid = () => 'correct-1';
  context.document.getElementById = id => id === 'stockCountCorrectionConfirm' ? {checked:true} : null;
  count.saveCorrection('apply');
  assert.equal(saves.length,2);
  assert.equal(context.S.stock[0].qty,1);
  assert.equal(context.S.stockCounts.length,2);
  assert.equal(context.S.stockCounts[0].items[0].counted.sealed,2);
  assert.equal(context.S.stockCounts[1].correctionOf.recordId,'count-1');
  assert.match(count.historyHtml(), /แก้ไขแล้ว 1 รายการ/);
  assert.match(count.historyHtml(), /ผลเดิม/);
  assert.match(count.historyHtml(), /ดูร่องรอยการแก้ 1 ครั้ง/);
});

test('a correction cannot follow a different signed-in account', () => {
  const {context, count, saves} = harness();
  count.open(); count.set('a','sealed','2'); count.check(); count.setNote('นับชั้นยา'); count.save('record');
  count.openCorrection('count-1','a');
  context.Auth.session.email='different@example.invalid';
  count.setCorrection('sealed','1'); count.setCorrection('note','แก้ข้อมูล'); count.checkCorrection();
  assert.match(count.message,/บัญชี/);
  assert.match(count.render(),/บัญชีเปลี่ยนแล้ว/);
  assert.equal(saves.length,1);
  assert.equal(context.S.stockCounts.length,1);
});

test('live differences respect package units, blanks and explicit zero without applying a count',()=>{
  const h=harness(), c=h.count;
  c.open();
  c.set('a','sealed','0');
  assert.match(c.rowsHtml(),/ของเต็ม ขาด 3 ขวด/);
  assert.doesNotMatch(c.rowsHtml(),/ของเปิด ขาด/);
  c.set('a','opened','200');
  assert.match(c.rowsHtml(),/ของเปิด ขาด 50 ซีซี/);
  c.setScope('difference');
  assert.equal(c.filtered().length,1);
  c.set('a','sealed','3');
  c.set('a','opened','250');
  assert.equal(c.filtered().length,0);
  c.setScope('uncounted');
  assert.equal(c.filtered().length,0);
  c.set('a','sealed','');
  c.set('a','opened','');
  assert.equal(c.filtered().length,1);
  assert.equal(h.context.S.stock[0].qty,3);
  assert.equal(h.context.S.stock[0].openQty,.5);
  assert.equal(h.saves.length,0);
});
