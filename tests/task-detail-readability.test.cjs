const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=file=>fs.readFileSync(file,'utf8');
function harness(){
  const modals=[];
  const ctx=vm.createContext({Date,console,localStorage:{getItem:()=>null,setItem(){}},document:{getElementById:()=>null},
    esc:v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c])),ic:()=>'',
    typeTag:()=>'',statusTag:()=>'',openModal:html=>modals.push(html),taskPhotos:()=>[],taskDonePhotosOf:()=>[],
    taskWateringDetailHtml:()=>'',taskWeatherPlot:()=>null,taskDoneDate:t=>t.doneDate||'',
    dateLabel:d=>d,unitLabel:u=>u,taskPlannedTime:t=>t.plannedTime||'',taskNeedsMaterialReview:t=>t.type==='fertilize'});
  const run=s=>vm.runInContext(s,ctx),app=source('js/app.js');
  run(source('js/data.js'));run(source('js/projects.js'));
  run(app.slice(app.indexOf('function materialRateFromArea('),app.indexOf('function taskRowHtml(')));
  run(app.slice(app.indexOf('function taskDetailOverviewHtml('),app.indexOf('App.stopTaskRepeat =')));
  run(`S.plots=[{id:'p',name:'แปลง A',sizeRai:10}];S.cycles=[{id:'c',plotId:'p',plant:'ข้าวโพด',round:2}];S.projects=[];S.stock=[];`);
  return {run,modals};
}

test('read-only detail highlights saved total once and preserves material/labor breakdown and guarded completion',()=>{
  const h=harness();h.run(`S.tasks=[{id:'t',title:'ใส่ปุ๋ย',type:'fertilize',status:'done',date:'2026-12-07',doneDate:'2026-12-08',plotId:'p',cycleId:'c',materialAreaRai:10,cost:150,revenue:0,costItems:[{name:'ปุ๋ย QA',category:'fertilizer',qty:1,unit:'กก',totalCost:50},{name:'ค่าแรง',category:'labor',totalCost:100}]}];const before=JSON.stringify(S);App.viewTask('t');App.viewTask('t');`);
  assert.equal(h.run('JSON.stringify(S)'),h.run('before'));
  const html=h.modals[0];assert.match(html,/ต้นทุนที่บันทึก/);assert.match(html,/150 <em>บาท/);
  assert.match(html,/รอบ 2/);assert.doesNotMatch(html,/แปลง แปลง/);
  assert.match(html,/ค่าแรง/);assert.match(html,/100 บาท/);assert.match(html,/50 บาท/);
  assert.match(html,/App\.modalTaskComplete\('t', true\)/);
  assert.match(html,/class="task-detail-view td-list"/,'edit-return detection remains supported');
  assert.doesNotMatch(html,/รายรับที่บันทึก|เวลา |2026-12-08 \(2026-12-08\)/);
});

test('planned and failed work never present an estimate as actual cost',()=>{
  const h=harness();
  for(const [status,execution,label] of [['planned',undefined,'งบประมาณตามแผน'],['failed',undefined,'งบเดิม · ไม่รวมต้นทุนจริง'],['failed','partial','ต้นทุนที่บันทึก']]){
    const html=h.run(`taskDetailOverviewHtml(${JSON.stringify({status,execution,date:'2026-12-08',cost:50})},null,null,null)`);
    assert.match(html,new RegExp(label));assert.match(html,/งานส่วนกลาง/);
  }
});

test('unknown amounts stay unknown, known zero and supported materials remain distinct',()=>{
  const h=harness();h.run(`S.tasks=[{id:'missing',status:'done',title:'รอตรวจ',cost:null,dataStatus:'pending',missingFields:['ปริมาณ','ค่าใช้จ่าย'],costItems:[{name:'ยังไม่ทราบ',category:'fertilizer',qty:null,totalCost:null,amountPending:true}]}];const before=JSON.stringify(S);App.viewTask('missing');`);
  assert.equal(h.run('JSON.stringify(S)'),h.run('before'));
  assert.match(h.modals[0],/ข้อมูลยังไม่ครบ/);assert.match(h.modals[0],/ยังมียอดรอระบุ/);assert.match(h.modals[0],/ยังไม่ระบุวัน/);
  assert.doesNotMatch(h.modals[0],/0 บาท|0 <em>บาท/);
  const pendingZero=h.run(`taskDetailOverviewHtml({status:'done',cost:0,costItems:[{amountPending:true}]},null,null,null)`);
  assert.match(pendingZero,/รอระบุยอด/);assert.doesNotMatch(pendingZero,/0 <em>บาท/);
  const supported=h.run(`taskDetailOverviewHtml({status:'done',cost:0,costItems:[{name:'วัสดุสนับสนุน',funding:'supported',amountPending:true,totalCost:0}]},null,null,null)`);
  assert.match(supported,/0 <em>บาท/);assert.match(supported,/วัสดุสนับสนุน 1 รายการ/);assert.doesNotMatch(supported,/ยังมียอดรอระบุ/);
});

test('detail escapes free text and retains positive revenue and both planned inspection actions',()=>{
  const h=harness();h.run(`S.tasks=[{id:'t',type:'inspect',status:'planned',title:'<img src=x>',cost:0,revenue:500,note:'<script>x</script>'}];App.viewTask('t');`);
  assert.match(h.modals[0],/&lt;img src=x&gt;/);assert.doesNotMatch(h.modals[0],/<img src=x>|<script>x/);
  assert.match(h.modals[0],/500 <em>บาท/);assert.match(h.modals[0],/App\.editTask\('t'\)/);assert.match(h.modals[0],/App\.modalTaskComplete\('t', true\)/);
});
