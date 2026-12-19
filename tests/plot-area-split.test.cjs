const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const app = read('js/app.js');
const section = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));

function harness() {
  const fields = {
    f_plot: { value: 'd' }, f_plant: { value: 'คะน้า' }, f_start: { value: '2026-12-10' },
    f_cycle_area: { value: '2' }, f_round: { value: '2' }
  };
  const state = { plots: [{ id: 'd', name: 'D', sizeRai: 4 }],
    cycles: [{ id: 'kale', plotId: 'd', plant: 'คะน้า', startDate: '2026-11-01', status: 'active', round: 1 }],
    tasks: [{ id: 'work', plotId: 'd', cycleId: 'kale', status: 'done', cost: 7256, materialAreaRai: 4 }], projects: [] };
  let saved = 0, nextId = 0;
  const c = vm.createContext({ S: state, App: {}, document: { getElementById: id => fields[id], querySelectorAll: () => [] },
    uid: () => `new-${++nextId}`, saveState: () => { saved++; }, closeModal() {}, render() {},
    toast() {}, syncCycleAutoTasks: () => ({ touched: 0 }), nextCycleRound: () => 2,
    setModalFieldError: (input, message) => { input.error = message; },
    cycleFinance: (s, id) => { const cost=s.tasks.filter(t=>t.cycleId===id&&t.status==='done').reduce((n,t)=>n+t.cost,0);return {cost,revenue:0,net:-cost}; },
    taskRecordDate: t => t.date || '', taskHasActuals: t => t.status==='done', taskItemIsMaterial: () => false,
    notebookProjects: () => [] });
  const run = code => vm.runInContext(code, c);
  const data = read('js/data.js');
  run(data.slice(data.indexOf('function plotById('),data.indexOf('function stockById(')));
  run(section('App.submitCycle = function', '/* ---- stock forms ---- */'));
  return { c, fields, state, run, saves: () => saved };
}

test('a legacy cycle retains the whole plot until its own area is edited', () => {
  const h = harness();
  assert.equal(h.run('cycleAreaRai(S,S.cycles[0])'), 4);
  assert.equal(h.run("plotActiveAreaRai(S,'d')"), 4);
  assert.equal(h.state.cycles[0].areaRai, undefined);
});

test('one 4-rai plot accepts kale 2 rai and corn 2 rai without rewriting recorded work', () => {
  const h = harness();
  h.run("App.submitCycle({preventDefault(){}},'kale')");
  assert.equal(h.state.cycles[0].areaRai, 2);
  assert.equal(h.state.tasks[0].cost, 7256);
  assert.equal(h.state.tasks[0].materialAreaRai, 4);
  h.fields.f_plant.value = 'ข้าวโพด';
  h.fields.f_cycle_area.value = '3';
  h.run('App.submitCycle({preventDefault(){}})');
  assert.equal(h.state.cycles.length, 1);
  assert.match(h.fields.f_cycle_area.error, /เกินขนาดแปลง/);
  h.fields.f_cycle_area.value = '2';
  h.run('App.submitCycle({preventDefault(){}})');
  assert.equal(h.state.cycles.length, 2);
  assert.equal(h.state.cycles[1].plant, 'ข้าวโพด');
  assert.equal(h.run("plotActiveAreaRai(S,'d')"), 4);
  assert.equal(h.saves(), 2);
  assert.equal(h.state.tasks.length, 1);
});

test('the next crop form offers only the unallocated part of the plot', () => {
  const h = harness();
  h.fields.f_cycle_area_hint = { textContent: '' };
  h.c.fmtNum = String;
  h.c.App._cycleAreaAuto = true;
  h.c.App._cycleRoundAuto = true;
  h.c.App._cycleEditingId = '';
  h.run(section('App.cyclePlotChange = function', 'function cycleDateDeltaDays('));
  h.run('App.cyclePlotChange()');
  assert.equal(h.fields.f_cycle_area.value, '');
  assert.match(h.fields.f_cycle_area_hint.textContent, /แก้พื้นที่รอบเดิม/);
  h.state.cycles[0].areaRai = 2;
  h.run('App.cyclePlotChange()');
  assert.equal(h.fields.f_cycle_area.value, '2');
});

