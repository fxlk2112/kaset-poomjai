const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'stock-count-core.js'), 'utf8');
function core(reservations = {}) {
  const context = vm.createContext({stockReservationBreakdown: (_, id) => reservations[id] || {package: 0, open: 0, tracked: 0, content: 0}});
  vm.runInContext(source, context);
  return vm.runInContext('StockCountCore', context);
}
function fixture() {
  return {stock: [{id: 'drug', name: 'ยาทดสอบ', category: 'ยากำจัดศัตรูพืช', qty: 3, openQty: .5,
    size: '500 ซีซี', unit: 'ขวด', avgCost: 100}], tasks: [{id: 'task', stockLog: []}], sales: []};
}
const meta = mode => ({id: 'count-1', date: '2026-12-17', createdAt: 123, by: 'tester', note: 'ตรวจชั้นยา', mode});

test('physical opened amount converts to package fraction; record-only does not change stock or activity data', () => {
  const state = fixture(), c = core();
  const draft = {snapshot: c.snapshot(state), entries: {drug: {sealed: '2', opened: '250'}}};
  const p = c.plan(state, draft);
  assert.equal(p.errors.length, 0);
  assert.equal(p.rows[0].counted.opened, .5);
  assert.equal(p.rows[0].delta.sealed, -1);
  const saved = c.commit(state, draft, meta('record')).staged;
  assert.equal(saved.stock[0].qty, 3);
  assert.equal(saved.stock[0].openQty, .5);
  assert.equal(saved.stockCounts[0].items[0].counted.sealed, 2);
  assert.deepEqual(saved.tasks, state.tasks);
  assert.deepEqual(saved.sales, state.sales);
});
test('apply changes only stock and stores a durable count record', () => {
  const state = fixture(), c = core();
  const draft = {snapshot: c.snapshot(state), entries: {drug: {sealed: '4', opened: '125'}}};
  const {staged} = c.commit(state, draft, meta('apply'));
  assert.equal(staged.stock[0].qty, 4);
  assert.equal(staged.stock[0].openQty, .25);
  assert.equal(staged.stockCounts[0].items[0].valueDelta, 75);
  assert.equal(state.stock[0].qty, 3);
  assert.equal(state.stockCounts, undefined);
});
test('blank skips, zero counts, single-field counts preserve the other balance, and invalid quantities fail', () => {
  const state = fixture(), c = core(), snap = c.snapshot(state);
  assert.equal(c.plan(state, {snapshot: snap, entries: {drug: {sealed: '', opened: ''}}}).errors.length, 1);
  assert.equal(c.plan(state, {snapshot: snap, entries: {drug: {sealed: '0', opened: '0'}}}).rows[0].counted.sealed, 0);
  const sealedOnly = c.commit(state, {snapshot:snap, entries:{drug:{sealed:'2',opened:''}}}, meta('apply'));
  assert.equal(sealedOnly.staged.stock[0].qty,2);
  assert.equal(sealedOnly.staged.stock[0].openQty,.5);
  assert.equal(sealedOnly.record.items[0].countedFields.sealed,true);
  assert.equal(sealedOnly.record.items[0].countedFields.opened,false);
  assert.equal(sealedOnly.record.items[0].measured,250);
  const openedOnly = c.commit(state, {snapshot:snap, entries:{drug:{sealed:'',opened:'125'}}}, meta('apply'));
  assert.equal(openedOnly.staged.stock[0].qty,3);
  assert.equal(openedOnly.staged.stock[0].openQty,.25);
  assert.equal(openedOnly.record.items[0].countedFields.sealed,false);
  for (const entry of [{sealed: '1.5', opened: ''}, {sealed: '-1', opened: ''}, {sealed:'',opened:'-1'}]) {
    assert.equal(c.plan(state, {snapshot: snap, entries: {drug: entry}}).errors.length, 1);
  }
  assert.equal(c.plan(state, {snapshot: snap, entries: {drug: {sealed: '2', opened: '0.001'}}}).errors.length, 1);
});

