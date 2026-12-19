const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
function harness() {
  const calls=[],ctx=vm.createContext({Date,console,localStorage:{getItem:()=>null,setItem(){}},document:{getElementById:()=>null,querySelector:()=>null},setTimeout(){},
    Auth:{session:{email:'test@local.invalid'},setSyncStatus(state){this.syncState=state;}},Concept:{enabled:()=>true},renderHome:()=>'',render(){},route:{},
    esc:v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c])),ic:()=>'',notebookIcon:()=>'',localDirty:()=>false,openModal:html=>calls.push(html)});
  const run=s=>vm.runInContext(s,ctx);
  run(source('js/data.js'));run(source('js/projects.js'));run(source('js/project-workspace.js'));run(source('js/farm-overview.js'));
  ctx.fixture=require('../qa/farm-overview/fixture.cjs').buildOverviewDemo();run('Object.assign(S,fixture);todayISO=()=>"2026-11-27";');
  return {ctx,run,calls};
}
test('day selection uses actual completion date; overdue, failed, undated and future work stay distinct',()=>{
  const h=harness();h.run(`S.tasks=[{id:'moved',status:'done',date:'2026-11-25',doneDate:'2026-11-27'}, {id:'plan',status:'planned',date:'2026-11-27'}, {id:'late',status:'planned',date:'2026-11-26'}, {id:'future',status:'planned',date:'2026-11-28'}, {id:'failed',status:'failed',date:'2026-11-27'}, {id:'undated',status:'planned',date:''}];const m=overviewModel(S,'2026-11-27','2026-11-27');`);
  for(const [key,expected] of Object.entries({onDay:3,pending:1,done:1,failed:1,overdue:1,upcoming:1,undated:1}))assert.equal(h.run(`m.${key}.length`),expected);
  assert.equal(h.run(`overviewModel(S,'2026-11-25','2026-11-27').done.length`),0);
  assert.equal(h.run(`overviewModel(S,'2026-11-28','2026-11-27').overdue.length`),1);
  assert.equal(h.run(`overviewModel(S,'2026-11-25','2026-11-27').upcoming.some(t=>t.id==='late')`),false);
});
test('week navigation handles months, leap days and Buddhist-year labels without UTC day drift',()=>{
  const h=harness();assert.equal(h.run(`overviewWeek('2027-01-01').join(',')`),'2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03');
  assert.equal(h.run(`overviewOffset('2026-11-27',7)`),'2026-12-04');assert.equal(h.run(`overviewOffset('2024-02-28',1)`),'2024-02-29');
  assert.equal(h.run(`overviewValidDate('2026-02-30')`),false);assert.equal(h.run(`overviewValidDate('2026-13-01')`),false);
  assert.match(h.run(`overviewDate('2026-11-27',true)`),/2569/);
});
test('compact days keep their full accessible date and month context, including a year boundary',()=>{
  const h=harness();
  assert.match(h.run("overviewWeekTitle(overviewWeek('2026-11-18'))"),/พฤศจิกายน 2569/);
  const html=h.run("overviewWeekHtml('2027-01-01','2026-12-31')");
  assert.match(html,/28 ธ.ค. – 3 ม.ค./);
  assert.match(html,/aria-pressed="true"[^>]*aria-label="[^"]*1 มกราคม 2570[^"]*"[^>]*><span>ศ.<\/span><b>1<\/b>/);
  assert.equal((html.match(/class="fo-day[ "]/g)||[]).length,7);
});
test('day progress counts only completed work in the filtered day and omits empty days',()=>{
  const h=harness();
  h.run(`S.tasks=['done','failed','planned','done'].map((status,i)=>({
    status,id:String(i),date:'2026-11-27',doneDate:'2026-11-27',plotId:i===3?'other':'picked'
  })); const scoped=overviewFilteredState(S,'picked');`);
  assert.match(h.run("overviewDayProgress(overviewModel(scoped,todayISO(),todayISO()))"),/33%/);
  assert.equal(h.run("overviewDayProgress(overviewModel(scoped,'2026-11-29',todayISO()))"),'');
});
test('overview shows each crop age from its own planting date, independent of the selected work day',()=>{
  const h=harness();
  h.run(`S.plots=[{id:'mixed',name:'แปลง D',sizeRai:4,status:'active'}];
    S.cycles=[
      {id:'corn',plotId:'mixed',plant:'ข้าวโพด',round:1,areaRai:2,startDate:'2026-11-27',status:'active'},
      {id:'kale',plotId:'mixed',plant:'คะน้า',round:2,areaRai:2,startDate:'2026-11-17',status:'active'},
      {id:'unknown',plotId:'mixed',plant:'พืชใหม่',round:3,areaRai:0,startDate:'2026-02-30',status:'active'},
      {id:'future',plotId:'mixed',plant:'พืชทดลอง',round:4,areaRai:0,startDate:'2026-12-01',status:'active'}
    ];const before=JSON.stringify(S);const html=overviewPlotsHtml(overviewModel(S,'2026-11-10','2026-11-27'));`);
  const html=h.run('html');
  const rows=[...html.matchAll(/<span class="fo-plot-crop">([\s\S]*?)(?=<span class="fo-plot-crop">|<\/button>)/g)].map(row=>row[1]);
  assert.equal(rows.length,4);
  assert.match(rows[0],/<b>ข้าวโพด<\/b><small>รอบ 1 · 2 ไร่<\/small>[\s\S]*?อายุวันนี้<\/span> <b>0 วัน<\/b>/);
  assert.match(rows[1],/<b>คะน้า<\/b><small>รอบ 2 · 2 ไร่<\/small>[\s\S]*?อายุวันนี้<\/span> <b>10 วัน<\/b>/);
  assert.match(rows[2],/พืชใหม่[\s\S]*?ยังไม่ระบุวันปลูก/);
  assert.match(rows[3],/พืชทดลอง[\s\S]*?เริ่มปลูก 1 ธ\.ค\./);
  assert.doesNotMatch(html,/NaN|Invalid Date/);
  assert.equal(h.run('JSON.stringify(S)===before'),true);
});
test('home and project lists read the same tasks without changing money, stock or saved state',()=>{
  const h=harness();h.run('const before=JSON.stringify(S);const first=renderHome();FarmOverview.select("2026-11-28");const second=renderHome();FarmOverview.projectTasks("overview-project-0","done");');
  assert.equal(h.run('JSON.stringify(S)===before'),true);
  assert.match(h.run('first'),/ทำแล้ว 2 จาก 5 งาน/);assert.match(h.run('first'),/ทำแล้ว 6 กิจกรรม/);assert.match(h.run('second'),/งานวันที่ 28/);
  assert.match(h.run('second'),/งานตามแผน 0\/4 งาน · 0%/);assert.match(h.calls[0],/overview-done-a-5/);assert.doesNotMatch(h.calls[0],/data-task-id="overview-fertilizer"/);
  h.run('FarmOverview.projectTasks("overview-project-0","remaining")');assert.match(h.calls[1],/data-task-id="overview-fertilizer"/);
});
test('material circle from overview opens review and cancellation leaves totals and reservations unchanged',()=>{
  const h=harness(),app=source('js/app.js');h.ctx.reviewCalls=[];
  h.run('let taskEditReturnToDetail=false;App.modalTask=(date,preset)=>reviewCalls.push({date,preset});');
  const start=app.indexOf('App.reviewTaskCompletion =');h.run(app.slice(start,app.indexOf('\n};',start)+3));
  h.run(`const before=JSON.stringify(S);const html=overviewTaskRow(S.tasks.find(t=>t.id==='overview-fertilizer'));App.completeTaskFromCircle('overview-fertilizer');`);
  assert.equal(h.ctx.reviewCalls[0].preset.completionReview,true);assert.equal(h.run('JSON.stringify(S)===before'),true);
  assert.match(h.run('html'),/App.completeTaskFromCircle/);assert.match(h.run('html'),/ตรวจปริมาณและต้นทุน/);
});
test('confirmed material work contributes once to plot, cycle and project and repeated reads or edits never deduct again',()=>{
  const h=harness();h.run(`const id='overview-fertilizer',t=S.tasks.find(t=>t.id===id),stock=S.stock.find(s=>s.id==='demo-stock-1'),beforeStock=stock.qty;
    updateTask(S,id,{...t,status:'done',doneDate:'2026-11-27',costItems:[{stockId:stock.id,name:stock.name,category:'fertilizer',qty:0.5,unit:stock.unit}]},'replace');
    FarmOverview.recordSaved([id]);renderHome();renderHome();FarmOverview.projectTasks(t.projectId,'done');`);
  for(const expr of [`plotFinance(S,'demo-plot-1').cost`,`cycleFinance(S,'demo-cycle-active-0').cost`,`projectCosts(projectById('overview-project-0')).cost`])assert.equal(h.run(expr),525);
  assert.equal(h.run('beforeStock-stock.qty'),1);assert.equal(h.run('stock.openQty'),0.5);assert.equal(h.run(`S.tasks.filter(t=>t.id===id).length`),1);
  h.run(`const saved=JSON.stringify(S);updateTask(S,id,{...t},'keep');`);
  assert.equal(h.run('stock.qty'),19);assert.equal(h.run(`cycleFinance(S,'demo-cycle-active-0').cost`),525);
});
test('save feedback only claims cloud success after acknowledgement, not pending, offline, failure or stale synced state',()=>{
  const h=harness(),status=opts=>h.run(`overviewSaveStatus(${JSON.stringify({hasSession:true,...opts})}).tone`);
  assert.equal(status({state:'synced',dirty:false}),'synced');assert.equal(status({state:'synced',dirty:true}),'pending');
  for(const state of ['pending','checking','offline'])assert.equal(status({state}),'pending');
  for(const state of ['error','conflict','reauth'])assert.equal(status({state}),'error');
  assert.equal(status({state:'synced',failed:true}),'error');assert.equal(status({state:'synced',preview:true}),'local');
  h.run('FarmOverview.recordSaved(["overview-fertilizer"]);Auth.session.email="different@local.invalid";');assert.equal(h.run('FarmOverview.receiptHtml()'),'');
});
test('empty data, missing dates and special characters render safely without manufactured projects or overdue work',()=>{
  const h=harness();h.run(`S.plots=[];S.cycles=[];S.tasks=[];S.projects=[];const empty=renderHome();`);
  const emptyDay=h.run('empty').match(/id="overviewToday">([\s\S]*?)<\/section>/)[1];
  assert.match(emptyDay,/ยังไม่มีงานในวันที่เลือก/);
  assert.match(emptyDay,/onclick="FarmOverview\.plan\(\)"> วางแผนงาน/);
  assert.doesNotMatch(emptyDay,/ทำแล้ว 0 จาก 0|เหลือ 0 งาน|fo-day-progress/);
  assert.match(h.run('empty'),/ยังไม่มีโครงการ/);
  assert.doesNotMatch(h.run('empty'),/class="fo-overdue"/);
  h.run(`const unsafe=overviewTaskRow({id:'x"',title:'<img src=x>',status:'planned'});`);assert.match(h.run('unsafe'),/&lt;img src=x&gt;/);assert.doesNotMatch(h.run('unsafe'),/<img src=x>/);
});
test('optional planned time survives edits and serialization, clears fully, and never falls back to actual completion time',()=>{
  const h=harness();
  h.run(`const t=S.tasks.find(t=>t.id==='overview-moisture');t.doneTime='17:45';const stockBefore=JSON.stringify(S.stock);`);
  assert.doesNotMatch(h.run('overviewTaskRow(t)'),/17:45|fo-task-detail[^>]*><span>/);
  h.run(`updateTask(S,t.id,{time:'09:15'},'keep');Object.assign(S,JSON.parse(JSON.stringify(S)));`);
  assert.match(h.run(`overviewTaskRow(S.tasks.find(t=>t.id==='overview-moisture'))`),/09:15/);
  h.run(`updateTask(S,'overview-moisture',{time:''},'keep');`);
  assert.doesNotMatch(h.run(`overviewTaskRow(S.tasks.find(t=>t.id==='overview-moisture'))`),/09:15|17:45|fo-task-detail[^>]*><span>/);
  for(const value of ['','24:00','12:60','9:15','09:15:00',null])assert.equal(h.run(`taskPlannedTime({time:${JSON.stringify(value)}})`),'');
  assert.equal(h.run(`taskPlannedTime({time:'00:00'})`),'00:00');
  assert.equal(h.run(`taskPlannedTime({time:'23:59'})`),'23:59');
  assert.equal(h.run('JSON.stringify(S.stock)===stockBefore'),true);
});
test('overview fixture has no invented times and cleanup preserves user times, costs and unrelated tasks',()=>{
  const fixture=require('../qa/farm-overview/fixture.cjs').buildOverviewDemo();
  assert.ok(fixture.tasks.every(t=>!t.time&&!t.doneTime));
  const {removeSampleTimes}=require('../qa/farm-overview/remove-sample-times.cjs');
  const state={tasks:[{id:'overview-moisture',time:'08:30',cost:12},{id:'overview-fertilizer',time:'09:15',doneTime:'11:20'}, {id:'overview-done-a-0',doneTime:'07:00'}, {id:'real-task',time:'08:30',doneTime:'07:00'}]};
  removeSampleTimes(state);removeSampleTimes(state);
  assert.deepEqual(state.tasks,[{id:'overview-moisture',cost:12},{id:'overview-fertilizer',time:'09:15',doneTime:'11:20'},{id:'overview-done-a-0'},{id:'real-task',time:'08:30',doneTime:'07:00'}]);
});

