/* Presentation only: a rounded selection track that survives the app's rerenders. */
(function(root){
  'use strict';
  let current=null,pending=null,resize=null,frame=0;
  const running=new Set();
  const reduced=()=>!!(root.AppAppearance?.reduced() || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  function stop(){for(const animation of running)animation.cancel();running.clear();}
  function play(element,frames,duration){
    if(reduced() || !element.animate)return;
    const animation=element.animate(frames,{duration,easing:'cubic-bezier(.22,1,.36,1)'});
    running.add(animation);
    animation.finished.catch(()=>{}).finally(()=>running.delete(animation));
  }
  function bounds(button){return {left:button.offsetLeft,right:button.offsetLeft+button.offsetWidth};}
  function clip(box,width){return `inset(4px ${Math.max(4,width-box.right)}px 4px ${Math.max(4,box.left)}px round 999px)`;}
  function revealSelection(scroller,button){
    const left=button.offsetLeft,right=left+button.offsetWidth;
    if(left<scroller.scrollLeft+4)scroller.scrollLeft=Math.max(0,left-4);
    else if(right>scroller.scrollLeft+scroller.clientWidth-4)scroller.scrollLeft=right-scroller.clientWidth+4;
  }
  const api={
    capture(view,next){
      const track=view?.querySelector('.plot-detail-tabs'),selected=track?.querySelector('.detail-tab.active');
      if(!selected || selected.dataset.plotTab===next){pending=null;return;}
      const thumb=track.querySelector('.plot-tab-indicator');
      pending={key:track.dataset.plotId,box:bounds(selected),clip:thumb?root.getComputedStyle(thumb).clipPath:null,
        scroll:track.parentElement.scrollLeft,focus:!!track.contains(root.document.activeElement)};
    },
    mount(view){
      if(frame)root.cancelAnimationFrame(frame);frame=0;
      resize?.disconnect();resize=null;stop();
      const track=view?.querySelector('.plot-detail-tabs');
      if(!track){pending=null;current=null;return;}
      const previous=pending?.key===track.dataset.plotId?pending:null;
      const oldScroll=current?.key===track.dataset.plotId?current.scroller.scrollLeft:0;
      pending=null;
      const scroller=track.parentElement,selected=track.querySelector('.detail-tab.active');
      if(!selected)return;
      current={key:track.dataset.plotId,scroller};
      const thumb=root.document.createElement('span');
      thumb.className='plot-tab-indicator';thumb.setAttribute('aria-hidden','true');track.prepend(thumb);
      track.addEventListener('keydown',event=>{
        const buttons=[...track.querySelectorAll('[data-plot-tab]')],index=buttons.indexOf(event.target);
        if(index<0 || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
        buttons[next].focus({preventScroll:true});buttons[next].click();
      });
      frame=root.requestAnimationFrame(()=>{
        frame=0;if(!track.isConnected)return;
        scroller.scrollLeft=previous?.scroll??oldScroll;
        const target=bounds(selected),width=track.clientWidth,end=clip(target,width);
        thumb.style.clipPath=end;track.classList.add('has-tab-indicator');
        if(previous){
          const stretch={left:Math.min(previous.box.left,target.left),right:Math.max(previous.box.right,target.right)};
          play(thumb,[{clipPath:previous.clip&&previous.clip!=='none'?previous.clip:clip(previous.box,width),offset:0},{clipPath:clip(stretch,width),offset:.36},{clipPath:end,offset:1}],480);
          play(selected,[{transform:'scale(.92)'},{transform:'scale(1.015)',offset:.7},{transform:'scale(1)'}],360);
          if(previous.focus)selected.focus({preventScroll:true});
        }
        revealSelection(scroller,selected);
        if(root.ResizeObserver){
          // Ignore initial delivery; only a real size change should stop an in-flight slide.
          let lastWidth=width,lastViewport=scroller.clientWidth;
          resize=new root.ResizeObserver(()=>{
            if(lastWidth===track.clientWidth&&lastViewport===scroller.clientWidth)return;
            lastWidth=track.clientWidth;lastViewport=scroller.clientWidth;
            stop();thumb.style.clipPath=clip(bounds(selected),lastWidth);revealSelection(scroller,selected);
          });
          resize.observe(track);resize.observe(scroller);
        }
      });
    }
  };
  root.addEventListener?.('farmappearancechange',()=>{if(reduced())stop();});
  root.PlotTabs=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
