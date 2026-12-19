const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=name=>fs.readFileSync(name,'utf8');
function harness(){
  const calls=[];
  const ctx=vm.createContext({console,Date,window:{},localStorage:{getItem:()=>null,setItem(){}},
    document:{getElementById:()=>null,querySelector:()=>null,documentElement:{dataset:{theme:'light'}}},
    App:{},Auth:{session:{email:'qa@example.invalid'},syncState:'synced',setSyncStatus(state){this.syncState=state;}},
    Concept:{enabled:()=>true,go:key=>calls.push(['navigate',key])},renderHome:()=>'',render(){},route:{},LOCAL_SENSOR_PREVIEW:false,
    esc:v=>String(v??''),ic:()=>'',notebookIcon:()=>'',localDirty:()=>false,openModal(){}});
  const run=code=>vm.runInContext(code,ctx);
  for(const name of ['js/data.js','js/projects.js','js/project-workspace.js','js/farm-overview.js','js/magic-overview-bridge.js'])run(source(name));
  ctx.fixture=require('../qa/magic-overview/fixture.cjs').buildFixture();
  run('Object.assign(S,fixture);todayISO=()=>"2026-12-08";');
  return {run,ctx,calls};
}
test('Magic overview reads existing tasks, filters dates/plots, and never changes costs, stock or seven missing rows',()=>{
  const h=harness();h.run('const before=JSON.stringify(S);const initial=MagicOverviewBridge.snapshot();');
  assert.equal(h.run('initial.total'),5);assert.equal(h.run('initial.projects.length'),2);
  assert.equal(h.run('initial.done.length'),2);assert.equal(h.run('initial.overdue.length'),2);
  assert.equal(h.run('initial.projects[0].percent'),60);
  h.run('MagicOverviewBridge.actions.plotFilter("demo-plot-1");const filtered=MagicOverviewBridge.snapshot();');
  assert.equal(h.run('filtered.pending.length'),2);assert.equal(h.run('filtered.projects.length'),1);
  h.run('MagicOverviewBridge.actions.select("2026-12-09");');
  assert.equal(h.run('MagicOverviewBridge.snapshot().selected'),'2026-12-09');
  assert.equal(h.run('JSON.stringify(S)===before'),true);
  h.run('S.projects.push({id:"central-project",name:"งานส่วนกลาง",status:"active"});MagicOverviewBridge.actions.plotFilter("__central__");');
  assert.equal(h.run('MagicOverviewBridge.snapshot().projects.some(p=>p.id==="central-project")'),true);
});
test('completion delegates to canonical guard: materials open review, normal work opens completion, closed/done tasks do nothing',()=>{
  const h=harness();h.ctx.actions=[];
  h.run('App.reviewTaskCompletion=id=>actions.push(["review",id]);App.modalTaskComplete=id=>actions.push(["complete",id]);const before=JSON.stringify(S);');
  h.run('MagicOverviewBridge.actions.complete("overview-fertilizer");MagicOverviewBridge.actions.complete("overview-moisture");MagicOverviewBridge.actions.complete("overview-done-a-0");MagicOverviewBridge.actions.complete("missing-1");');
  assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.actions)),[['review','overview-fertilizer'],['complete','overview-moisture']]);
  assert.equal(h.run('JSON.stringify(S)===before'),true);
});
test('new entry inherits selected date/plot but does not create records until original form confirms',()=>{
  const h=harness();h.ctx.calls=[];h.run('App.modalTask=(...args)=>calls.push(args);const before=JSON.stringify(S);MagicOverviewBridge.actions.plotFilter("demo-plot-2");MagicOverviewBridge.actions.select("2026-12-10");MagicOverviewBridge.actions.record();');
  assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.calls)),[['2026-12-10',{status:'done',plotId:'demo-plot-2'}]]);
  h.run('calls.length=0;MagicOverviewBridge.actions.plotFilter("__central__");MagicOverviewBridge.actions.record();MagicOverviewBridge.actions.plan();');
  assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.calls)),[['2026-12-10',{status:'done',scope:'farm'}],['2026-12-10',{scope:'farm'}]]);
  assert.equal(h.run('JSON.stringify(S)===before'),true);
});
test('absent plan progress/time stay absent and partial outcomes retain shared wording',()=>{
  const h=harness();assert.ok(h.run('MagicOverviewBridge.snapshot().pending.every(t=>!t.time)'));
  h.run('S.tasks.forEach(t=>{t.planTracked=false;t.status="done";t.source="manual";});S.tasks[0].status="failed";S.tasks[0].doneDate="2026-12-08";S.tasks[0].execution="partial";S.tasks[0].cost=25;const snapshot=MagicOverviewBridge.snapshot();');
  assert.equal(h.run('snapshot.projects[0].percent'),null);
  assert.match(h.run('snapshot.failed[0].statusText'),/ทำบางส่วน/);
  assert.ok(h.run('snapshot.pending.every(t=>!t.time)'));
});
test('re-rendering and unchanged resave after confirmation count material and stock once',()=>{
  const h=harness();h.run('const missingBefore=JSON.stringify(S.tasks.filter(t=>t.id.startsWith("missing-")));const before=cycleFinance(S,"demo-cycle-active-0").cost;const t=S.tasks.find(t=>t.id==="overview-fertilizer");updateTask(S,t.id,{...t,status:"done",doneDate:"2026-12-08"},"replace");MagicOverviewBridge.snapshot();MagicOverviewBridge.snapshot();updateTask(S,t.id,{...t},"keep");');
  assert.equal(h.run('cycleFinance(S,"demo-cycle-active-0").cost-before'),50);
  assert.equal(h.run('S.stock[0].qty'),9);
  assert.equal(h.run('S.tasks.filter(t=>t.id==="overview-fertilizer").length'),1);
  assert.equal(h.run('JSON.stringify(S.tasks.filter(t=>t.id.startsWith("missing-")))===missingBefore'),true);
});
test('production entry never imports the optional copy or its bundle',()=>{
  assert.doesNotMatch(source('index.html'),/magic-overview|dist-overview/);
  assert.doesNotMatch(source('js/magic-overview-bridge.js'),/\b(addTask|updateTask|toggleTaskDone|saveState|consumeStock|fetch)\s*\(/);
});