test('main overview plot selection scopes tasks, day counts and linked projects without mutating saved data',()=>{
  const h=harness();h.ctx.mainFixture=require('../qa/main-overview/fixture.cjs').buildFixture();
  h.run(`Object.assign(S,mainFixture);todayISO=()=>"2026-12-08";const before=JSON.stringify(S);
    FarmOverview.filter('demo-plot-1');const filtered=overviewFilteredState(S,FarmOverview.selectedPlot);const html=renderHome();`);
  assert.equal(h.run(`filtered.tasks.every(t=>t.plotId==='demo-plot-1')`),true);
  assert.equal(h.run(`filtered.plots.length`),1);
  assert.equal(h.run(`filtered.projects.length`),1);
  assert.match(h.run('html'),/วันอังคารที่ 8 ธันวาคม 2569 · 3 งาน/);
  assert.doesNotMatch(h.run('html'),/data-task-id="overview-measure"/);
  h.run(`FarmOverview.filter('__central__');const central=overviewFilteredState(S,FarmOverview.selectedPlot);`);
  assert.equal(h.run(`central.tasks.every(t=>!t.plotId)`),true);
  assert.equal(h.run('central.plots.length'),0);
  h.run(`FarmOverview.filter('no-such-plot')`);assert.equal(h.run('FarmOverview.selectedPlot'),'');
  assert.equal(h.run('JSON.stringify(S)===before'),true);
  assert.equal(h.run(`S.tasks.filter(t=>t.id.startsWith('missing-')&&!t.date).length`),7);
});

