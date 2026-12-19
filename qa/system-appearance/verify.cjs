// Run after the browser completes overview-fertilizer and re-saves it unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');
const runtime = path.join(__dirname, '.private/runtime');
const db = new DatabaseSync(path.join(runtime, 'state.sqlite'), { readOnly: true });
const state = JSON.parse(db.prepare('SELECT data FROM user_data WHERE user_id=?').get('system-appearance-qa').data);
db.close();
const baseline = JSON.parse(fs.readFileSync(path.join(runtime, 'baseline.json'), 'utf8'));
const missing = s => s.tasks.filter(t => t.id.startsWith('missing-'));
assert.equal(missing(state).length, 7);
// Existing load normalization adds these empty fields (data.js task outcome/watering defaults).
// Compare every original field and require those added fields to stay empty; never fill measurements/dates.
assert.deepEqual(missing(state), missing(baseline).map(t => ({ ...t, doneNote: '', doneTime: '', wateringSessions: [] })),
  'Seven incomplete records must remain unchanged apart from existing empty-field normalization');
assert.equal(state.tasks.length, baseline.tasks.length, 'Completion and re-save must not create another task');
const matches = state.tasks.filter(t => t.id === 'overview-fertilizer');
assert.equal(matches.length, 1);
assert.equal(matches[0].status, 'done');
assert.equal(matches[0].cost, 50);
assert.equal(matches[0].costItems.length, 1);
assert.equal(matches[0].costItems[0].qty, 1);
assert.equal(state.stock.find(s => s.id === 'magic-stock').qty, 9);
const ctx = vm.createContext({ console, state, baseline, localStorage: { getItem: () => null, setItem() {} } });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/data.js'), 'utf8'), ctx);
const read = code => vm.runInContext(code, ctx);
for (const expression of [
  'plotFinance(s,"demo-plot-1").cost',
  'cycleFinance(s,"demo-cycle-active-0").cost',
  'taskFinance(s,t=>t.projectId==="overview-project-0").cost',
]) {
  const before = read('((s)=>' + expression + ')(baseline)');
  const after = read('((s)=>' + expression + ')(state)');
  assert.equal(after - before, 50);
  assert.equal(after, 250);
}
assert.equal(read('taskFinance(state,()=>true).cost-taskFinance(baseline,()=>true).cost'), 50);
console.log(JSON.stringify({ result: 'PASS', taskCountUnchanged: true, materialCost: 50,
  plotCost: 250, cycleCost: 250, projectCost: 250, stockBefore: 10, stockAfter: 9,
  missingRecordsUnchanged: 7, persistedVia: 'shipped Pages /api and Worker handlers, local SQLite' }, null, 2));
