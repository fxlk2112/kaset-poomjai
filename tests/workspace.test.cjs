const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const ui=read('js/workspace.js'),flows=read('js/workspace-flows.js');
test('wallet entry uses the existing wallet application for the owner only',()=>{
  const body=ui.match(/walletUrl\(\) \{([^}]+)\}/)[1];
  const url=(origin,enabled)=>vm.runInNewContext('(function(){'+body+'}).call({enabled:()=>enabled})',{window:{location:{origin}},enabled});
  const hosted='/wallet-preview.html?mode=lark';
  const wallet='https://farmultimate-wallet.carfork123.workers.dev/wallet-preview.html?mode=lark';
  assert.equal(url('http://127.0.0.1:4207',true),hosted);
  assert.equal(url('https://farmultimate-solutions.pages.dev',true),wallet);
  for(const origin of ['http://127.0.0.1:4207','https://farmultimate-solutions.pages.dev'])
    assert.equal(url(origin,false),'');
  for(const origin of ['http://127.0.0.1:4208','http://localhost:4207','https://example.com'])assert.equal(url(origin,true),'');
  assert.match(ui,/this.walletUrl\(\)\?navItem\('wallet'/);
  assert.match(ui,/navItem\('wallet','กระเป๋าเงิน','briefcase'\)/);
  assert.doesNotMatch(ui,/127\.0\.0\.1:4208/);
  const go=ui.slice(ui.indexOf('  go(key) {'),ui.indexOf("    if(typeof ConceptWorkflows"));
  let destination;
  const navigate=target=>vm.runInNewContext('({'+go+'}}).go.call({walletUrl:()=>target},"wallet")',{window:{location:{assign:value=>destination=value}},target});
  navigate(hosted);assert.equal(destination,hosted);
  destination=undefined;navigate('');assert.equal(destination,undefined);
  assert.match(read('wallet-preview.html'),/href="http:\/\/127.0.0.1:4207\/"/);
});

test('live activity search keeps typing focus and cannot rerender a departed page',()=>{
  const app=read('js/app.js');
  const snippet=app.slice(app.indexOf('let plannerQueryTimer;'),app.indexOf('App.clearPlannerSearch ='));
  let callback,renders=0,focused=0,selection;
  const input={value:'test',isConnected:true,selectionStart:2,selectionEnd:2};
  const ctx={App:{},plannerSearch:{},plannerFilter:'today',route:{view:'planner'},setTimeout:fn=>{callback=fn;return 1;},clearTimeout:()=>{},
    document:{activeElement:input,getElementById:()=>({focus:()=>focused++,setSelectionRange:(...args)=>selection=args})},rerender:()=>renders++};
  vm.createContext(ctx);vm.runInContext(snippet,ctx);
  ctx.App.plannerQueryInput(input,{});assert.equal(ctx.plannerSearch.query,'test');callback();
  assert.equal(renders,1);assert.equal(focused,1);assert.deepEqual(selection,[2,2]);
  ctx.App.plannerQueryInput(input,{});ctx.route.view='home';callback();assert.equal(renders,1);
  ctx.route.view='planner';input.isConnected=false;callback();assert.equal(renders,1);
});

test('workspace shell is enabled only for a signed-in owner surface',()=>{
  const body=ui.match(/enabled\(\) \{([^}]+)\}/)[1];
  const enabled=Auth=>vm.runInNewContext('(function(){'+body+'})()',{Auth});
  assert.equal(enabled({session:null}),false);
  assert.equal(enabled({session:{token:'a'},shareMode:true}),false);
  assert.equal(enabled({session:{token:'a'},landingMode:true}),false);
  assert.equal(enabled({session:{token:'a'}}),true);
  assert.match(ui,/if\(!enabled\)/);
  assert.match(flows,/if\(!Concept.enabled\(\)\)/);
});