test('main recording inherits selected day and plot or central scope and preserves canonical forms',()=>{
  const h=harness();h.ctx.entryCalls=[];
  h.run(`App.modalTask=(date,preset)=>entryCalls.push({date,preset});const before=JSON.stringify(S);
    FarmOverview.select('2026-11-28');FarmOverview.filter('demo-plot-2');FarmOverview.record();
    FarmOverview.plan();FarmOverview.filter('__central__');FarmOverview.record();
    FarmOverview.select('2026-11-27');FarmOverview.record();`);
  assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.entryCalls)),[
    {date:'2026-11-28',preset:{status:'planned',plotId:'demo-plot-2'}},

    {date:'2026-11-28',preset:{plotId:'demo-plot-2'}},
    {date:'2026-11-28',preset:{status:'planned',scope:'farm'}},
    {date:'2026-11-27',preset:{status:'done',scope:'farm'}}
  ]);
  assert.equal(h.run('JSON.stringify(S)===before'),true);
});

test('plan progress remains unknown without planned tasks and partial outcomes never become completed',()=>{
  const h=harness();h.run(`S.tasks=[{id:'partial',title:'งานทำบางส่วน',status:'failed',doneOutcome:'partial',doneDate:'2026-11-27',date:'2026-11-26',projectId:'overview-project-0'}];const html=renderHome();`);
  assert.match(h.run('html'),/ทำแล้ว 0 จาก 1 งาน/);
  assert.match(h.run('html'),/ทำบางส่วน/);
  assert.match(h.run('html'),/ยังไม่มีงานตามแผนสำหรับคำนวณ/);
  assert.doesNotMatch(h.run('html'),/null%|undefined%|NaN%|value="100"/);
});

