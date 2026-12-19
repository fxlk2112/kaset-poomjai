"use strict";

// Home is a read model of canonical activities. It never writes costs or stock.
function overviewValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const d = new Date(value + 'T12:00:00');
  return !Number.isNaN(d.getTime()) && overviewISO(d) === value;
}
function overviewISO(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function overviewOffset(date, days) { const d=new Date(date+'T12:00:00'); d.setDate(d.getDate()+days); return overviewISO(d); }
function overviewWeek(date) {
  const d=new Date(date+'T12:00:00'), start=overviewOffset(date,-((d.getDay()+6)%7));
  return Array.from({length:7},(_,i)=>overviewOffset(start,i));
}
function overviewDate(date, full=false) {
  return new Date(date+'T12:00:00').toLocaleDateString('th-TH',full ? {weekday:'long',day:'numeric',month:'long',year:'numeric'} : {day:'numeric',month:'short'});
}
function overviewCropAge(startDate,today) {
  if(!overviewValidDate(startDate)||!overviewValidDate(today))return {label:'ยังไม่ระบุวันปลูก',known:false};
  const days=Math.round((new Date(today+'T12:00:00')-new Date(startDate+'T12:00:00'))/86400000);
  if(days<0)return {label:'เริ่มปลูก '+overviewDate(startDate),known:false};
  return {label:'อายุวันนี้ '+days+' วัน',known:true};
}
function overviewTaskDate(t) { return ['done','failed'].includes(t.status) ? taskRecordDate(t) : t.date; }
function overviewTaskSort(a,b) {
  return String(overviewTaskDate(a)||'').localeCompare(String(overviewTaskDate(b)||'')) || String(a.time||'').localeCompare(String(b.time||'')) || String(a.id).localeCompare(String(b.id));
}
function overviewModel(state, selected, today) {
  const tasks=(state.tasks||[]).slice().sort(overviewTaskSort);
  const onDay=tasks.filter(t=>overviewTaskDate(t)===selected);
  const pending=t=>t.status==='planned';
  return {
    selected, today, onDay, pending:onDay.filter(pending), done:onDay.filter(t=>t.status==='done'), failed:onDay.filter(t=>t.status==='failed'),
    overdue:tasks.filter(t=>pending(t)&&overviewValidDate(t.date)&&t.date<today),
    upcoming:tasks.filter(t=>pending(t)&&overviewValidDate(t.date)&&t.date>selected&&t.date>=today),
    undated:tasks.filter(t=>pending(t)&&!overviewValidDate(t.date)),
    projects:(state.projects||[]).filter(p=>p.status!=='done'),
    plots:(state.plots||[]).filter(p=>p.status==='active'), cycles:activeCycles(state)
  };
}
function overviewFilteredState(state, plotId='') {
  if(!plotId)return state;
  const tasks=state.tasks.filter(t=>plotId==='__central__'?!t.plotId:t.plotId===plotId);
  const linked=new Set(tasks.map(t=>t.projectId).filter(Boolean));
  return {...state,tasks,plots:state.plots.filter(p=>p.id===plotId),cycles:state.cycles.filter(c=>c.plotId===plotId),
    projects:(state.projects||[]).filter(p=>(plotId==='__central__'?!p.plotId:p.plotId===plotId)||linked.has(p.id))};
}
function overviewAction(name,...args) { return esc('FarmOverview.'+name+'('+args.map(a=>JSON.stringify(a)).join(',')+')'); }
function overviewApp(name,...args) { return esc('App.'+name+'('+args.map(a=>JSON.stringify(a)).join(',')+')'); }
function overviewContext(t,{compact=false}={}) {
  const plot=plotById(S,t.plotId), cycle=cycleById(S,t.cycleId), project=projectById(t.projectId), parts=[];
  if(plot)parts.push(`<button onclick="${overviewAction('plot',plot.id)}">${esc(plot.name)}</button>`);
  else parts.push('<span>งานส่วนกลาง</span>');
  if(cycle&&(!compact||!project||!projectHasExperiment(project)))parts.push(`<button onclick="${overviewAction('cycle',cycle.id)}">รอบ ${esc(cycle.round||'—')}</button>`);
  if(project&&(!compact||!cycle||projectHasExperiment(project)))parts.push(`<button onclick="${overviewAction('project',project.id)}">${esc(projectCode(project))}</button>`);
  return `<div class="fo-context">${parts.join('<span aria-hidden="true">·</span>')}</div>`;
}
function overviewTaskRow(t,{future=false}={}) {
  const time=['done','failed'].includes(t.status)?t.doneTime:taskPlannedTime(t);
  const review=t.status==='planned'&&taskNeedsMaterialReview(t);
  const label=t.title+' · '+(plotById(S,t.plotId)?.name||'งานส่วนกลาง');
  return `<article class="fo-task${future?' fo-task-future':''}" data-task-id="${esc(t.id)}">
    ${future?`<button class="fo-date-badge" aria-label="${esc('ดูงานวันที่ '+overviewDate(t.date))}" onclick="${overviewAction('select',t.date)}">${overviewDate(t.date)}</button>`:taskCompletionCircleHtml({...t,title:label},{locked:projectById(t.projectId)?.status==='done'})}
    <div class="fo-task-main"><button class="fo-task-title" onclick="${overviewApp('viewTask',t.id)}">${esc(t.title)}</button>${overviewContext(t,{compact:true})}${review?'<span class="fo-review">ตรวจปริมาณและต้นทุน</span>':''}${t.status!=='planned'?`<span class="fo-task-status">${esc(taskStatusText(t))}</span>`:''}</div>
    <button class="fo-task-detail" aria-label="${esc('ดูรายละเอียด: '+label)}" onclick="${overviewApp('viewTask',t.id)}">${/^\d{2}:\d{2}$/.test(time||'')?`<span>${ic('clock')}${esc(time)}</span>`:''}${ic('chevron')}</button>
  </article>`;
}
function overviewWeekTitle(week) {
  const start=week[0], end=week[6];
  if(start.slice(0,7)===end.slice(0,7)) {
    return new Date(start+'T12:00:00').toLocaleDateString('th-TH',{month:'long',year:'numeric'});
  }
  return overviewDate(start)+' – '+overviewDate(end);
}
function overviewDayProgress(model) {
  const total=model.onDay.length;
  if(!total)return '';
  const percent=Math.round(100*model.done.length/total);
  return `<span class="fo-day-progress" aria-hidden="true"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/><circle cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="${percent} 100"/></svg>${percent}%</span>`;
}
function overviewWeekHtml(selected,today) {
  const week=overviewWeek(selected),days=['จ.','อ.','พ.','พฤ.','ศ.','ส.','อา.'];
  const tasks=overviewFilteredState(S,FarmOverview.selectedPlot).tasks;
  return `<section class="fo-week" aria-label="เลือกวันและแปลง">
    <div class="fo-week-top"><div class="fo-week-controls"><button aria-label="สัปดาห์ก่อนหน้า" onclick="${overviewAction('shift',-7)}">${ic('chevron')}</button><strong>${overviewWeekTitle(week)}</strong><button aria-label="สัปดาห์ถัดไป" onclick="${overviewAction('shift',7)}">${ic('chevron')}</button>${selected!==today?'<button class="fo-today-button" onclick="FarmOverview.select(todayISO())">กลับวันนี้</button>':''}</div>
    <label class="fo-filter"><span class="fo-sr">เลือกแปลง</span><select aria-label="เลือกแปลง" onchange="FarmOverview.filter(this.value)"><option value="">ทุกแปลง</option><option value="__central__" ${FarmOverview.selectedPlot==='__central__'?'selected':''}>งานส่วนกลาง</option>${S.plots.map(p=>`<option value="${esc(p.id)}" ${FarmOverview.selectedPlot===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label></div>
    <div class="fo-days" role="group" aria-label="วันในสัปดาห์">${week.map((date,i)=>{
      const list=tasks.filter(t=>overviewTaskDate(t)===date),label=overviewDate(date,true)+' · '+list.length+' งาน';
      return `<button class="fo-day${date===selected?' selected':''}" aria-pressed="${date===selected}" ${date===today?'aria-current="date"':''} aria-label="${esc(label)}" title="${esc(label)}" onclick="${overviewAction('select',date)}"><span>${days[i]}</span><b>${Number(date.slice(-2))}</b><small>${date===today?'วันนี้':list.length?list.length+' งาน':'ไม่มีงาน'}</small><span class="fo-day-dots" aria-hidden="true">${list.slice(0,3).map(t=>`<i class="${t.status==='done'?'done':t.status==='failed'?'failed':'pending'}"></i>`).join('')}</span></button>`;
    }).join('')}</div></section>`;
}
function overviewProjectsHtml(projects) {
  return `<section class="fo-card fo-projects" id="overviewProjects"><header class="fo-section-head"><h2>${ic('briefcase')}โครงการที่กำลังทำ</h2><button class="fo-link" onclick="Concept.go('projects')">ดูทั้งหมด ${ic('chevron')}</button></header>
    ${projects.slice(0,FarmOverview.allProjects?projects.length:3).map(p=>{
      const plan=projectPlanProgress(p),counts=projectCounts(p);
      return `<article class="fo-project"><button class="fo-project-title" onclick="${overviewAction('project',p.id)}"><span><strong>${esc(p.name)}</strong><small>${esc(projectCode(p))}</small></span>${ic('chevron')}</button>
        ${plan.percent===null?'<p class="fo-muted">ยังไม่มีงานตามแผนสำหรับคำนวณ</p>':`<button class="fo-progress-caption" onclick="${overviewAction('projectTasks',p.id,'remaining')}"><span>งานตามแผน ${plan.done}/${plan.total} งาน · ${plan.percent}%</span><span>ดูงาน ${ic('chevron')}</span></button><progress max="100" value="${plan.percent}" aria-label="งานตามแผนที่ทำแล้ว: ${esc(p.name)}"></progress>`}
        ${counts.done!==plan.done||counts.pendingData||counts.failed?`<p class="fo-project-note">ทำแล้ว ${counts.done} กิจกรรม${counts.pendingData?' · รอเติมข้อมูล '+counts.pendingData+' รายการ':''}${counts.failed?' · ทำบางส่วน / ไม่สำเร็จ '+counts.failed+' งาน':''}</p>`:''}</article>`;
    }).join('')||'<div class="fo-empty"><p>ยังไม่มีโครงการในกลุ่มนี้</p><button class="fo-link" onclick="App.projectCreateModal()">เริ่มจากเรื่องที่จะทำ</button></div>'}
    ${projects.length>3?`<button class="fo-more" onclick="FarmOverview.allProjects=!FarmOverview.allProjects;render()">${FarmOverview.allProjects?'ย่อรายการ':'ดูอีก '+(projects.length-3)+' โครงการ'}</button>`:''}</section>`;
}
function overviewPlotsHtml(model) {
  const planted=model.plots.filter(p=>model.cycles.some(c=>c.plotId===p.id));
  const cropRow=c=>{
    const age=overviewCropAge(c.startDate,model.today);
    return `<span class="fo-plot-crop"><small>${esc(c.plant||'ไม่ระบุพืช')} · ${fmtNum(cycleAreaRai(S,c))} ไร่ · รอบ ${esc(c.round||'—')}</small><span class="fo-plot-age${age.known?'':' fo-plot-age-unknown'}">${esc(age.label)}</span></span>`;
  };
  const plotRow=p=>`<button class="fo-plot" onclick="${overviewApp('openPlot',p.id)}"><span class="fo-plot-icon">${ic('leaf')}</span><span><strong>${esc(p.name)}</strong>${model.cycles.filter(c=>c.plotId===p.id).map(cropRow).join('')}</span><small class="fo-plot-area">${fmtNum(p.sizeRai)} ไร่</small>${ic('chevron')}</button>`;
  return `<section class="fo-card fo-plots" id="overviewPlots"><header class="fo-section-head"><h2>${ic('leaf')}แปลงที่กำลังปลูก</h2><button class="fo-link" onclick="Concept.go('plots')">ดูทั้งหมด ${ic('chevron')}</button></header>
    ${planted.map(plotRow).join('')||'<p class="fo-empty">ยังไม่มีแปลงที่กำลังปลูกในกลุ่มนี้</p>'}</section>`;
}
function overviewFarmHtml(model) {
  const year=model.today.slice(0,4),fin=ytdFinance(S);
  return `<details class="fo-card fo-farm" ${FarmOverview.farmOpen?'open':''} ontoggle="FarmOverview.farmOpen=this.open"><summary>${ic('chart')}<span><strong>รายรับและต้นทุนทั้งฟาร์ม</strong><small>ปี ${Number(year)+543} · จากรายการที่ใช้จริง · ไม่รวมการขายสินค้า</small></span>${ic('chevron')}</summary><div class="fo-farm-content"><div class="fo-finance-values"><span>รายรับกิจกรรม<strong>${fmtMoney(fin.revenue)} บาท</strong></span><span>ต้นทุนกิจกรรม<strong>${fmtMoney(fin.cost)} บาท</strong></span><span>ส่วนต่างรายรับ − ต้นทุน<strong>${fmtMoney(fin.net)} บาท</strong></span></div><button class="fo-link" onclick="Concept.go('reports')">ดูรายงานละเอียด ${ic('chevron')}</button></div></details>`;
}
function overviewSyncHtml() {
  const status=overviewSaveStatus({failed:!!storageSaveFailed,preview:typeof LOCAL_SENSOR_PREVIEW!=='undefined'&&LOCAL_SENSOR_PREVIEW,hasSession:!!Auth.session,state:Auth.syncState,dirty:typeof localDirty==='function'?localDirty():true});
  return `<span class="${status.tone}" role="status">${ic(status.tone==='error'?'alert':'check')}${status.text}</span>`;
}
function overviewSaveStatus({failed,preview,hasSession,state,dirty}) {
  if(failed)return {tone:'error',text:'ยังบันทึกในเครื่องไม่สำเร็จ'};
  if(preview||!hasSession)return {tone:'local',text:'บันทึกแล้ว · เก็บในเครื่องนี้'};
  if(state==='synced'&&!dirty)return {tone:'synced',text:'บันทึกแล้ว · ซิงก์สำเร็จ'};
  if(['error','conflict','reauth'].includes(state))return {tone:'error',text:'บันทึกในเครื่องแล้ว · ต้องตรวจสอบการซิงก์'};
  if(state==='offline')return {tone:'pending',text:'บันทึกในเครื่องแล้ว · ออฟไลน์ รอซิงก์'};
  return {tone:'pending',text:'บันทึกในเครื่องแล้ว · รอซิงก์'};
}
const FarmOverview = {
  selected:'', selectedPlot:'', allUpcoming:false, allProjects:false, farmOpen:false, receipt:null,
  filter(id) { this.selectedPlot=id==='__central__'||S.plots.some(p=>p.id===id)?id:'';this.allUpcoming=false;render(); },
  preset() { return this.selectedPlot==='__central__'?{scope:'farm'}:this.selectedPlot?{plotId:this.selectedPlot}:{}; },
  record() { App.modalTask(overviewValidDate(this.selected)?this.selected:todayISO(),{status:'done',...this.preset()}); },
  plan() { App.modalTask(overviewValidDate(this.selected)?this.selected:todayISO(),this.preset()); },
  scrollTo(id) { document.getElementById(id)?.scrollIntoView({block:'start',behavior:(typeof AppAppearance !== 'undefined' ? AppAppearance.scrollBehavior() : 'auto')}); },
  showOverdue() { const el=document.getElementById('overviewOverdue');if(el){el.open=true;this.scrollTo('overviewOverdue');} },
  select(date) { if(!overviewValidDate(date))return; this.selected=date; this.allUpcoming=false; render(); document.querySelector('.fo-day.selected')?.focus({preventScroll:true}); },
  shift(days) { this.select(overviewOffset(this.selected||todayISO(),days)); },
  closeTaskList() { if(document.querySelector('.fo-modal-tasks'))closeModal(); },
  plot(id) { this.closeTaskList();App.openPlot(id); App.plotDetailTab('tasks'); },
  cycle(id) { this.closeTaskList();App.openCycle(id); App.cycleDetailTab('tasks'); },
  project(id) { this.closeTaskList();projectWorkspaceTab='work'; App.projectOpen(id); },
  projectTasks(id,status='done') {
    const p=projectById(id); if(!p)return;
    const all=projectTaskList(p),tasks=all.filter(t=>status==='done'?t.status==='done':status==='failed'?t.status==='failed':!['done','failed'].includes(t.status));
    openModal(`<button class="modal-x" aria-label="ปิด" onclick="App.closeModal()">${notebookIcon('X')}</button><h3>${esc(p.name)}</h3><p>${esc(projectCode(p))}</p><div class="fo-list-tabs" role="group" aria-label="สถานะงานในโครงการ">${[['done','ทำแล้ว'],['remaining','งานที่เหลือ'],['failed','ไม่สำเร็จ']].map(([key,label])=>`<button class="btn btn-outline" aria-pressed="${key===status}" onclick="${overviewAction('projectTasks',id,key)}">${label} ${all.filter(t=>key==='done'?t.status==='done':key==='failed'?t.status==='failed':!['done','failed'].includes(t.status)).length}</button>`).join('')}</div><div class="fo-modal-tasks">${tasks.map(t=>overviewTaskRow(t)).join('')||'<p class="fo-empty">ไม่มีงานในกลุ่มนี้</p>'}</div>`);
  },
  recordSaved(ids) {
    this.receipt={ids:ids.filter(id=>S.tasks.some(t=>t.id===id)),owner:Auth.session?.email||'',failed:!!storageSaveFailed};
    this.refreshReceipt();
  },
  receiptHtml() {
    const receipt=this.receipt;
    if(!receipt||receipt.owner!==(Auth.session?.email||''))return '';
    const tasks=receipt.ids.map(id=>S.tasks.find(t=>t.id===id)).filter(Boolean); if(!tasks.length)return '';
    const status=overviewSaveStatus({failed:receipt.failed,preview:typeof LOCAL_SENSOR_PREVIEW!=='undefined'&&LOCAL_SENSOR_PREVIEW,hasSession:!!Auth.session,state:Auth.syncState,dirty:typeof localDirty==='function'?localDirty():true});
    return `<div class="fo-receipt ${status.tone}"><div class="fo-receipt-title" role="status">${ic(status.tone==='error'?'alert':'check')}<strong>${status.text}</strong></div>${tasks.map(t=>`<div class="fo-receipt-row"><div><b>${esc(t.title)}</b>${overviewContext(t)}</div><button class="fo-link" onclick="${overviewApp('viewTask',t.id)}">ดูรายการ ${ic('chevron')}</button></div>`).join('')}${status.tone==='error'&&!receipt.failed?'<button class="fo-link" onclick="App.authSyncNow()">ตรวจสอบการซิงก์</button>':''}<button class="fo-dismiss" aria-label="ปิดข้อความบันทึก" onclick="FarmOverview.receipt=null;FarmOverview.refreshReceipt()">${notebookIcon('X')}</button></div>`;
  },
  refreshReceipt() { const el=document.getElementById('overviewReceipt');if(el)el.innerHTML=this.receiptHtml();const status=document.getElementById('overviewSaveState');if(status)status.innerHTML=overviewSyncHtml(); }
};

const overviewPreviousHome=renderHome;
renderHome=function() {
  if(!Concept.enabled())return overviewPreviousHome();
  if(FarmOverview.selectedPlot&&FarmOverview.selectedPlot!=='__central__'&&!S.plots.some(p=>p.id===FarmOverview.selectedPlot))FarmOverview.selectedPlot='';
  const today=todayISO(),selected=overviewValidDate(FarmOverview.selected)?FarmOverview.selected:today;
  const model=overviewModel(overviewFilteredState(S,FarmOverview.selectedPlot),selected,today),planted=model.plots.filter(p=>model.cycles.some(c=>c.plotId===p.id));
  const heading=selected===today?'งานวันนี้':'งานวันที่ '+overviewDate(selected);
  const preview=typeof LOCAL_SENSOR_PREVIEW!=='undefined'&&LOCAL_SENSOR_PREVIEW;
  return `<div class="fo-page"><header class="fo-heading"><div><h1>ภาพรวมฟาร์ม</h1><p>${ic('calendar')}${overviewDate(selected,true)}${preview?'<span class="fo-preview">ข้อมูลตัวอย่างในเครื่อง</span>':''}</p></div><button class="btn btn-outline fo-calendar" onclick="Concept.go('calendar')">${ic('calendar')} ปฏิทินงาน</button><button class="btn btn-primary fo-record" onclick="FarmOverview.record()">${ic('plus')} บันทึกงาน</button><details class="fo-record-options"><summary aria-label="ตัวเลือกการบันทึก" title="ตัวเลือกการบันทึก">•••</summary><div><button type="button" class="btn btn-outline bw-entry-link" onclick="BatchWork.open(${esc(JSON.stringify({plotId:FarmOverview.selectedPlot==='__central__'?'':FarmOverview.selectedPlot}))})">บันทึกหลายรายการ</button></div></details></header>
    <section class="fo-stats" aria-label="ภาพรวมวันที่เลือก"><button onclick="FarmOverview.scrollTo('overviewPlots')">${ic('leaf')}<span><small>แปลง<span class="fo-extra-label">ที่กำลัง</span>ปลูก</small><strong>${planted.length}<em> แปลง</em></strong></span></button><button onclick="FarmOverview.scrollTo('overviewToday')">${ic('calendar')}<span><small>${selected===today?heading:'งาน '+overviewDate(selected)}</small><strong>${model.onDay.length}<em> งาน</em></strong></span></button><button onclick="FarmOverview.scrollTo('overviewProjects')">${ic('briefcase')}<span><small>โครงการ<span class="fo-extra-label">ที่กำลังทำ</span></small><strong>${model.projects.length}<em> โครงการ</em></strong></span></button><button class="fo-overdue-stat" onclick="FarmOverview.showOverdue()" ${model.overdue.length?'':'disabled'}>${ic('alert')}<span><small>งานเลยกำหนด</small><strong>${model.overdue.length}<em> งาน</em></strong></span></button></section>
    ${overviewWeekHtml(selected,today)}
    ${model.overdue.length?`<details id="overviewOverdue" class="fo-overdue"><summary>${ic('alert')}<strong>เลยกำหนด ${model.overdue.length} งาน</strong><span>ดูงาน ${ic('chevron')}</span></summary><div class="fo-overdue-list">${model.overdue.map(t=>`<div class="fo-overdue-item"><small>กำหนด ${overviewDate(t.date)}</small>${overviewTaskRow(t)}</div>`).join('')}</div></details>`:''}
    <div class="fo-grid"><div class="fo-column"><section class="fo-card fo-today" id="overviewToday"><header class="fo-today-head">${overviewDayProgress(model)}<h2>${ic('calendar')}${heading}</h2><p>ทำแล้ว ${model.done.length} จาก ${model.onDay.length} งาน <span>· เหลือ ${model.pending.length} งาน${model.failed.length?' · ทำบางส่วน / ไม่สำเร็จ '+model.failed.length+' งาน':''}</span></p></header>
    ${model.pending.map(t=>overviewTaskRow(t)).join('')||`<p class="fo-empty">${model.onDay.length?'ไม่มีงานรอทำในวันที่เลือก':'ยังไม่มีงานในวันที่เลือก'}</p>`}
    ${model.done.length?`<details class="fo-done"><summary>${ic('check')}<strong>${selected===today?'ทำแล้ววันนี้':'ทำแล้ว'} ${model.done.length} งาน</strong>${ic('chevron')}</summary>${model.done.map(t=>overviewTaskRow(t)).join('')}</details>`:''}
    ${model.failed.length?`<details class="fo-failed"><summary>ทำบางส่วน / ไม่สำเร็จ ${model.failed.length} งาน ${ic('chevron')}</summary>${model.failed.map(t=>overviewTaskRow(t)).join('')}</details>`:''}
    ${model.onDay.length?'' : '<button class="fo-add" onclick="FarmOverview.plan()">'+ic('plus')+' วางแผนงานวันที่เลือก</button>'}</section>
    <section class="fo-card fo-upcoming"><header class="fo-section-head"><h2>${ic('calendar')}งานถัดไป</h2><button class="fo-link" onclick="Concept.go('calendar')">ดูปฏิทิน ${ic('chevron')}</button></header>${model.upcoming.slice(0,FarmOverview.allUpcoming?model.upcoming.length:2).map(t=>overviewTaskRow(t,{future:true})).join('')||'<p class="fo-empty">ยังไม่มีงานถัดไป</p>'}${model.upcoming.length>2?`<button class="fo-more" onclick="FarmOverview.allUpcoming=!FarmOverview.allUpcoming;render()">${FarmOverview.allUpcoming?'ย่อรายการ':'ดูอีก '+(model.upcoming.length-2)+' งาน'}</button>`:''}${model.undated.length?`<details class="fo-undated"><summary>ยังไม่กำหนดวัน ${model.undated.length} งาน ${ic('chevron')}</summary>${model.undated.map(t=>overviewTaskRow(t)).join('')}</details>`:''}</section>
    </div><div class="fo-column">${overviewProjectsHtml(model.projects)}${overviewPlotsHtml(model)}</div></div>${overviewFarmHtml(model)}
    <footer class="fo-footer"><div id="overviewSaveState">${overviewSyncHtml()}</div><button class="fo-link" onclick="App.authSyncNow()">${ic('refresh')}ตรวจการซิงก์</button></footer><div id="overviewReceipt">${FarmOverview.receiptHtml()}</div><div id="teamHomeInbox"></div>
    <nav class="fo-mobile-nav" aria-label="เมนูภาพรวมบนมือถือ"><button aria-current="page" onclick="FarmOverview.scrollTo('overviewToday')">${ic('home')}<span>ภาพรวม</span></button><button onclick="Concept.go('tasks')">${ic('calendar')}<span>กิจกรรม</span></button><button class="fo-nav-record" onclick="FarmOverview.record()"><span>${ic('plus')}</span><b>บันทึก</b></button><button onclick="Concept.go('projects')">${ic('briefcase')}<span>โครงการ</span></button><button onclick="Concept.toggleNav()">${ic('menu')}<span>เพิ่มเติม</span></button></nav></div>`;
};
// Reflect acknowledged sync status without changing sync scheduling or persistence.
const overviewPreviousSyncStatus=Auth.setSyncStatus;
Auth.setSyncStatus=function(...args) { const result=overviewPreviousSyncStatus.apply(this,args);FarmOverview.refreshReceipt();return result; };