test('team rerenders preserve current page without closing dialogs or reloading',()=>{
  const start=flows.indexOf('let workspaceTeamToken=null;');
  const end=flows.indexOf('const workflowsModalTask=',start);
  let loads=0,scopes=0,searches=0;
  const page={innerHTML:'existing'};
  const context={route:{view:'team'},Auth:{session:{token:'a'}},Concept:{enabled:()=>true},
    document:{getElementById:()=>page},workflowsRender:()=>{page.innerHTML='loading';},
    ConceptWorkflows:{scope:()=>scopes++,teamSearch:()=>searches++},Team:{open:()=>{loads++;page.innerHTML='page 2';}}};
  vm.createContext(context);vm.runInContext(flows.slice(start,end),context);
  context.render();assert.equal(loads,1);
  page.innerHTML='page 2 filtered';context.render();
  assert.equal(loads,1);assert.equal(page.innerHTML,'page 2 filtered');assert.equal(searches,1);
  context.route.view='home';context.render();context.route.view='team';context.render();assert.equal(loads,2);
  context.Auth.session.token='b';context.render();assert.equal(loads,3);
});

test('detail Back restores the prior view and direct crop notebooks fall back to their plot',()=>{
  const backSource=flows.slice(flows.indexOf('  back() {'),flows.indexOf('  scope() {'));
  const ctx={route:{view:'cycleDetail',cycleId:'cycle-1'},S:{},plotDetailTab:'overview',plotTaskCycle:'',cycleDetailTab:'tasks',cycleCal:{y:2026,m:9,sel:null},
    cycleById:()=>({plotId:'plot-1'}),plotById:()=>({id:'plot-1'}),render:()=>{ctx.renders++;},renders:0,
    App:{nav:key=>{ctx.nav=key;},projectBack:()=>{ctx.projectBack=true;},closeTrial:()=>{ctx.trialBack=true;}},
    window:{scrollTo:()=>{},scrollY:0},document:{getElementById:()=>({scrollTop:0}),querySelectorAll:()=>[]},requestAnimationFrame:()=>{}};
  vm.createContext(ctx);
  const back=vm.runInContext('({'+backSource+'}).back',ctx);
  back.call({backStack:[]});
  assert.equal(ctx.route.view,'plotDetail');assert.equal(ctx.route.plotId,'plot-1');assert.equal(ctx.plotDetailTab,'cycles');assert.equal(ctx.renders,1);
  ctx.route={view:'cycleDetail',cycleId:'cycle-1'};
  const prior={route:{view:'plotDetail',plotId:'plot-1'},plotDetailTab:'materials',plotTaskCycle:'cycle-1',cycleDetailTab:'overview',cycleCal:{y:2026,m:8,sel:null},y:0,viewY:0,focus:null};
  back.call({backStack:[prior]});
  assert.equal(ctx.route.view,'plotDetail');assert.equal(ctx.plotDetailTab,'materials');assert.equal(ctx.plotTaskCycle,'cycle-1');assert.equal(ctx.renders,2);
  ctx.route={view:'plotDetail',plotId:'plot-1'};back.call({backStack:[]});assert.equal(ctx.nav,'plots');
  ctx.route={view:'projectDetail'};back.call({backStack:[]});assert.equal(ctx.projectBack,true);
  ctx.route={view:'plots',trialId:'trial-1'};back.call({backStack:[]});assert.equal(ctx.trialBack,true);
  assert.match(flows,/cw-detail-return.*ConceptWorkflows\.back\(\)/);
  assert.match(ui,/cn-crumb-back.*ConceptWorkflows\.back\(\)/);
});

test('production assets keep public screens, offline shell and real API isolated from the demo',()=>{
  const index=read('index.html'),sw=read('sw.js'),css=read('css/workspace.css');
  for(const file of ['js/workspace.js','js/workspace-flows.js','css/workspace.css']){
    assert.ok(index.includes(file));assert.ok(sw.includes('/'+file));
  }
  assert.match(index,/serviceWorker.register/);
  assert.match(css,/body:not\(\.concept\)/);
  for(const content of [index,ui,flows,read('js/auth.js')])assert.doesNotMatch(content,/__preview|preview-only|demo-state|สำเนาทดลอง|สำเนา UI ทดลอง/);
  assert.match(ui,/workspaceOriginalHome\(\)/);
  assert.match(ui,/p.photoUrl/);
  assert.doesNotMatch(css,/#syncStatus\s*\{\s*display:none/);
  assert.match(read('js/auth.js'),/App.nav\('settings'\)/);
});