test('trend follows actual dates across years and never joins across an empty month',()=>{
  const h=harness();
  h.run(`S.tasks=[
    {id:'a',status:'done',date:'2026-10-31',doneDate:'2026-11-02',cost:20,revenue:70},
    {id:'b',status:'failed',execution:'partial',date:'2027-01-02',cost:5},
    {id:'c',status:'planned',date:'2027-01-03',cost:99},
    {id:'d',status:'done',date:'2027-01-17',cost:99},
    {id:'e',status:'done',date:'2026-11-31',cost:99}
  ]; const m=overviewTrend(S,'2027-01-10',3);`);
  assert.equal(h.run("m.rows.map(r=>r.key).join(',')"),'2026-11,2026-12,2027-01');
  assert.equal(h.run('m.total.revenue'),70);
  assert.equal(h.run('m.total.cost'),25);
  assert.equal(h.run('m.total.net'),45);
  const graph=h.run('overviewTrendGraph(m.rows)');
  assert.match(graph,/ธ.ค. 2569 · ไม่มีรายการ/);
  assert.doesNotMatch(graph,/fo-curve|NaN|Infinity/);
});
test('zero-amount work stays visible in its own plot and reading trends leaves data untouched',()=>{
  const h=harness();
  h.run(`S.tasks=[{id:'a',plotId:'p',status:'done',date:'2026-11-02',cost:0,revenue:0},
    {id:'b',plotId:'q',status:'done',date:'2026-11-10',cost:240}];
    const snapshot=JSON.stringify(S);
    const chart=id=>overviewTrend(overviewFilteredState(S,id),'2026-11-27',12);`);
  assert.equal(h.run("chart('p').total.cost"),0);
  assert.equal(h.run("chart('p').rows[11].recorded"),true);
  assert.doesNotMatch(h.run("overviewTrendGraph(chart('p').rows)"),/NaN|Infinity|fo-trend-empty/);
  assert.match(h.run("overviewTrendGraph(chart('empty').rows)"),/fo-trend-empty/);
  assert.equal(h.run('JSON.stringify(S)===snapshot'),true);
});

