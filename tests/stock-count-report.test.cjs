const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  const S = {stock: [
    {id: 'a', code: '001', name: '=Test & <A>', category: 'ยา', qty: 5, openQty: 0.5, unit: 'ขวด', size: '500 ซีซี'},
    {id: 'b', name: 'ปุ๋ย', category: 'ปุ๋ย', qty: 0, unit: 'ถุง'}
  ], stockCounts: []};
  const context = vm.createContext({S, Blob, TextEncoder});
  for (const source of ['stock-count-core', 'project-docx', 'stock-count-report']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/' + source + '.js'), 'utf8'), context);
  }
  const core = vm.runInContext('StockCountCore', context);
  const report = vm.runInContext('StockCountReport', context);
  const save = (id, date, entries, mode = 'record') => {
    const draft = {snapshot: core.snapshot(S), entries};
    const result = core.commit(S, draft, {id, date, createdAt: Date.parse(date), note: 'QA', mode});
    Object.assign(S, result.staged);
  };
  return {S, core, report, save, context};
}

test('applying a count preserves the original discrepancy even after movements and another round', () => {
  const {S, report, save} = setup();
  S.stock[0].qty = 10;
  save('applied', '2026-12-01', {a: {sealed: '8', opened: '125.5'}}, 'apply');
  const first = report.compare(S, 'applied')[0];
  assert.equal(first.discrepancy, true);
  assert.equal(first.different, false);
  assert.equal(first.sealed.before, 10);
  assert.equal(first.sealed.countDelta, -2);
  assert.equal(first.sealed.delta, 0);
  assert.equal(first.opened.before, 250);
  assert.equal(first.opened.countDelta, -124.5);
  assert.equal(first.opened.delta, 0);
  S.stock[0].qty = 7;
  S.stock[0].openQty = 0.2;
  save('second', '2026-12-02', {a: {sealed: '7'}}, 'apply');
  const current = report.compare(S).find(row => row.id === 'a');
  assert.equal(current.sealed.before, 7);
  assert.equal(current.sealed.countDelta, 0);
  assert.equal(current.opened.before, 250);
  assert.equal(current.opened.delta, -25.5);
  const previous = report.compare(S, 'applied')[0];
  assert.equal(previous.sealed.before, 10);
  assert.equal(previous.sealed.countDelta, -2);
  assert.equal(previous.sealed.delta, -1);
  const untouched = report.compare(S, 'second')[0].opened;
  assert.equal(untouched.before, 100);
  assert.equal(untouched.counted, null);
  assert.equal(untouched.countDelta, null);
  assert.equal(untouched.delta, null);
});

test('missing pre-count balances remain unknown, while a real zero is measurable', () => {
  const {S, report, save} = setup();
  save('old', '2026-12-01', {a: {sealed: '0', opened: '100'}, b: {sealed: '4'}}, 'apply');
  const original = S.stockCounts[0].items[0];
  original.before = {sealed: null, opened: ''};
  const rows = report.compare(S);
  const a = rows.find(row => row.id === 'a');
  assert.equal(a.sealed.before, null);
  assert.equal(a.opened.before, null);
  assert.equal(a.opened.countDelta, null);
  assert.equal(a.discrepancy, false);
  assert.equal(a.opened.delta, 0);
  delete original.before;
  assert.equal(report.compare(S).find(row => row.id === 'a').sealed.countDelta, null);
  const b = rows.find(row => row.id === 'b');
  assert.equal(b.sealed.before, 0);
  assert.equal(b.sealed.countDelta, 4);
  assert.equal(b.discrepancy, true);
});

test('latest per measured field skips carried balances, preserves zero and distinguishes uncounted items', () => {
  const {S, report, save} = setup();
  save('first', '2026-12-01', {a: {sealed: '6', opened: '120.5'}});
  save('next', '2026-12-02', {a: {sealed: '0'}});
  const snapshot = JSON.stringify(S);
  const rows = report.compare(S);
  const item = rows.find(r => r.id === 'a');
  assert.equal(item.sealed.counted, 0);
  assert.equal(item.sealed.delta, 5);
  assert.equal(item.sealed.date, '2026-12-02');
  assert.equal(item.opened.date, '2026-12-01');
  assert.equal(item.opened.counted, 120.5);
  assert.equal(item.opened.current, 250);
  assert.equal(item.opened.delta, 129.5);
  const never = rows.find(r => r.id === 'b');
  assert.equal(never.missing, true);
  assert.equal(never.sealed.delta, null);
  const single = report.compare(S, 'next');
  assert.equal(single.length, 1);
  assert.equal(single[0].opened.counted, null);
  assert.equal(JSON.stringify(S), snapshot);
});

test('corrections supersede their original fields but keep the date and priority of that round', () => {
  const {S, report, save, core} = setup();
  save('first', '2026-12-01', {a: {sealed: '8', opened: '100'}});
  save('next', '2026-12-03', {a: {sealed: '4'}});
  S.stockCounts = core.correct(S, 'first', 'a', {sealed: '1', opened: '200'},
    {id: 'change', date: '2026-12-06', mode: 'record', note: 'QA'}).staged.stockCounts;
  const item = report.compare(S).find(r => r.id === 'a');
  assert.equal(item.sealed.counted, 4);
  assert.equal(item.opened.counted, 200);
  assert.equal(item.opened.date, '2026-12-01');
  assert.equal(item.opened.corrected, true);
  assert.equal(item.opened.before, 250);
  assert.equal(item.opened.countDelta, -50);
  assert.equal(report.compare(S, 'first')[0].sealed.countDelta, -4);
  assert.equal(report.compare(S, 'first')[0].sealed.counted, 1);
  assert.equal(report.compare(S, 'change').length, 0);
});

