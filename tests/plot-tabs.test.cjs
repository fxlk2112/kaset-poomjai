const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function harness({calm=false,animate=true}={}){
  let frame=null;
  const animations=[],observers=[],listeners={},document={activeElement:null};
  function element(){
    const el={style:{},setAttribute(){}};
    if(animate)el.animate=(frames,options)=>{
      let resolve;
      const a={frames,options,cancelled:false,finished:new Promise(r=>resolve=r),cancel(){this.cancelled=true;resolve();}};
      animations.push(a);return a;
    };
    return el;
  }
  document.createElement=element;
  const context={document,AppAppearance:{reduced:()=>calm},matchMedia:()=>({matches:false}),getComputedStyle:e=>e.style,
    requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame:()=>frame=null,addEventListener:(k,fn)=>listeners[k]=fn,
    ResizeObserver:class {constructor(cb){this.cb=cb;observers.push(this);}observe(){}disconnect(){this.disconnected=true;}}};
  vm.runInNewContext(fs.readFileSync('js/plot-tabs.js','utf8'),context);
  function view(selected,key='plot-a'){
    const scroller={scrollLeft:0,clientWidth:220};
    const buttons=['overview','cycles','tasks','materials','setup'].map((name,i)=>Object.assign(element(),{
      dataset:{plotTab:name},offsetLeft:4+i*100,offsetWidth:100,
      focus(){document.activeElement=this;},click(){this.clicked=true;}
    }));
    const track={dataset:{plotId:key},isConnected:true,clientWidth:508,parentElement:scroller,classList:{add(){}},
      querySelector:s=>s==='.detail-tab.active'?buttons[selected]:track.thumb,querySelectorAll:()=>buttons,
      prepend:e=>track.thumb=e,addEventListener:(k,fn)=>track[k]=fn,contains:e=>buttons.includes(e)};
    return {querySelector:()=>track,track,buttons,scroller};
  }
  return {api:context.PlotTabs,view,animations,observers,document,frame(){const fn=frame;frame=null;fn?.();},calm(){calm=true;listeners.farmappearancechange();}};
}

test('selection keeps keyboard focus and exposes an offscreen tab after DOM replacement',()=>{
  const h=harness(),old=h.view(0);h.api.mount(old);h.frame();old.buttons[0].focus();
  h.api.capture(old,'setup');const next=h.view(4);h.api.mount(next);h.frame();
  assert.equal(h.document.activeElement,next.buttons[4]);
  assert.equal(next.scroller.scrollLeft,288);
  assert.equal(h.animations.length,2);
  h.observers.at(-1).cb();assert.equal(h.animations[0].cancelled,false,'initial resize delivery must not cancel the slide');
  next.scroller.clientWidth=508;h.observers.at(-1).cb();
  assert.equal(h.animations[0].cancelled,true,'real viewport changes settle selection immediately');
});

test('rapid selection cancels old motion and never carries focus or motion into a different plot',()=>{
  const h=harness(),first=h.view(0);h.api.mount(first);h.frame();first.buttons[0].focus();
  h.api.capture(first,'tasks');const second=h.view(2);h.api.mount(second);h.frame();
  h.api.capture(second,'cycles');const third=h.view(1);h.api.mount(third);h.frame();
  assert.equal(h.animations[0].cancelled,true);assert.equal(h.animations[1].cancelled,true);
  assert.equal(h.document.activeElement,third.buttons[1]);
  h.api.capture(third,'setup');h.api.mount(h.view(0,'plot-b'));h.frame();
  assert.equal(h.animations.length,4);
  assert.ok(h.animations.every(a=>a.cancelled));
});

test('calm mode and missing animation support keep selection usable without motion',()=>{
  for(const options of [{calm:true},{animate:false}]){
    const h=harness(options),first=h.view(0);h.api.mount(first);h.frame();
    h.api.capture(first,'setup');const next=h.view(4);h.api.mount(next);h.frame();
    assert.equal(h.animations.length,0);assert.ok(next.track.thumb.style.clipPath);
    assert.equal(next.scroller.scrollLeft,288);
  }
  const h=harness(),first=h.view(0);h.api.mount(first);h.frame();h.api.capture(first,'tasks');
  h.api.mount(h.view(2));h.frame();h.calm();assert.ok(h.animations.every(a=>a.cancelled));
});

test('arrow keys wrap and Home/End reach the first and last plot views',()=>{
  const h=harness(),v=h.view(0);h.api.mount(v);h.frame();
  for(const [key,from,to] of [['ArrowLeft',0,4],['ArrowRight',4,0],['Home',2,0],['End',1,4]]){
    let prevented=false;
    v.track.keydown({key,target:v.buttons[from],preventDefault(){prevented=true;}});
    assert.equal(prevented,true);assert.equal(h.document.activeElement,v.buttons[to]);assert.equal(v.buttons[to].clicked,true);
  }
});