test('chart disclosure keeps its open state when the range rerenders and reuses one set of totals',()=>{
  const h=harness(),panel={dataset:{},outerHTML:'',removeAttribute(){}},label={textContent:''},attrs={};
  h.ctx.trigger={closest:()=>panel,setAttribute:(name,value)=>{attrs[name]=value;},querySelector:()=>label};
  h.ctx.document.getElementById=id=>id==='overviewFinance'?panel:null;
  assert.match(h.run('renderHome()'),/data-chart-open="false"[\s\S]*?aria-controls="overviewTrendDetail" aria-expanded="false"[\s\S]*?ดูกราฟเต็ม/);
  h.run('FarmOverview.toggleChart(trigger);FarmOverview.range(3);');
  assert.equal(attrs['aria-expanded'],'true');
  assert.equal(label.textContent,'ย่อกราฟ');
  assert.match(panel.outerHTML,/data-chart-open="true"[\s\S]*?data-span="3" aria-pressed="true"/);
  assert.equal((panel.outerHTML.match(/class="fo-summary"/g)||[]).length,1);
  assert.doesNotMatch(panel.outerHTML,/data-chart-entry/);
  h.run('FarmOverview.toggleChart(trigger);');
  assert.equal(attrs['aria-expanded'],'false');
  assert.equal(label.textContent,'ดูกราฟเต็ม');
  assert.match(h.run('renderHome()'),/data-chart-open="false"[\s\S]*?data-span="3" aria-pressed="true"/);
});

test('home puts the schedule before the finance controls and highlights pending sync near the header',()=>{
  const h=harness();
  const pending=h.run("Auth.syncState='pending';renderHome()");
  const notice=pending.indexOf('id="overviewSyncNotice"');
  const schedule=pending.indexOf('class="fo-schedule"');
  assert.ok(notice>0 && notice<schedule && schedule<pending.indexOf('id="overviewFinance"'));
  assert.match(pending,/id="overviewSyncNotice" class="fo-sync-notice" data-tone="pending" >[\s\S]*?รอซิงก์/);
  assert.match(h.run("Auth.syncState='synced';renderHome()"),/id="overviewSyncNotice" class="fo-sync-notice" data-tone="synced" hidden>/);
});
