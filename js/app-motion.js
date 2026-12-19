/* Presentation only. Observes native scroll; never intercepts wheel/touch or updates records. */
(function(root){
  'use strict';
  const selector='.fo-heading,.fo-stats>button,.fo-week,.fo-card,.rp-card,.rp-metric,.project-card,.stock-card,.sc-controls,.cn-sale-list,.settings-group,.team-card,.pw-section,.plot-card,.cycle-card,.pp-hero,.pp-metrics,.pp-card,.nb-card,.fc-card,.card,.pw-project-card,.cn-sales-summary,.bw-context';
  const completed=new Set(), active=new Map();
  let scene='',observer=null,frame=0,lastView=null,lastKey='',wasReduced=false;
  const reduced=()=>root.AppAppearance?.reduced() || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Cards contain tap targets. Keep their positions fixed even during the first pointer press.
  const frames=[{opacity:.62},{opacity:1}];
  function reveal(el,key,delay){
    if(completed.has(key)||!el.isConnected)return;
    if(reduced()||!el.animate){completed.add(key);return;}
    el.dataset.reveal='running';
    const animation=el.animate(frames,{duration:380,delay,easing:'ease-out',fill:'backwards'});
    active.set(el,{animation,key});
    animation.finished.then(()=>completed.add(key)).catch(()=>{}).finally(()=>{
      if(active.get(el)?.animation===animation){active.delete(el);delete el.dataset.reveal;}
    });
    el.querySelectorAll('progress').forEach(bar=>{
      const fill=bar.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:780,delay:delay+100,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
      active.set(bar,{animation:fill,key:key+':progress'});
      fill.finished.catch(()=>{}).finally(()=>{if(active.get(bar)?.animation===fill)active.delete(bar);});
    });
  }
  const api={
    mount(view,key){
      if(!view)return;
      lastView=view; lastKey=key; wasReduced=!!reduced();
      if(frame)root.cancelAnimationFrame(frame);
      frame=root.requestAnimationFrame(()=>{
        frame=0; observer?.disconnect();
        for(const [el,{animation}] of active){animation.cancel();delete el.dataset.reveal;}
        active.clear();
        if(scene!==key){scene=key;completed.clear();}
        if(reduced())return;
        const nodes=[...view.querySelectorAll(selector)].filter(el=>!el.parentElement?.closest(selector));
        if(!root.IntersectionObserver)return;
        const keys=new Map(nodes.map((el,i)=>[el,el.id||el.tagName+':'+i]));
        observer=new root.IntersectionObserver(entries=>{
          let order=0;
          for(const entry of entries){
            if(!entry.isIntersecting)continue;
            observer.unobserve(entry.target);
            reveal(entry.target,keys.get(entry.target),Math.min(order++*36,144));
          }
        },{threshold:0,rootMargin:'0px 0px -24px 0px'});
        nodes.forEach(el=>{if(!completed.has(keys.get(el)))observer.observe(el);});
      });
    },
    finish(stopWatching=false){
      if(stopWatching)observer?.disconnect();
      for(const [el,{animation,key}] of active){completed.add(key);animation.finish();delete el.dataset.reveal;}
      active.clear();
    }
  };
  root.AppMotion=api;
  root.addEventListener?.('farmappearancechange',()=>{
    const nowReduced=!!reduced();
    if(nowReduced)api.finish(true);
    else if(wasReduced&&lastView?.isConnected)api.mount(lastView,lastKey);
    wasReduced=nowReduced;
  });
  root.document?.addEventListener('focusin',event=>{if(event.target.closest?.('[data-reveal="running"]'))api.finish();});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