test('one entered field is reviewable while untouched products stay out of review', () => {
  const state = fixture(), c = core();
  state.stock.push({id: 'other', name: 'ยาอีกชนิด', qty: 2, openQty: 0, size: '1 ลิตร', unit: 'ขวด'});
  const snapshot = c.snapshot(state);
  const entries = {drug: {sealed: '11', opened: ''}, other: {sealed: '', opened: ''}};
  const partial = c.plan(state, {snapshot, entries});
  assert.equal(partial.errors.length, 0);
  assert.equal(partial.rows.length, 1);
  assert.equal(partial.rows[0].id, 'drug');
  assert.equal(partial.rows[0].counted.opened, .5);
  assert.equal(partial.rows[0].countedFields.opened, false);
  entries.drug.opened = '0';
  const complete = c.plan(state, {snapshot, entries});
  assert.equal(complete.errors.length, 0);
  assert.equal(complete.rows.length, 1);
  assert.equal(complete.rows[0].id, 'drug');
  assert.equal(complete.rows[0].counted.opened, 0);
});
test('stale balances and reserved stock prevent applying a physical shortage', () => {
  const state = fixture(), c = core({drug: {package: 2, open: 0, tracked: 0, content: 0}});
  const draft = {snapshot: c.snapshot(state), entries: {drug: {sealed: '1', opened: '250'}}};
  assert.equal(c.plan(state, draft).blocked, 1);
  assert.throws(() => c.commit(state, draft, meta('apply')), /จองตามแผน/);
  assert.equal(c.commit(state, draft, meta('record')).staged.stock[0].qty, 3);
  state.stock[0].qty = 4;
  assert.equal(c.plan(state, draft).errors.length, 1);
  assert.throws(() => c.commit(state, draft, meta('record')), /เปลี่ยนแล้ว/);
});
test('Lark import can preserve counted items while new products keep their quantities', () => {
  const c=core(), state=fixture();
  state.stockCounts=[{mode:'apply',items:[{id:'drug'}]}];
  const products=[{name:'ยาทดสอบ',qty:10},{name:'สินค้าใหม่',qty:7}];
  const result=c.protectImportedQty(state,products,{rows:[
    {order:0,old:state.stock[0],action:'update'}, {order:1,action:'add'}
  ]});
  assert.equal(result[0].qty,undefined);
  assert.equal(result[1].qty,7);
  assert.equal(products[0].qty,10);
});

test('correcting an applied count keeps the original audit record and adjusts only matching current stock', () => {
  const c = core(), originalState = fixture();
  const first = c.commit(originalState, {snapshot:c.snapshot(originalState), entries:{drug:{sealed:'2',opened:'250'}}}, meta('apply')).staged;
  const oldRecord = first.stockCounts[0];
  const correction = c.correct(first, 'count-1', 'drug', {sealed:'1',opened:'250'},
    {id:'correct-1',date:'2026-12-18',createdAt:124,by:'tester',note:'อ่านจำนวนขวดผิด',mode:'apply',expectedRevisionId:null});
  assert.equal(correction.staged.stock[0].qty,1);
  assert.equal(correction.staged.stock[0].openQty,.5);
  assert.strictEqual(correction.staged.stockCounts[0],oldRecord);
  assert.equal(oldRecord.items[0].counted.sealed,2);
  assert.equal(correction.staged.stockCounts[1].correctionOf.recordId,'count-1');
  assert.equal(correction.staged.stockCounts[1].correctionOf.itemId,'drug');
  assert.equal(first.stock[0].qty,2);
});

test('a historical correction leaves current stock alone after later movement and rejects stale revisions', () => {
  const c = core(), first = c.commit(fixture(), {snapshot:c.snapshot(fixture()), entries:{drug:{sealed:'2',opened:'250'}}}, meta('apply')).staged;
  first.stock[0].qty=1;
  const fields={sealed:'3',opened:'250'};
  assert.equal(c.correctionPlan(first,'count-1','drug',fields).canApply,false);
  assert.throws(() => c.correct(first,'count-1','drug',fields,
    {id:'bad',date:'2026-12-18',note:'แก้',mode:'apply',expectedRevisionId:null}), /ยอดปัจจุบัน/);
  const revised=c.correct(first,'count-1','drug',fields,
    {id:'correct-1',date:'2026-12-18',createdAt:124,note:'แก้ประวัติ',mode:'record',expectedRevisionId:null}).staged;
  assert.equal(revised.stock[0].qty,1);
  assert.equal(revised.stockCounts.length,2);
  assert.throws(() => c.correct(revised,'count-1','drug',{sealed:'4',opened:'250'},
    {id:'correct-2',date:'2026-12-18',note:'แก้อีก',mode:'record',expectedRevisionId:null}), /แก้ไขใหม่แล้ว/);
  const again=c.correct(revised,'count-1','drug',{sealed:'4',opened:'250'},
    {id:'correct-2',date:'2026-12-18',createdAt:125,note:'แก้อีก',mode:'record',expectedRevisionId:'correct-1'}).staged;
  assert.equal(again.stockCounts[2].correctionOf.previousRevisionId,'correct-1');
  assert.equal(again.stock[0].qty,1);
});

test('a corrected count cannot be applied below planned reservations', () => {
  const c = core({drug:{package:2,open:0,tracked:0,content:0}}), state=fixture();
  const first = c.commit(state, {snapshot:c.snapshot(state), entries:{drug:{sealed:'2',opened:'250'}}}, meta('apply')).staged;
  assert.equal(c.correctionPlan(first,'count-1','drug',{sealed:'1',opened:'250'}).canApply,false);
  assert.throws(() => c.correct(first,'count-1','drug',{sealed:'1',opened:'250'},
    {id:'correct-1',date:'2026-12-18',note:'แก้',mode:'apply',expectedRevisionId:null}), /จองตามแผน/);
});
