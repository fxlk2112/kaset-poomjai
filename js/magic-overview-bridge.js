"use strict";

// Read-only UI adapter. Every mutation is delegated to the original guarded app handler.
// Loaded exclusively by overview-magic.html, not by the production entry.
const MagicOverviewBridge = (() => {
  let renderer = null;
  let selectedPlot = '';
  const snapshotTask = t => {
    const plot=plotById(S,t.plotId),cycle=cycleById(S,t.cycleId),project=projectById(t.projectId);
    return {id:t.id,title:t.title||'กิจกรรม',date:overviewTaskDate(t)||'',status:t.status,
      statusText:taskStatusText(t),review:t.status==='planned'&&taskNeedsMaterialReview(t),
      locked:['done','failed'].includes(t.status)||project?.status==='done',
      time:t.status==='planned'?taskPlannedTime(t):'',
      context:[plot?.name||'งานส่วนกลาง',cycle?'รอบ '+(cycle.round||'—'):'',project?projectCode(project):''].filter(Boolean).join(' · ')};
  };
  function snapshot() {
    const today=todayISO(), selected=overviewValidDate(FarmOverview.selected)?FarmOverview.selected:today;
    if(selectedPlot && selectedPlot!=='__central__' && !S.plots.some(p=>p.id===selectedPlot))selectedPlot='';
    const accepts=t=>!selectedPlot || (selectedPlot==='__central__'?!t.plotId:t.plotId===selectedPlot);
    const tasks=S.tasks.filter(accepts),projectIds=new Set(tasks.map(t=>t.projectId).filter(Boolean));
    const state={...S,tasks,plots:S.plots.filter(p=>!selectedPlot||p.id===selectedPlot),
      cycles:S.cycles.filter(c=>!selectedPlot||c.plotId===selectedPlot),
      projects:(S.projects||[]).filter(p=>!selectedPlot||(selectedPlot==='__central__'?!p.plotId:p.plotId===selectedPlot)||projectIds.has(p.id))};
    const model=overviewModel(state,selected,today);
    const planted=model.plots.filter(p=>model.cycles.some(c=>c.plotId===p.id));
    const receipt=FarmOverview.receipt;
    const status=overviewSaveStatus({failed:!!storageSaveFailed,preview:LOCAL_SENSOR_PREVIEW,hasSession:!!Auth.session,
      state:Auth.syncState,dirty:typeof localDirty==='function'?localDirty():true});
    const ids=receipt&&receipt.owner===(Auth.session?.email||'')?receipt.ids:[];
    return {today,selected,dateLabel:overviewDate(selected,true),selectedPlot,
      localPreview:LOCAL_SENSOR_PREVIEW,dark:document.documentElement.dataset.theme==='dark',status,
      filterOptions:S.plots.map(p=>({id:p.id,name:p.name})),
      week:overviewWeek(selected).map((date,i)=>({date,day:['จ.','อ.','พ.','พฤ.','ศ.','ส.','อา.'][i],number:Number(date.slice(-2)),
        label:overviewDate(date,true),count:tasks.filter(t=>overviewTaskDate(t)===date).length})),
      pending:model.pending.map(snapshotTask),done:model.done.map(snapshotTask),failed:model.failed.map(snapshotTask),
      overdue:model.overdue.map(snapshotTask),upcoming:model.upcoming.map(snapshotTask),undated:model.undated.map(snapshotTask),
      total:model.onDay.length,
      projects:model.projects.map(p=>({id:p.id,name:p.name,code:projectCode(p),...projectPlanProgress(p),...{counts:projectCounts(p)}})),
      plots:planted.map(p=>({id:p.id,name:p.name,size:fmtNum(p.sizeRai)+' ไร่',
        cycles:model.cycles.filter(c=>c.plotId===p.id).map(c=>({id:c.id,label:c.plant+' · รอบ '+(c.round||'—')}))})),
      receipt:ids.map(id=>S.tasks.find(t=>t.id===id)).filter(Boolean).map(snapshotTask)};
  }
  function refresh() {
    const host=document.getElementById('magic-overview-root');
    if(renderer&&host)renderer.mount(host,snapshot(),actions);
  }
  const actions={
    select(date){if(overviewValidDate(date)){FarmOverview.selected=date;refresh();}},
    shift(days){actions.select(overviewOffset(snapshot().selected,days));},
    plotFilter(id){selectedPlot=id;refresh();},
    complete(id){App.completeTaskFromCircle(id);},
    detail(id){App.viewTask(id);},
    record(){const selected=snapshot();App.modalTask(selected.selected,{status:'done',...(selectedPlot==='__central__'?{scope:'farm'}:selectedPlot?{plotId:selectedPlot}:{})});},
    plan(){App.modalTask(snapshot().selected,selectedPlot==='__central__'?{scope:'farm'}:selectedPlot?{plotId:selectedPlot}:{});},
    project(id){FarmOverview.project(id);},
    plot(id){App.openPlot(id);},
    navigate(key){Concept.go(key);},
    menu(){Concept.toggleNav();},
    sync(){App.authSyncNow();},
    dismissReceipt(){FarmOverview.receipt=null;refresh();},
  };
  function connect(nextRenderer) {
    if(renderer)return;
    renderer=nextRenderer;
    const previousHome=renderHome,previousRender=render;
    renderHome=function(){return Concept.enabled()?'<div id="magic-overview-root" tabindex="-1"></div><div id="teamHomeInbox"></div>':previousHome();};
    render=function(...args){
      renderer.unmount();
      const result=previousRender.apply(this,args);
      document.body.classList.toggle('magic-overview-active',route.view==='home'&&Concept.enabled());
      refresh();return result;
    };
    const previousReceipt=FarmOverview.refreshReceipt;
    FarmOverview.refreshReceipt=function(...args){const result=previousReceipt.apply(this,args);refresh();return result;};
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>render(),{once:true});
    else render();
  }
  return {connect,snapshot,actions};
})();
window.MagicOverviewBridge=MagicOverviewBridge;
