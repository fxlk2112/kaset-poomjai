const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = name => fs.readFileSync('js/'+name+'.js','utf8');
function harness() {
  const scope = vm.createContext({
    console, localStorage:{getItem:()=>null,setItem(){}}, document:{querySelector:()=>null},
    ic:()=>'', esc:s=>String(s), render(){}, route:{year:2026,analyticsTab:'shop'},
    fixture:{stock:[],tasks:[],plots:[],cycles:[],sales:[]}
  });
  const stock = read('stock');
  vm.runInContext(read('data'),scope);
  vm.runInContext(stock.slice(stock.indexOf('function stockPriceCoverage'),stock.indexOf('function stockDuplicateIds')),scope);
  vm.runInContext(read('charts'),scope);
  vm.runInContext(read('reports-dashboard'),scope);
  return vm.runInContext('Object.assign(S,fixture); ({S,Charts,ReportsDashboard})',scope);
}
function sale(month,total,costTotal) {
  return {date:'2026-'+month+'-05',items:[{name:'ตัวอย่าง',qty:1,total,costTotal}]};
}

test('year view shows the annual ledger total, selecting a month and clearing does not change sales',()=>{
  const {S,ReportsDashboard:rp} = harness();
  S.sales.push(sale('02',230,50),sale('08',370,60));
  const before = JSON.stringify(S.sales);
  const output = () => rp.html().split('class="rp-chart-readout">')[1].split('</div>')[0];
  assert.match(output(),/รวมทั้งปี.*600 บาท.*110 บาท.*\+490/);
  rp.pickMonth(2);
  assert.match(output(),/ก.พ.*230 บาท.*50 บาท.*\+180/);
  assert.match(rp.html(),/กำลังดู กุมภาพันธ์[\s\S]*?ล้างเดือน/);
  rp.pickMonth(1);
  assert.match(output(),/ไม่มีรายการในเดือนนี้/);
  rp.clearMonth();
  assert.match(output(),/รวมทั้งปี.*600 บาท/);
  assert.doesNotMatch(rp.html(),/class="rp-month-scope"/);
  assert.equal(JSON.stringify(S.sales),before);
});
test('net chart separates losses, zero, positive, missing cost and no record',()=>{
  const {S,ReportsDashboard:rp} = harness();
  S.sales.push(sale('01',10,110),sale('02',220,20),sale('03',75,75),sale('04',42));
  rp.setChart(true);
  const html = rp.html();
  assert.match(html,/rp-column net below/);
  assert.match(html,/rp-column net"/);
  assert.match(html,/rp-missing">0/);
  assert.match(html,/rp-unpriced">\?/);
  assert.match(html,/rp-missing">–/);
  assert.match(html,/รวมทั้งปี.*รอตรวจ/);
  assert.equal((html.match(/class="rp-column net/g)||[]).length,2);
  assert.doesNotMatch(html,/NaN|Infinity/);
});
test('zero only, all losses, very small, very large and unknown amounts have bounded bars',()=>{
  for (const [revenue,cost] of [[10,10],[10,220],[1.11,1.10],[15000999,310],[15,undefined]]) {
    const {S,ReportsDashboard:rp} = harness();
    S.sales.push(sale('03',revenue,cost));
    rp.setChart(true);
    const html=rp.html();
    assert.doesNotMatch(html,/NaN|Infinity/);
    assert.match(html,/rp-axis/);
    for (const [,height,base] of html.matchAll(/--rp-h:([^%]+)%;--rp-base:([^%]+)%/g)) {
      assert.ok(+height>=0 && +base>=-1e-8 && +height + +base <=100.000001);
    }
  }
});
test('SVG renders no phantom bar for zero, escapes labels and describes missing values',()=>{
  const {Charts} = harness(), el={clientWidth:320};
  Charts.bars(el,[{label:'<x>',value:0},{label:'ว่าง',value:null},{label:'C',value:-3}]);
  assert.equal((el.innerHTML.match(/<rect /g)||[]).length,1);
  assert.match(el.innerHTML,/&lt;x&gt;/);
  assert.match(el.innerHTML,/aria-label=.*ไม่มีข้อมูล/);
  assert.doesNotMatch(el.innerHTML,/<x>|NaN/);
});
test('a missing observation breaks the market line and the series color survives theme switches',()=>{
  const {Charts} = harness(), el={clientWidth:300};
  Charts.line(el,[1,3,null,0,2,''].map((value,i)=>({label:String(i),value})),{color:'var(--series-1)'});
  assert.equal((el.innerHTML.match(/<polyline /g)||[]).length,2);
  assert.equal((el.innerHTML.match(/<circle /g)||[]).length,4);
  assert.match(el.innerHTML,/stroke="var\(--series-1\)"/);
  Charts.line(el,[{label:'A',value:3}]);
  assert.doesNotMatch(el.innerHTML,/polygon|polyline|NaN|Infinity/);
});
test('invalid dates do not shift the comparison axis and a single category fills the ring',()=>{
  const {Charts} = harness(), el={clientWidth:380};
  const dates=['2026-11-01','2026-11-31','invalid'];
  Charts.series(el,dates,[{label:'A',color:'green',points:dates.map(date=>({date,value:9,n:1})),expected:1}]);
  assert.equal((el.innerHTML.match(/<circle /g)||[]).length,1);
  assert.doesNotMatch(el.innerHTML,/NaN|invalid|11-31/);
  Charts.donut(el,[{label:'A',value:1,color:'green'}]);
  assert.match(el.innerHTML,/stroke-dasharray="100 100"/);
  Charts.donut(el,[{label:'A',value:0}]);
  assert.equal(el.innerHTML,'');
});