test('an older count without flags, changed packaging, and a removed product keep their recorded units', () => {
  const {S, report, save} = setup();
  save('old', '2026-11-30', {a: {sealed: '2', opened: '225'}});
  delete S.stockCounts[0].items[0].countedFields;
  S.stock[0].size = '1 ลิตร';
  const item = report.compare(S, 'old')[0];
  assert.equal(item.opened.counted, 225);
  assert.equal(item.opened.current, 0.5);
  assert.equal(item.opened.countUnit, 'ซีซี');
  assert.equal(item.opened.currentUnit, 'ลิตร');
  assert.equal(item.opened.delta, null);
  assert.equal(item.opened.before, 250);
  assert.equal(item.opened.countDelta, -25);
  assert.equal(item.sealed.delta, null);
  assert.equal(item.incompatible, true);
  S.stock.shift();
  const removed = report.compare(S, 'old')[0];
  assert.equal(removed.sealed.current, null);
  assert.equal(removed.sealed.counted, 2);
  assert.equal(removed.sealed.countDelta, -3);
  assert.equal(removed.different, false);
});

test('filtered report downloads an Excel workbook using numeric cells and escaped literal text; guards account changes', async () => {
  const {S, report, save, context} = setup();
  save('a1', '2026-12-13', {a: {sealed: '6'}});
  const outputs = [];
  let account = 'first';
  Object.assign(context, {
    StockCount: {active: true, owner: () => account}, stockIsSharedView: () => false,
    rerender() {}, window: {scrollTo() {}}, dateLabel: d => d, todayISO: () => '2026-12-20',
    document: {getElementById: () => ({}), querySelectorAll: () => []},
    downloadBlob: (name, blob) => outputs.push({name, blob}),
    esc: s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  });
  report.open();
  report.filter('status', 'different');
  report.excel();
  assert.equal(outputs.length, 1);
  assert.match(outputs[0].name, /\.xlsx$/);
  const file = outputs[0].blob;
  assert.equal(file.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const text = await file.text();
  assert.ok(text.startsWith('PK'));
  assert.match(text, /xl\/worksheets\/sheet1.xml/);
  assert.match(text, /=Test &amp; &lt;A&gt;/);
  assert.doesNotMatch(text, /<f>|<row r="6"/);
  assert.match(text, /r="G5" s="\d+"><v>5<\/v>/);
  assert.match(text, /r="H5" s="\d+"><v>6<\/v>/);
  assert.match(text, /r="I5" s="\d+"><v>1<\/v>/);
  assert.match(text, /r="J5" s="\d+"><v>5<\/v>/);
  assert.match(text, /r="K5" s="\d+"><v>-1<\/v>/);
  assert.match(text, /r="L5" s="\d+"\/>/);
  assert.match(text, /autoFilter ref="A4:S5"/);
  assert.match(text, /mergeCell ref="L3:R3"/);
  assert.match(text, /fitToWidth="1"/);
  account = 'second';
  report.excel();
  report.print();
  assert.equal(outputs.length, 1);
  assert.equal(S.stock[0].qty, 5);
});

test('print uses the selected round and filter, repeats table headings and cleans up after the dialog', () => {
  const {report, save, context} = setup();
  save('first', '2026-12-01', {a: {sealed: '4'}, b: {sealed: '0'}}, 'apply');
  save('last', '2026-12-10', {a: {sealed: '4'}});
  let printed, sheet, cleanup;
  const classes = new Set();
  Object.assign(context, {
    StockCount: {active: true, owner: () => 'qa'}, stockIsSharedView: () => false,
    rerender() {}, dateLabel: d => d, todayISO: () => '2026-12-20',
    esc: s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
    document: {
      getElementById: () => ({}), querySelectorAll: () => [],
      createElement: () => ({remove() { sheet = null; }}),
      body: {appendChild(element) { sheet = element; }, classList: {add: c => classes.add(c), remove: c => classes.delete(c)}}
    },
    window: {
      scrollTo() {},
      addEventListener(name, listener) { if (name === 'afterprint') cleanup = listener; },
      print() { printed = sheet.innerHTML; }
    }
  });
  report.open('first');
  report.filter('status', 'discrepancy');
  context.document.getElementById = () => null;
  report.print();
  assert.ok(classes.has('sc-report-printing'));
  assert.match(printed, /<thead>/);
  assert.match(printed, /2026-12-01/);
  assert.match(printed, /data-label="ก่อนนับ">5 /);
  assert.match(printed, /data-label="นับจริง"[^>]*>4 /);
  assert.match(printed, /data-label="ต่างจากยอดนับ"[^>]*>0<\/td>/);
  assert.match(printed, /-1<\/td>/);
  assert.doesNotMatch(printed, /2026-12-10|ปุ๋ย|<A>/);
  cleanup();
  assert.equal(sheet, null);
  assert.equal(classes.size, 0);
});
