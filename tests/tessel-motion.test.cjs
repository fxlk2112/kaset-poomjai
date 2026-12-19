const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function themeHarness({ supported = true, reduced = false } = {}) {
  const attrs = {}, transitions = [], circles = [], input = { value: 'unsaved quantity 1.5' };
  const html = { setAttribute:(k,v)=>attrs[k]=v, getAttribute:k=>attrs[k], removeAttribute:k=>delete attrs[k], animate:(frames,options)=>circles.push({frames,options}) };
  const doc = { documentElement:html, readyState:'loading', querySelector:()=>null, querySelectorAll:()=>[], getElementById:()=>null, addEventListener(){} };
  if (supported) doc.startViewTransition = update => {
    const done = deferred();
    const t = { ready:Promise.resolve(), updateCallbackDone:Promise.resolve(), finished:done.promise, skipped:false, skipTransition(){this.skipped=true;done.resolve();}, end:done.resolve };
    transitions.push(t); update(); return t;
  };
  const context = vm.createContext({document:doc, innerWidth:1000, innerHeight:800, localStorage:{getItem(){return null;},setItem(){}},
    matchMedia:q=>({matches:q.includes('reduced')&&reduced,addEventListener(){}}), Event, Date, setInterval(){}, dispatchEvent(){}, addEventListener(){},
    render(){throw Error('Must not rebuild a form');}, input });
  vm.runInContext(fs.readFileSync('js/appearance.js','utf8'),context);
  return { api:context.AppAppearance, attrs, transitions, circles, input };
}

test('theme wipe originates at the clicked control and preserves the unsaved form', async () => {
  const h=themeHarness();
  h.api.setTheme('dark',{getBoundingClientRect:()=>({left:800,top:20,width:40,height:40})}); await flush();
  assert.equal(h.attrs['data-theme'],'dark');
  assert.match(h.circles[0].frames.clipPath[0],/at 820px 40px/);
  assert.equal(h.circles[0].options.pseudoElement,'::view-transition-new(root)');
  assert.equal(h.input.value,'unsaved quantity 1.5');
  h.transitions[0].end(); await flush();
  assert.equal(h.attrs['data-theme-changing'],undefined);
});

test('same-theme selection, rapid toggles and reduced motion leave no transition lock', async () => {
  const h=themeHarness(); h.api.setTheme('dark'); await flush();
  h.api.setTheme('dark'); await flush();
  assert.equal(h.transitions[0].skipped,true); assert.equal(h.attrs['data-theme-changing'],undefined);
  h.api.toggle(); h.api.toggle(); await flush();
  assert.equal(h.attrs['data-theme'],'dark');
  h.api.setMotion('calm'); await flush();
  assert.equal(h.transitions.at(-1).skipped,true); assert.equal(h.attrs['data-theme-changing'],undefined);
  const count=h.transitions.length; h.api.toggle(); assert.equal(h.transitions.length,count);
  assert.equal(h.attrs['data-theme'],undefined);
  for (const options of [{supported:false},{reduced:true}]) {
    const fallback=themeHarness(options);fallback.api.setTheme('dark');
    assert.equal(fallback.attrs['data-theme'],'dark');assert.equal(fallback.transitions.length,0);
  }
});

function motionHarness({ supported=true }={}) {
  let calm=false, pending=null;
  const listeners={}, observers=[], animations=[];
  function node(id) {
    return {id,tagName:'SECTION',isConnected:true,dataset:{},parentElement:{closest:()=>null},querySelectorAll:()=>[],
      animate(frames,options){const done=deferred();const a={frames,options,finished:done.promise,finish(){done.resolve();},cancel(){done.resolve();}};animations.push(a);return a;}};
  }
  const nodes=[node('today'),node('projects')], view={isConnected:true,querySelectorAll:()=>nodes};
  const context={AppAppearance:{reduced:()=>calm},requestAnimationFrame:fn=>{pending=fn;return 1;},cancelAnimationFrame:()=>{pending=null;},addEventListener:(name,fn)=>listeners[name]=fn,document:{addEventListener:(name,fn)=>listeners[name]=fn}};
  if(supported)context.IntersectionObserver=class {constructor(cb){this.cb=cb;this.targets=[];observers.push(this);} observe(el){this.targets.push(el);} unobserve(el){this.targets=this.targets.filter(t=>t!==el);} disconnect(){this.targets=[];} enter(el){this.cb([{isIntersecting:true,target:el}]);}};
  vm.runInNewContext(fs.readFileSync('js/app-motion.js','utf8'),context);
  return {api:context.AppMotion,nodes,view,animations,observers,listeners,frame(){const fn=pending;pending=null;fn?.();},setCalm(value){calm=value;listeners.farmappearancechange();}};
}

test('cards enter only on native-scroll intersection, once per scene, and resume after Calm',async()=>{
  const h=motionHarness();h.api.mount(h.view,'overview');h.frame();
  assert.equal(h.animations.length,0);assert.equal(h.nodes[1].dataset.reveal,undefined);
  h.observers.at(-1).enter(h.nodes[0]);assert.equal(h.animations.length,1);
  assert.ok(h.animations[0].frames.every(frame=>frame.opacity>0 && !frame.transform),'visible controls stay in place during entry');
  h.animations[0].finish();await flush();
  h.api.mount(h.view,'overview');h.frame();
  assert.equal(h.observers.at(-1).targets.length,1);assert.equal(h.observers.at(-1).targets[0],h.nodes[1]);
  h.setCalm(true);assert.equal(h.observers.at(-1).targets.length,0);
  h.setCalm(false);h.frame();h.observers.at(-1).enter(h.nodes[1]);
  assert.equal(h.animations.length,2);assert.equal(h.nodes[1].dataset.reveal,'running');
  h.listeners.focusin({target:{closest:()=>h.nodes[1]}});await flush();
  assert.equal(h.nodes[1].dataset.reveal,undefined);
  const fallback=motionHarness({supported:false});fallback.api.mount(fallback.view,'overview');fallback.frame();
  assert.equal(fallback.nodes[0].dataset.reveal,undefined);assert.equal(fallback.animations.length,0);
});
