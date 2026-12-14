const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function evaluate(code) {
  const read = file => fs.readFileSync(file,'utf8');
  const ctx = vm.createContext({Date,console,localStorage:{getItem:()=>null,setItem(){}}});
  const stock = read('js/stock.js');
  vm.runInContext(read('js/data.js'),ctx);
  vm.runInContext(stock.slice(stock.indexOf('function stockPriceCoverage'),stock.indexOf('function stockDuplicateIds')),ctx);
  vm.runInContext(read('js/reports-dashboard.js'),ctx);
  return JSON.parse(JSON.stringify(vm.runInContext(code,ctx)));
}

test('farm totals reconcile across months, plots, rounds and cost categories without adding projected or mirrored costs', () => {
  const m = evaluate(`
    const state = {
      plots:[{id:'a',name:'A'},{id:'b',name:'B'}], stock:[],
      cycles:[{id:'a1',plotId:'a',plant:'ข้าวโพด',status:'closed'},{id:'b1',plotId:'b',plant:'คะน้า',status:'active'}],
      tasks:[
        {id:'1',date:'2026-11-30',doneDate:'2026-12-01',status:'done',plotId:'a',cycleId:'a1',projectId:'p',cost:50,costCat:'fertilizer',costItems:[{category:'fertilizer',totalCost:50}],revenue:200,harvestQty:10,type:'harvest'},
        {id:'2',date:'2026-12-02',status:'failed',execution:'partial',plotId:'b',cycleId:'b1',cost:25,costCat:'labor'},
        {id:'3',date:'2026-12-03',status:'done',cost:10,costCat:'labor'},
        {id:'4',date:'2026-12-04',status:'done',plotId:'a',cycleId:'a1',cost:0,costItems:[{category:'fertilizer',totalCost:null,amountPending:true}],dataStatus:'pending'},
        {id:'5',date:'2026-12-05',status:'planned',plotId:'a',cost:900},
        {id:'6',date:'2026-12-06',status:'failed',plotId:'a',cost:700},
        {id:'7',date:'2026-11-07',status:'done',plotId:'a',cost:20,costCat:'labor'},
        {id:'8',status:'done',cost:90}
      ],sales:[{date:'2026-12-08',items:[{total:999}]}]
    };
    const before = JSON.stringify(state);
    const m = reportsFarmModel(state,2026,{month:12});
    const picked = reportsFarmModel(state,2026,{month:12,plot:'a',cycle:'a1'});
    const central = reportsFarmModel(state,2026,{month:12,plot:REPORTS_CENTRAL});
    ({finance:m.finance,plots:m.plots.reduce((n,r)=>n+r.cost,0),rounds:m.rounds.reduce((n,r)=>n+r.cost,0),
      costs:m.costs.reduce((n,r)=>n+r.value,0),month:m.months[11],prior:m.months[10],pending:m.pending.length,undated:m.undated.length,
      selected:picked.finance,central:central.finance,unchanged:before===JSON.stringify(state)});
  `);
  assert.deepEqual({...m.finance,margin:Number(m.finance.margin.toFixed(1))},{revenue:200,cost:85,net:115,margin:57.5});
  for (const prop of ['plots','rounds','costs']) assert.equal(m[prop],85);
  assert.equal(m.month.cost,85);
  assert.equal(m.prior.cost,20);
  assert.equal(m.pending,1);
  assert.equal(m.undated,1);
  assert.equal(m.selected.cost,50);
  assert.equal(m.central.cost,10);
  assert.equal(m.unchanged,true);
});

test('harvest combines compatible mass units and keeps other units and missing amounts separate', () => {
  const h = evaluate(`reportsHarvest([
    {type:'harvest',harvestQty:2,harvestUnit:'กก.',revenue:20},
    {type:'harvest',harvestQty:500,harvestUnit:'กรัม',revenue:5},
    {type:'harvest',qty:10,harvestUnit:'ฝัก',revenue:15},
    {type:'harvest',harvestQty:null,revenue:3},
    {type:'expense',incomeMode:'general',harvestQty:100,revenue:500}
  ],()=> 'ข้าวโพด')`);
  assert.equal(h.kg,2.5);
  assert.equal(h.missing,1);
  assert.equal(h.rows.find(r=>r.unit==='กก.').revenue,25);
  assert.equal(h.rows.find(r=>r.unit==='ฝัก').qty,10);
});

test('shop shows net sales after discount, does not value unknown sale costs, and keeps current inventory independent of date', () => {
  const m = evaluate(`
    const state = {sales:[
      {date:'2026-12-08',discount:10,items:[{name:'ปุ๋ย',qty:2,total:100,costTotal:45}]},
      {date:'2026-12-09',status:'void',items:[{total:600,costTotal:25}]},
      {date:'2026-11-04',items:[{name:'รายการเก่า',qty:1,total:80}]},
    ],stock:[{name:'ปุ๋ย',qty:3,openQty:.5,avgCost:50},{name:'ไม่ทราบทุน',qty:1}]};
    const month = reportsShopModel(state,2026,12),year = reportsShopModel(state,2026,0);
    const unpriced=reportsShopModel({...state,stock:[state.stock[1]]},2026,0);
    ({month,year,unpricedValue:unpriced.valuedTotal});
  `);
  assert.equal(m.month.revenue,90);
  assert.equal(m.month.count,1);
  assert.equal(m.month.net,45);
  assert.equal(m.month.products[0].revenue,100);
  assert.equal(m.year.revenue,170);
  assert.equal(m.year.cost,null);
  assert.equal(m.year.net,null);
  assert.equal(m.year.missing,1);
  assert.equal(m.year.months[10].cost,null);
  assert.deepEqual(m.month.inventory,m.year.inventory);
  assert.equal(m.year.inventory.total,175);
  assert.equal(m.year.coverage.missing,1);
  assert.equal(m.year.valuedTotal,175);
  assert.equal(m.unpricedValue,null);
});
