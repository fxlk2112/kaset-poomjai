const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const StockIssue = require('../js/stock-issue.js');

function client() {
  const context = vm.createContext({console, setTimeout() {}, localStorage: {getItem: () => null, setItem() {}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/data.js'), 'utf8'), context);
  const run = source => vm.runInContext(source, context);
  run(`Object.assign(S,{stock:[{id:'drug',name:'ยาทดสอบ',category:'ยากำจัดศัตรูพืช',code:'D-1',unit:'ขวด',size:'500 ซีซี',avgCost:100,qty:5,openQty:0}],stockWithdrawals:[],tasks:[],plots:[],cycles:[]});`);
  const issue = qty => run(`issueStockPackages(S,{stockId:'drug',qty:${qty},date:todayISO(),recipient:'คนเบิก'})`);
  return {run, issue};
}
const task = (qty, status = 'done') => `addTask(S,{title:'ฉีดยา',type:'spray',status:'${status}',date:todayISO(),doneDate:todayISO(),costItems:[{stockId:'drug',stockMode:'issued',category:'chemical',name:'ยาทดสอบ',qty:${qty},unit:'ขวด',unitCost:100,totalCost:${qty * 100}}]})`;

test('issues sealed bottles once and consumes issued balance without a second stock cut', () => {
  const {run, issue} = client();
  issue(2);
  assert.equal(run('S.stock[0].qty'), 3);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), 2);
  const id = run(`${task(.5)}.id`);
  assert.equal(run('S.stock[0].qty'), 3);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), 1.5);
  assert.equal(run('S.tasks[0].stockLog.length'), 0);
  assert.equal(run('S.tasks[0].cost'), 50);
  assert.equal(run(`S.tasks.find(t=>t.id==='${id}').stockState`), 'untracked');
  const report = StockIssue.forDate(run('S'), run('todayISO()'));
  assert.equal(report.withdrawals.length, 1);
  assert.equal(report.products.length, 0);
  assert.equal(report.unverified.length, 0);
});

test('planned issued use reserves balance; multi-plot use and edit cannot overspend', () => {
  const {run, issue} = client();
  issue(2);
  const id = run(`${task(.5, 'planned')}.id`);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), 1.5);
  run(task(1));
  assert.equal(run('stockIssuedAvailable(S,"drug")'), .5);
  assert.throws(() => run(task(.6)), /ยอดที่เบิกไว้พร้อมใช้/);
  assert.equal(run('S.stock[0].qty'), 3);
  assert.equal(run('S.tasks.length'), 2);
  run(`updateTask(S,'${id}',{status:'done',costItems:[{stockId:'drug',stockMode:'issued',category:'chemical',name:'ยาทดสอบ',qty:1,unit:'ขวด',unitCost:100,totalCost:100}]})`);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), 0);
  assert.equal(run('S.stock[0].qty'), 3);
  run(`updateTask(S,'${id}',{status:'done',costItems:[{stockId:'drug',stockMode:'issued',category:'chemical',name:'ยาทดสอบ',qty:.25,unit:'ขวด',unitCost:100,totalCost:25}]})`);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), .75);
  assert.equal(run('S.stock[0].qty'), 3);
});

test('invalid issue quantities and reserved stock leave the inventory unchanged', () => {
  const {run, issue} = client();
  for (const qty of [0, -1, 1.5, 6]) assert.throws(() => issue(qty));
  assert.equal(run('S.stock[0].qty'), 5);
  run('addTask(S,{title:"แผนยา",status:"planned",costItems:[{stockId:"drug",stockMode:"package",qty:4,unitCost:100}]})');
  assert.throws(() => issue(2), /หลังหักยอดจอง/);
  assert.equal(run('S.stock[0].qty'), 5);
  assert.equal(run('S.stockWithdrawals.length'), 0);
});

test('changing an old physical activity to issued source restores its old stock cut', () => {
  const {run, issue} = client();
  issue(2);
  const id = run(`addTask(S,{title:'ฉีดยา',status:'done',date:todayISO(),doneDate:todayISO(),costItems:[{stockId:'drug',stockMode:'package',category:'chemical',name:'ยาทดสอบ',qty:1,unit:'ขวด',unitCost:100,totalCost:100}]}).id`);
  assert.equal(run('S.stock[0].qty'), 2);
  run(`updateTask(S,'${id}',{status:'done',costItems:[{stockId:'drug',stockMode:'issued',category:'chemical',name:'ยาทดสอบ',qty:1,unit:'ขวด',unitCost:100,totalCost:100}]},'replace')`);
  assert.equal(run('S.stock[0].qty'), 3);
  assert.equal(run('S.tasks[0].stockLog.length'), 0);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), 1);
  assert.equal(run('S.tasks[0].cost'), 100);
});

test('activity cannot use a bottle issued after its actual work date', () => {
  const {run, issue} = client();
  issue(1);
  assert.throws(() => run(`addTask(S,{title:'งานก่อนเบิก',status:'done',date:'2026-01-01',doneDate:'2026-01-01',costItems:[{stockId:'drug',stockMode:'issued',qty:1,unitCost:100}]})`), /ยอดที่เบิกไว้พร้อมใช้/);
  assert.equal(run('S.stock[0].qty'), 4);
});

test('Lark import keeps the web balance after a bottle was issued', () => {
  const {run, issue} = client();
  issue(2);
  run(`var incoming=[{name:'ยาทดสอบ',code:'D-1',category:'ยากำจัดศัตรูพืช',unit:'ขวด',qty:5,avgCost:100}];
    var protectedProducts=protectIssuedStockImport(S,incoming,stockImportPlan(S,incoming));
    mergeStockProducts(S,protectedProducts);`);
  assert.equal(run('S.stock[0].qty'), 3);
  assert.equal(run('stockIssuedAvailable(S,"drug")'), 2);
});