test('cycle notebook divides its existing finance by the planted area', () => {
  const h = harness();
  h.state.cycles[0].areaRai = 2;
  h.run(read('js/cycle-notebook.js'));
  const model = h.run('notebookModel(S.cycles[0])');
  assert.equal(model.area, 2);
  assert.equal(model.finance.cost, 7256);
  assert.equal(model.finance.cost / model.area, 3628);
});

test('new material work defaults to the selected crop area, not the whole plot', () => {
  const h = harness();
  h.state.cycles[0].areaRai = 2;
  h.fields.t_scope_plot = { checked: true };
  h.fields.t_plot = { value: 'd' };
  h.fields.t_cycle = { value: 'kale' };
  h.fields.t_material_area = { value: '', dataset: {} };
  h.c.App.costRateRefresh = () => {};
  h.run(section('App.costAreaSetPlot = function', 'App.costUseMeasured = function'));
  h.run('App.costAreaSetPlot()');
  assert.equal(h.fields.t_material_area.value, 2);
  h.fields.t_cycle.value = '__none__';
  h.run('App.costAreaSetPlot()');
  assert.equal(h.fields.t_material_area.value, 4);
});

test('a closed crop cannot reopen when another crop already occupies its area', () => {
  const h = harness();
  h.state.cycles[0].areaRai = 2;
  h.state.cycles[0].status = 'done';
  h.state.cycles.push({ id: 'corn', plotId: 'd', plant: 'ข้าวโพด', areaRai: 3, status: 'active' });
  const messages = [];
  h.c.toast = message => messages.push(message);
  h.c.rerender = () => {};
  h.run(section('App.reopenCycle = function', '/* ลบรอบที่เริ่มผิด'));
  h.run("App.reopenCycle('kale')");
  assert.equal(h.state.cycles[0].status, 'done');
  assert.equal(h.saves(), 0);
  assert.match(messages[0], /เกินขนาดแปลง/);
  h.state.cycles[1].areaRai = 2;
  h.run("App.reopenCycle('kale')");
  assert.equal(h.state.cycles[0].status, 'active');
  assert.equal(h.saves(), 1);
});

test('a plot cannot shrink below the area of its active crops', () => {
  const h = harness();
  h.state.cycles[0].areaRai = 2;
  h.state.cycles.push({ id: 'corn', plotId: 'd', plant: 'ข้าวโพด', areaRai: 2, status: 'active' });
  Object.assign(h.fields, { f_name: { value: 'D' }, f_size: { value: '3' }, f_status: { value: 'active' },
    f_lat: { value: '' }, f_lng: { value: '' } });
  h.run(section('App.submitPlot = function', 'let plotWaterZoneDraft'));
  h.run("App.submitPlot({preventDefault(){}},'d')");
  assert.equal(h.state.plots[0].sizeRai, 4);
  assert.equal(h.saves(), 0);
  assert.match(h.fields.f_size.error, /พื้นที่ของรอบ/);
});

test('a grouped material task cannot assign more area than a selected crop occupies', () => {
  const h = harness();
  h.state.cycles[0].areaRai = 2;
  h.state.plots.push({ id: 'e', name: 'E', sizeRai: 4 });
  h.state.cycles.push({ id: 'other', plotId: 'e', areaRai: 4, status: 'active' });
  const data = read('js/data.js');
  h.run(data.slice(data.indexOf('function taskPlotAllocations('), data.indexOf('function addTasksForPlots(')));
  assert.throws(() => h.run("taskPlotAllocations(S,{type:'spray'},[{plotId:'d',cycleId:'kale',areaRai:3},{plotId:'e',cycleId:'other',areaRai:1}])"), /ไม่เกินพื้นที่ปลูก/);
  assert.equal(h.state.tasks.length, 1);
});
