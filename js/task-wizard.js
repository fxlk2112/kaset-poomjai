/* Keep one live form across steps; drafts never enter the farm state or stock ledger. */
function taskWizardStockPreview(state,items,status) {
  if(status!=='done')return [];
  const staged={...state,stock:state.stock.map(row=>({...row}))};
  const task={status,stockState:'reserved',stockLog:[],costItems:JSON.parse(JSON.stringify(items))};
  prepareTaskStock(staged,task);
  const ids=new Set((task.stockLog || []).map(row=>row.stockId));
  return [...ids].map(id=>({before:stockById(state,id),after:stockById(staged,id)}));
}
const TaskWizard = {
  step:0, ready:false, timer:null, form:null, owner:'', baseline:'', existingDraft:false,
  key() { return 'farmult-task-draft-v1::'+String(Auth.session?.email || 'local').toLowerCase(); },
  read() {
    try { const d=JSON.parse(localStorage.getItem(this.key()));return d?.version===1 && d.fields && Array.isArray(d.items)?d:null; }
    catch (_) { return null; }
  },
  active() { return this.ready && this.form?.isConnected && this.owner===this.key(); },
  capture() {
    const fields={};
    this.form.querySelectorAll('[id^="t_"]').forEach(el=>{
      if(!['INPUT','SELECT','TEXTAREA'].includes(el.tagName) || el.type==='file')return;
      fields[el.id]={value:el.value,checked:el.checked};
    });
    return {version:1,at:Date.now(),step:this.step,fields,autoTitle:document.getElementById('t_title').dataset.autoTitle,
      items:taskCostItems,costDrafts:App._taskCostDrafts,water:taskWaterSessions,photos:taskFormPhotos,inspection:Inspection.draft,
      multiPlot:this.multiPlot,plotSelections:this.plotSelections};
  },
  signature(draft) {
    const {at,step,...meaningful}=draft;
    return JSON.stringify(meaningful);
  },
  persist() {
    clearTimeout(this.timer);
    if(!this.active())return false;
    this.compactTotal();
    const status=document.getElementById('taskDraftStatus');
    const draft=this.capture();
    if(!this.existingDraft && this.signature(draft)===this.baseline){
      try { localStorage.removeItem(this.owner);if(status)status.textContent='ยังไม่มีข้อมูลที่ต้องเก็บ';return true; }
      catch (_) { return false; }
    }
    try { localStorage.setItem(this.owner,JSON.stringify(draft));this.existingDraft=true;if(status)status.textContent='เก็บฉบับร่างในเครื่องนี้แล้ว';return true; }
    catch (_) { if(status)status.textContent='เก็บฉบับร่างไม่ได้ พื้นที่เครื่องอาจเต็ม อย่าเพิ่งปิดหน้านี้';return false; }
  },
  schedule() { if(this.active()){this.compactTotal();clearTimeout(this.timer);this.timer=setTimeout(()=>this.persist(),250);} },
  completed() { clearTimeout(this.timer);if(this.owner)try{localStorage.removeItem(this.owner);}catch(_){} this.ready=false; },
  close() {
    if(!this.ready){closeModal();return;}
    if(taskPhotoUploading.form || Inspection.pending){toast('รอเพิ่มรูปให้เสร็จก่อนปิด');return;}
    if(this.persist()){this.ready=false;closeModal();}
    else toast('เก็บฉบับร่างไม่ได้ กรุณาบันทึกกิจกรรมก่อนปิด');
  },
  init(preset={}) {
    clearTimeout(this.timer);this.ready=false;this.form=null;
    if(taskEditingId)return;
    const form=document.querySelector('.task-form');if(!form)return;
    this.form=form;this.owner=this.key();this.step=0;this.compact=true;this.existingDraft=false;
    this.multiPlot=false;this.plotSelections=[];this.lastMultiActive=false;
    form.classList.add('task-wizard');form.noValidate=true;
    const first=form.querySelector('[data-task-step="0"]');
    const plots=document.createElement('section');plots.id='taskMultiPlot';
    plots.innerHTML='<label class="option-box"><input type="checkbox" id="taskMultiPlotEnabled" onchange="TaskWizard.togglePlots(this.checked)"><span>ใช้ยา / ปุ๋ยชุดเดียวกันหลายแปลงหรือหลายรอบปลูก</span></label><div id="taskMultiPlotRows" hidden></div>';
    document.getElementById('taskPlotCycleFields').before(plots);
    const compact=first.querySelector('.inspection-task-options');
    if(compact){[...compact.querySelectorAll('.field')].forEach(el=>first.append(el));compact.remove();}
    const types=document.createElement('fieldset');types.className='task-type-options';
    types.innerHTML='<legend>ทำอะไร?</legend><div>'+Object.keys(TYPE_LABELS).map(type=>`<button type="button" data-wizard-type="${type}" onclick="TaskWizard.type('${type}')">${ic(TYPE_ICONS[type])}<span>${esc(TYPE_LABELS[type])}</span></button>`).join('')+'</div>';
    const typeField=document.getElementById('t_type').closest('.field');typeField.hidden=true;
    first.querySelector('.task-mode').after(types);
    const dateRow=document.getElementById('t_date').closest('.form-row-2');
    form.append(document.getElementById('t_status').closest('.field'));
    dateRow.append(document.getElementById('t_title').closest('.field'));
    const nav=document.createElement('nav');nav.className='task-step-nav';nav.setAttribute('aria-label','ขั้นตอนบันทึกกิจกรรม');
    nav.innerHTML=[[0,'บันทึกงาน'],[2,'ตรวจและยืนยัน']].map(([step,label],i)=>`<button type="button" data-wizard-step="${step}" onclick="TaskWizard.go(${step})"><b>${i+1}</b><span>${label}</span></button>`).join('');
    form.prepend(nav);
    const summary=document.getElementById('cwTaskSummary');
    const review=document.createElement('section');review.dataset.taskStep='2';review.className='task-wizard-review';
    review.innerHTML='<h4 tabindex="-1">ตรวจข้อมูลก่อนยืนยัน</h4><div id="taskReviewContext"></div><div id="taskReviewBreakdowns"></div>';
    if (summary) review.querySelector('#taskReviewContext').after(summary);
    form.append(review);
    const actions=document.getElementById('taskSubmitButton').closest('.modal-actions');actions.classList.add('task-wizard-actions');
    const close = actions.querySelector('button[type="button"]');
    close.id = 'taskDraftClose';
    close.textContent = 'เก็บร่างและปิด';
    const back = document.createElement('button');
    back.type = 'button';
    back.id = 'taskStepBack';
    back.className = 'btn btn-outline';
    back.innerHTML = ic('pencil') + ' กลับไปแก้ข้อมูล';
    back.onclick = () => this.go(0);
    actions.prepend(back);
    const next=document.createElement('button');next.type='button';next.id='taskStepNext';next.className='btn btn-primary';next.innerHTML=(this.compact?'ตรวจรายการ':'ถัดไป')+' '+ic('chevron');next.onclick=()=>this.go(this.compact?2:this.step+1);actions.append(next);
    const status=document.createElement('p');status.id='taskDraftStatus';status.className='task-draft-status';status.setAttribute('role','status');form.append(status);
    if(this.compact)this.compactLayout();
    form.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();if(this.step<2){this.go(this.compact?2:this.step+1);return;}if(this.validate(0)&&this.validate(1)){this.show(2);wizardSubmitTask(e,'');}},true);
    this.ready=true;this.renderPlots();this.show(0,false);
    this.baseline=this.signature(this.capture());
    const draft=preset._wizardDraft || this.read();
    if(preset._wizardDraft){this.restore(draft);return;}
    if(draft){
      this.ready=false;form.hidden=true;actions.hidden=true;
      const prompt=document.createElement('section');prompt.id='taskDraftResume';prompt.className='task-draft-resume';
      prompt.innerHTML=`<h4>มีฉบับร่างที่ยังไม่บันทึก</h4><p>${esc(draft.fields.t_title?.value || 'กิจกรรม')} · ${esc(draft.fields.t_date?.value || '')}</p><button type="button" class="btn btn-primary" onclick="TaskWizard.resume()">กรอกต่อจากฉบับร่าง</button> <button type="button" class="btn btn-ghost" onclick="TaskWizard.fresh()">ทิ้งฉบับร่างและเริ่มใหม่</button>`;
      form.before(prompt);
    }
  },
  resume() {
    const d=this.read();if(!d){this.fresh();return;}
    App.modalTask(d.fields.t_date?.value,{type:d.fields.t_type?.value,status:d.fields.t_status?.value,plotId:d.fields.t_plot?.value,cycleId:d.fields.t_cycle?.value,_wizardDraft:d});
  },
  fresh() {
    try{localStorage.removeItem(this.owner);}catch(_){}
    document.getElementById('taskDraftResume')?.remove();this.form.hidden=false;
    document.getElementById('taskSubmitButton').closest('.modal-actions').hidden=false;
    this.ready=true;this.show(0);this.existingDraft=false;this.baseline=this.signature(this.capture());
  },
  restore(d) {
    this.existingDraft=true;
    this.ready=false;
    const projectSetup=document.getElementById('taskProjectSetup');
    if(projectSetup){projectSetup.dataset.all='true';App.taskProjectRefresh(true);projectSetup.dataset.ready='false';}
    for(const [id,entry] of Object.entries(d.fields)){
      if(id==='t_project_stage')continue;
      if(!/^t_[a-z_]+$/.test(id))continue;
      const el=this.form.querySelector('#'+id);if(!el)continue;
      if(el.tagName==='SELECT' && ![...el.options].some(o=>o.value===entry.value))continue;
      el.value=entry.value;if(el.type==='checkbox'||el.type==='radio')el.checked=!!entry.checked;
    }
    taskCostItems=d.items;App._taskCostDrafts=d.costDrafts || {};taskWaterSessions=d.water || [];taskFormPhotos=d.photos || [];
    this.multiPlot=!!d.multiPlot;this.plotSelections=Array.isArray(d.plotSelections)?d.plotSelections:[];
    document.getElementById('t_title').dataset.autoTitle=d.autoTitle || 'false';
    document.getElementById('inspectionBox').outerHTML=Inspection.begin({inspection:d.inspection});
    App.taskTypeChange();App.taskToggleCost();App.taskToggleHarvest();App.taskToggleIncome?.();App.taskRepeatToggle();App.taskProjectChange(d.fields.t_project_stage?.value);App.waterSessionsRender();App.costRender();
    // Legacy stock-created drafts can retain autoTitle=true; hydration must keep their saved title.
    if(d.fields.t_title)document.getElementById('t_title').value=d.fields.t_title.value;
    renderTaskPhotoPreview('form');Inspection.contextRefresh();Inspection.pointsRender();
    labelFormFields(this.form);ConceptWorkflows.formSummary();
    this.renderPlots();
    this.ready = true;
    App.costRateRefresh();
    if (projectSetup) projectSetup.dataset.all = 'false';
    App.taskProjectRefresh(true);
    this.show(0, false);
    const step=Number.isInteger(d.step)?Math.max(0,Math.min(2,d.step)):0;
    if(step)this.go(step);else this.persist();
  },
  type(type) {
    document.getElementById('t_type').value=type;App.taskTypeChange();this.show(this.step,false);this.schedule();
  },
  usesPlots() {
    return !!this.multiPlot && ['spray','fertilize'].includes(document.getElementById('t_type')?.value);
  },
  selections() { return this.usesPlots()?this.plotSelections.filter(row=>row.selected):[]; },
  togglePlots(enabled) {
    this.multiPlot=enabled;
    if(enabled && !this.plotSelections.length){
      const plotId=document.getElementById('t_plot').value;
      if(plotId){const cycleId=document.getElementById('t_cycle').value,cycle=cycleById(S,cycleId);this.plotSelections.push({plotId,selected:true,cycleId,areaRai:document.getElementById('t_material_area').value || (cycle?cycleAreaRai(S,cycle):plotById(S,plotId)?.sizeRai) || ''});}
    }
    this.renderPlots();this.schedule();
  },
  renderPlots() {
    const mount=document.getElementById('taskMultiPlot');if(!mount)return;
    mount.hidden=!['spray','fertilize'].includes(document.getElementById('t_type').value);
    document.getElementById('taskMultiPlotEnabled').checked=this.multiPlot;
    const enabled=this.usesPlots(), rows=document.getElementById('taskMultiPlotRows');rows.hidden=!enabled;
    document.getElementById('taskPlotCycleFields').hidden=enabled || !!document.getElementById('t_scope_farm')?.checked;
    const plotSettings = mount.closest?.('.task-compact-plots');
    if (plotSettings && document.getElementById('t_scope_plot').checked
      && (!document.getElementById('t_plot').value || !document.getElementById('t_cycle').value)) {
      plotSettings.open = true;
    }
    const area=document.getElementById('t_material_area');area.readOnly=enabled;
    document.querySelector('label[for="t_material_area"]').textContent=enabled?'พื้นที่ทำจริงรวม (ไร่)':'พื้นที่ใช้ยา/ปุ๋ย (ไร่)';
    if(!enabled){if(this.lastMultiActive){this.form.querySelectorAll('.ci-area').forEach(input=>{input.readOnly=false;});App.costAreaSetPlot();App.taskScopeChange();}this.lastMultiActive=false;App.taskProjectRefresh();return;}
    this.lastMultiActive=true;
    rows.innerHTML=S.plots.map((plot,i)=>this.plotChoiceHtml(plot,i)).join('')+'<output id="taskMultiPlotTotal" aria-live="polite"></output>';
    this.syncPlots();
  },
  plotChoiceHtml(plot, index) {
    const selected=this.plotSelections.filter(row=>row.plotId===plot.id&&row.selected);
    const cycles=S.cycles.filter(c=>c.plotId===plot.id&&c.status==='active');
    const farm=(S.farms||[]).find(f=>f.id===plot.farmId);
    const addRound=selected.length>0 && selected.length<cycles.length
      && selected.every(row=>cycles.some(c=>c.id===row.cycleId));
    return `<div class="task-plot-choice">
      <label class="task-plot-check"><input id="multiPlot${index}" type="checkbox" ${selected.length?'checked':''} onchange="TaskWizard.selectPlot(${index},this.checked)"><span><b>${esc(plot.name)}</b>${farm?'<small>'+esc(farm.name)+'</small>':''}</span></label>
      ${selected.map(row=>this.plotCycleHtml(plot,cycles,selected,row)).join('')}
      ${addRound?`<button type="button" id="multiAddRound${index}" class="btn btn-outline task-plot-add" onclick="TaskWizard.addPlotRound(${index})">${ic('plus')} เพิ่มรอบปลูก · ${esc(plot.name)}</button>`:''}
    </div>`;
  },
  plotCycleHtml(plot, cycles, selected, row) {
    const index=this.plotSelections.indexOf(row);
    const selectedCycle=cycles.find(c=>c.id===row.cycleId);
    const maxArea=selectedCycle?cycleAreaRai(S,selectedCycle):Number(plot.sizeRai)||0;
    const available=cycles.filter(c=>!selected.some(other=>other!==row&&other.cycleId===c.id));
    const roundLabel=selectedCycle?' · รอบ '+(selectedCycle.round||'-'):'';
    return `<div class="task-plot-inputs">
      <div class="field"><label for="multiCycle${index}">รอบปลูก · ${esc(plot.name)}</label>
        <select id="multiCycle${index}" required onchange="TaskWizard.plotField(${index},'cycleId',this.value)">
          <option value="">เลือกรอบปลูก</option>
          ${available.map(c=>`<option value="${esc(c.id)}" ${row.cycleId===c.id?'selected':''}>${esc(c.plant)} · ${fmtNum(cycleAreaRai(S,c))} ไร่ · รอบ ${esc(c.round||'-')}</option>`).join('')}
          ${selected.length===1?`<option value="__none__" ${row.cycleId==='__none__'?'selected':''}>ต้นทุนรวมแปลง (ไม่ผูกรอบ)</option>`:''}
        </select>
      </div>
      <div class="field"><label for="multiArea${index}">พื้นที่ทำจริง (ไร่)${esc(roundLabel)}</label>
        <input id="multiArea${index}" type="number" min="0.0001" ${maxArea>0?'max="'+maxArea+'"':''} step="any" required value="${esc(row.areaRai)}" oninput="TaskWizard.plotField(${index},'areaRai',this.value)">
      </div>
      ${selected.length>1?`<button type="button" class="btn btn-ghost task-plot-remove" aria-label="เอารอบนี้ออก · ${esc(plot.name+roundLabel)}" onclick="TaskWizard.removePlotRound(${index})">${ic('x')} เอารอบนี้ออก</button>`:''}
    </div>`;
  },
  selectPlot(index,selected) {
    const plot=S.plots[index];if(!plot)return;
    const existing=this.plotSelections.filter(row=>row.plotId===plot.id);
    if(!existing.length&&selected){
      const cycles=S.cycles.filter(c=>c.plotId===plot.id&&c.status==='active');
      const cycle=cycles.length===1?cycles[0]:null;
      const cycleId=cycle?.id||(cycles.length?'':'__none__');
      this.plotSelections.push({plotId:plot.id,cycleId,areaRai:cycle?cycleAreaRai(S,cycle):cycles.length?'':plot.sizeRai||'',selected:true});
    }
    existing.forEach(row=>{row.selected=selected;});
    this.renderPlots();
    document.getElementById('multiPlot'+index)?.focus?.({preventScroll:true});
    this.schedule();
  },
  addPlotRound(index) {
    const plot=S.plots[index];if(!plot)return;
    const selected=this.selections().filter(row=>row.plotId===plot.id);
    const cycles=S.cycles.filter(c=>c.plotId===plot.id&&c.status==='active');
    if(!selected.length||!selected.every(row=>cycles.some(c=>c.id===row.cycleId)))return;
    const available=cycles.filter(c=>!selected.some(row=>row.cycleId===c.id));
    if(!available.length)return;
    const next=available.length===1?available[0]:null;
    const rowIndex=this.plotSelections.length;
    this.plotSelections.push({plotId:plot.id,cycleId:next?.id||'',areaRai:next?cycleAreaRai(S,next):'',selected:true});
    this.renderPlots();
    document.getElementById((next?'multiArea':'multiCycle')+rowIndex)?.focus?.();
    this.schedule();
  },
  removePlotRound(index) {
    const row=this.plotSelections[index];
    if(!row?.selected||this.selections().filter(other=>other.plotId===row.plotId).length<2)return;
    this.plotSelections.splice(index,1);
    const plotIndex=S.plots.findIndex(plot=>plot.id===row.plotId);
    this.renderPlots();
    const next=document.getElementById('multiAddRound'+plotIndex)||document.getElementById('multiPlot'+plotIndex);
    next?.focus?.({preventScroll:true});
    this.schedule();
  },
  plotField(index,key,value) {
    const row=this.plotSelections[index];if(!row?.selected)return;
    if(key==='cycleId'){
      row.cycleId=value;
      const cycle=cycleById(S,value);
      row.areaRai=cycle?cycleAreaRai(S,cycle):value==='__none__'?plotById(S,row.plotId)?.sizeRai||'':'';
      this.renderPlots();
      document.getElementById('multiCycle'+index)?.focus?.({preventScroll:true});
    } else if(key==='areaRai'){
      row.areaRai=value;
      this.syncPlots();
    }
    this.schedule();
  },
  syncPlots() {
    if(!this.usesPlots())return;
    const rows=this.selections(), first=rows[0];
    const plot=document.getElementById('t_plot'),cycle=document.getElementById('t_cycle');
    if(plot.value!==(first?.plotId||'')){plot.value=first?.plotId||'';App.taskPlotChange();}
    cycle.value=first?.cycleId||'';
    const total=rows.reduce((n,r)=>n+(Number(r.areaRai)||0),0);
    document.getElementById('t_material_area').value=total || '';
    this.form.querySelectorAll('.ci-area').forEach(input=>{input.value=total || '';input.readOnly=true;});
    const label=taskPlotSelectionLabel(rows);
    document.getElementById('taskMultiPlotTotal').textContent=`เลือก ${label} · พื้นที่รวม ${fmtNum(total)} ไร่`;
    document.getElementById('taskScopeSummary').textContent=label;
    document.getElementById('taskScopeSummaryDetail').textContent='แบ่งยอดตามพื้นที่ทำจริง · ประวัติแยกตามรอบปลูก';
    App.costRateRefresh();ConceptWorkflows.formSummary();
    App.taskProjectRefresh();
  },
  batchData() {
    return {type:document.getElementById('t_type').value,status:document.getElementById('t_status').value,
      costItems:document.getElementById('t_usecost').checked?taskCostItems.filter(it=>String(it.name||'').trim() || it.stockId || Number(it.qty)>0 || Number(it.unitCost)>0 || Number(it.totalCost)>0):[]};
  },
  compactLayout() {
    const form=this.form;form.classList.add('task-compact');form.closest('.modal').classList.add('task-compact-modal');
    const first=form.querySelector('[data-task-step="0"]'),second=form.querySelector('[data-task-step="1"]');
    const scope = form.querySelector('.task-scope');
    const type=document.getElementById('t_type').closest('.field');type.hidden=false;
    const date=document.getElementById('t_date').closest('.form-row-2');date.prepend(type);
    const title = document.getElementById('t_title').closest('.field');
    const time = document.getElementById('t_time').closest('.field');
    const nameRow = document.createElement('div');
    nameRow.className = 'form-row-2 task-name-time';
    nameRow.append(title, time);
    date.after(nameRow);

    const context = document.createElement('div');
    context.className = 'task-entry-context';
    nameRow.after(context);
    const plotSettings = document.createElement('details');
    plotSettings.className = 'task-compact-plots';
    const plotSummary = document.createElement('summary');
    plotSummary.innerHTML = '<span class="task-context-icon">' + ic('pin') + '</span><span class="task-context-copy"><small>บันทึกให้กับ</small></span>' + ic('chevron');
    plotSummary.querySelector('.task-context-copy').append(
      document.getElementById('taskScopeSummary'),
      document.getElementById('taskScopeSummaryDetail')
    );
    scope.querySelector('.task-scope-current').remove();
    document.getElementById('taskScopeChangeButton').remove();
    scope.append(document.getElementById('taskMultiPlot'), document.getElementById('taskPlotCycleFields'));
    const area = document.getElementById('materialAreaFields');
    if (area) scope.append(area);
    plotSettings.append(plotSummary, scope);
    context.append(plotSettings);

    const project = form.querySelector('.task-project-setup');
    if (project) {
      const fold = document.createElement('details');
      fold.className = 'task-project-fold';
      fold.innerHTML = '<summary><span class="task-context-icon">' + ic('briefcase') + '</span><span class="task-context-copy"><span id="taskProjectHeading">โครงการ <small>· ไม่บังคับ</small></span><b class="task-context-project-value"></b></span>' + ic('chevron') + '</summary>';
      project.querySelector('h4').remove();
      fold.append(project);
      context.append(fold);
    }
    const more=document.createElement('details');more.className='task-compact-more';more.innerHTML='<summary>รายรับ / ความครบถ้วน / ตั้งงานซ้ำ</summary>';
    for(const el of [form.querySelector('.task-repeat-setup'),document.getElementById('t_useincome')?.closest('label'),document.getElementById('incomeBox'),form.querySelector('.task-data-review')])if(el)more.append(el);
    if(document.getElementById('t_useincome')?.checked || document.getElementById('t_data_pending')?.checked)more.open=true;
    second.append(more);
    const extra=form.querySelector('.task-extras'),photo=extra?.querySelector('.task-photo-panel');if(photo){extra.before(photo);extra.querySelector('summary').textContent='หมายเหตุ';photo.querySelector('.task-photo-head button').innerHTML=ic('camera')+' ถ่ายรูป / แนบรูป';}
    const total = document.createElement('div');
    total.className = 'task-compact-total';
    total.innerHTML = '<span id="taskCompactTotalLabel"></span><strong id="taskCompactTotal"></strong>';
    document.getElementById('taskStepNext').closest('.task-wizard-actions').prepend(total);
    this.compactTotal();
  },
  compactTotal() {
    if(!this.compact)return;
    const el=document.getElementById('taskCompactTotal');if(!el)return;
    el.closest('.task-compact-total').hidden = !document.getElementById('t_usecost')?.checked;
    el.textContent = document.getElementById('costSum')?.textContent || '0 บาท';
    const label=document.getElementById('t_status').value === 'planned' ? 'งบประมาณตามแผน' : 'ค่าใช้จ่ายก่อนยืนยัน';
    const targets=this.usesPlots()?this.selections().length:0;
    document.getElementById('taskCompactTotalLabel').textContent=targets>1 ? targets+' พื้นที่ · '+label : label;
    document.getElementById('taskScopeChoices').hidden = document.getElementById('t_scope_farm').disabled;
    if(!this.usesPlots()){
      const p=plotById(S,document.getElementById('t_plot')?.value),c=cycleById(S,document.getElementById('t_cycle')?.value),farm=document.getElementById('t_scope_farm')?.checked;
      document.getElementById('taskScopeSummary').textContent=farm?'งานส่วนกลาง':p?.name || 'เลือกแปลง';
      const cycleValue = document.getElementById('t_cycle')?.value;
      document.getElementById('taskScopeSummaryDetail').textContent = farm ? '' : c
        ? c.plant + ' · รอบ ' + (c.round || '—')
        : cycleValue === '__none__' ? 'ไม่ผูกรอบปลูก' : p ? 'เลือกรอบปลูก' : '';
    }
    const fold=this.form.querySelector('.task-project-fold'),project=projectById(document.getElementById('t_project')?.value);
    if (fold) {
      fold.querySelector('.task-context-project-value').textContent = project?.name || 'ไม่อยู่ในโครงการ';
      if (fold.dataset.project && !project) fold.open = true;
      fold.dataset.project = project?.id || '';
    }
  },
  compactCosts() {
    if(!this.compact || !this.form?.isConnected || !this.form.classList.contains('task-compact'))return;
    this.form.querySelectorAll('.usage-row:not([data-compact])').forEach(row=>{
      row.dataset.compact='1';
      const extra=document.createElement('details');extra.className='task-cost-extra';extra.innerHTML='<summary>วิธีคิดราคา / อัตราต่อไร่ / รายละเอียด</summary>';
      const source=row.querySelector('.cost-source-fields'),category=source?.querySelector('.cost-category');if(category)row.querySelector('.usage-row-head').append(category);
      const priceMode=row.querySelector('.ci-external-mode')?.closest('.field');if(priceMode)extra.append(priceMode);
      const item=taskCostItems[Number(row.dataset.ci)];
      if(item && !item.stockId && !taskItemIsMaterial(item) && !['chemical','fertilizer','seed','materials'].includes(item.category)){
        const quantity=row.querySelector('.ci-qty')?.closest('.form-row-2');if(quantity)extra.append(quantity);
        if(source)extra.append(source);
      }
      const measured=row.querySelector('button[onclick^="App.costUseMeasured"]');if(measured)extra.append(measured);
      for(const el of [...row.children])if(el.tagName==='DETAILS' || el.matches('.cost-external-note,.hint,.cost-auto-rate') || el.matches('.field:has(.cost-auto-rate)'))extra.append(el);
      const stock=row.querySelector('.stock-action');if(stock){const mode=document.createElement('details');mode.className='task-stock-mode';const summary=document.createElement('summary');summary.textContent='สต็อก: '+(stock.querySelector('[aria-pressed="true"]')?.textContent || 'ตรวจวิธีตัดสต็อก');mode.append(summary);stock.before(mode);mode.append(stock);}
      row.append(extra);
      if(row.querySelector('.stock-pick-list'))extra.open=true;
    });
    this.compactTotal();
  },
  show(step,focus=true) {
    this.step=Math.max(0,Math.min(2,step));
    this.form.querySelectorAll('[data-task-step]').forEach(el=>el.hidden=this.compact && this.step<2?Number(el.dataset.taskStep)===2:Number(el.dataset.taskStep)!==this.step);
    this.form.querySelectorAll('[data-wizard-step]').forEach(el=>el.setAttribute('aria-current',Number(el.dataset.wizardStep)===(this.step===2?2:0)?'step':'false'));
    this.form.querySelectorAll('[data-wizard-type]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.wizardType===document.getElementById('t_type').value)));
    document.getElementById('taskStepBack').hidden=this.compact?this.step<2:this.step===0;
    document.getElementById('taskDraftClose').hidden = this.step === 2;
    document.getElementById('taskStepNext').hidden=this.step===2;
    document.getElementById('taskSubmitButton').hidden=this.step!==2;
    if(this.step===2)this.review();
    this.compactTotal();
    this.compactCosts();
    if(focus){const current=this.compact?this.form.querySelector(this.step===2?'[data-task-step="2"] h4':'[data-task-step="0"]'):this.form.querySelector(`[data-wizard-step="${this.step}"]`);current?.focus({preventScroll:true});(this.form.closest('.modal-scroll') || this.form.closest('.modal'))?.scrollTo({top:0});}
  },
  error(id, message, step) {
    this.show(step);
    const input = document.getElementById(id);
    for (let parent = input?.parentElement; parent && parent !== this.form; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    setModalFieldError(input, message);
    input?.focus();
    return false;
  },
  validate(step) {
    this.show(step,false);
    const panel=this.form.querySelector(`[data-task-step="${step}"]`);
    // Ignore inactive work-type sections, but validate fields in closed optional details.
    const inputs=[...panel.querySelectorAll('input,select,textarea')].filter(el=>!el.disabled && !el.closest('[hidden]') && !el.closest('[style*="display: none"]'));
    const invalid=inputs.find(el=>!el.validity.valid);
    if(invalid){for(let p=invalid.parentElement;p&&p!==panel;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;setModalFieldError(invalid,modalValidationMessage(invalid));invalid.focus();return false;}
    if(step===0){
      const value=id=>document.getElementById(id).value;
      if(!value('t_title').trim())return this.error('t_title','ระบุชื่องาน',0);
      if(!trialValidDate(value('t_date')))return this.error('t_date','ระบุวันที่ให้ถูกต้อง',0);
      if(value('t_status')!=='planned'&&value('t_date')>todayISO())return this.error('t_date','วันที่ทำจริงต้องไม่เกินวันนี้',0);
      if(this.usesPlots()){
        this.syncPlots();
        try{taskPlotAllocations(S,{type:value('t_type'),costItems:[]},this.selections());}
        catch(error){toast(error.message);return false;}
      }
      if(document.getElementById('t_scope_plot').checked){
        if(!value('t_plot'))return this.error('t_plot','เลือกแปลง',0);
        if(!value('t_cycle'))return this.error('t_cycle','เลือกรอบปลูก หรือเลือกยังไม่ปลูกอะไร',0);
      }
      return true;
    }
    if(taskPhotoUploading.form || Inspection.pending){toast('รอเพิ่มรูปให้เสร็จก่อน');return false;}
    if(wizardSubmitTask({preventDefault(){}},'',true)!==true)return false;
    if(this.usesPlots()){
      try { addTasksForPlots({...S,stock:S.stock.map(x=>({...x})),tasks:S.tasks.slice()},this.batchData(),this.selections()); }
      catch(error){toast(error.message);return false;}
    }
    try { taskWizardStockPreview(S,document.getElementById('t_usecost').checked?taskCostItems:[],document.getElementById('t_status').value); }
    catch(error){toast(error.message);return false;}
    return true;
  },
  go(step) {
    if(!this.active())return;
    if(step>this.step){for(let i=this.step;i<step;i++)if(!this.validate(i))return;}
    this.show(step);this.persist();
  },
  review() {
    ConceptWorkflows.formSummary();
    const type=document.getElementById('t_type').value;
    const note=document.getElementById('t_note').value.trim();
    const repeat=document.getElementById('t_repeat')?.checked;
    const plannedTime=document.getElementById('t_status').value==='planned'?taskPlannedTime({time:document.getElementById('t_time')?.value}):'';
    const timeText=plannedTime?`<div><dt>เวลาที่วางแผน</dt><dd>${esc(plannedTime)}</dd></div>`:'';
    const repeatText=repeat?`<div><dt>งานซ้ำ</dt><dd>ทุก ${esc(document.getElementById('t_repeat_every').value)} ${esc(({day:'วัน',week:'สัปดาห์',month:'เดือน'})[document.getElementById('t_repeat_unit').value] || 'วัน')} · สร้างแผนใหม่หลังบันทึกผล</dd></div>`:'';
    const project=projectById(document.getElementById('t_project')?.value);
    const projectText=`<div><dt>โครงการ / ช่วง</dt><dd>${project?esc(projectCode(project)+' · '+project.name)+' · '+esc(projectStageById(project,document.getElementById('t_project_stage')?.value)?.name || 'ไม่ระบุช่วง'):'ไม่อยู่ในโครงการ'}</dd></div>`;
    document.getElementById('taskReviewContext').innerHTML=`<dl><div><dt>กิจกรรม</dt><dd>${esc(document.getElementById('t_title').value)}</dd></div><div><dt>วันที่</dt><dd>${esc(dateLabel(document.getElementById('t_date').value))}</dd></div>${timeText}${projectText}${repeatText}</dl>${type==='water'?'<p>'+esc(waterSessionTotalText(taskWaterSessions))+'</p>':''}${type==='inspect'?'<p>'+esc(inspectionSummary(Inspection.draft))+' · '+fmtNum(Inspection.draft.points.length)+' จุดสำรวจ</p>':''}${note?'<p>'+esc(note)+'</p>':''}<p class="muted">รูปประกอบ ${taskFormPhotos.length} รูป</p>`;
    const breakdowns = document.getElementById('taskReviewBreakdowns');
    breakdowns.replaceChildren();
    if(this.usesPlots()){
      const section=document.createElement('section');section.className='task-plot-allocation';
      const tasks=taskPlotAllocations(S,this.batchData(),this.selections());
      section.innerHTML='<h4>ยอดที่แบ่งให้แต่ละพื้นที่</h4>'+tasks.map(t=>`<div><strong>${esc(plotById(S,t.plotId)?.name)} · ${fmtNum(t.materialAreaRai)} ไร่</strong><small>${t.cycleId?esc(cycleById(S,t.cycleId)?.plant)+' · รอบ '+esc(cycleById(S,t.cycleId)?.round||'-'):'ต้นทุนรวมแปลง'}</small><ul>${t.costItems.map(ci=>`<li>${esc(ci.name||stockById(S,ci.stockId)?.name||'ค่าใช้จ่าย')} <b>${fmtNum(ci.usageUnit?ci.usageQty:ci.qty)} ${esc(unitLabel(ci.usageUnit||ci.unit||''))}</b> · ${fmtMoney(ci.totalCost)} บาท</li>`).join('')}</ul><b>รวม ${fmtMoney(Math.round(t.cost*100)/100)} บาท</b></div>`).join('');
      breakdowns.append(section);
    }
    const stock=taskWizardStockPreview(S,document.getElementById('t_usecost').checked?taskCostItems:[],document.getElementById('t_status').value);
    if(stock.length){const section=document.createElement('section');section.className='task-stock-preview';section.innerHTML='<h4>สต็อกหลังยืนยันบันทึก</h4>'+stock.map(({before,after})=>`<div><strong>${esc(before.name)}</strong><p>สต็อกหลัก ${fmtNum(before.qty)} → ${fmtNum(after.qty)} ${esc(before.unit)}<br>ของเปิดแล้ว ${esc(costOpenedAmount(before,Number(before.openQty)||0))} → ${esc(costOpenedAmount(after,Number(after.openQty)||0))}</p></div>`).join('');breakdowns.append(section);}
  }
};
const wizardModalTask=App.modalTask;
const wizardCostRender=App.costRender;
App.costRender=function(...args){const result=wizardCostRender.apply(this,args);TaskWizard.compactCosts();return result;};
App.modalTask=function(date,preset){wizardModalTask.call(this,date,preset);TaskWizard.init(preset);};
const wizardSubmitTask=App.submitTask;
const wizardCloseModal=App.closeModal;
App.closeModal=function(){if(TaskWizard.form?.isConnected&&!taskEditingId)return TaskWizard.close();return wizardCloseModal.call(this);};
document.addEventListener('click',e=>{if(TaskWizard.active()&&e.target.closest('.task-form button'))TaskWizard.persist();},true);
for(const event of ['input','change','click'])document.addEventListener(event,e=>{if(e.target.closest('.task-form,.task-wizard-actions'))queueMicrotask(()=>TaskWizard.schedule());});
window.addEventListener('pagehide',()=>{if(TaskWizard.active())TaskWizard.persist();});
window.addEventListener('beforeunload',()=>{if(TaskWizard.active())TaskWizard.persist();});
