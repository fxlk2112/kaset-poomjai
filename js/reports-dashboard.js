"use strict";

const REPORTS_CENTRAL = '__farm__';
const REPORTS_TABS = [['farm','ฟาร์ม','leaf'], ['shop','ร้านค้าและคลัง','box'], ['work','งานและโครงการ','briefcase']];

function reportsRecordedDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

function reportsPeriod(year, month = 0) {
  const prefix = String(year) + (month ? '-' + String(month).padStart(2, '0') : '');
  const endDay = month ? new Date(Date.UTC(year, month, 0)).getUTCDate() : 31;
  return {
    matches: date => typeof date === 'string' && date.startsWith(prefix + '-') && reportsRecordedDay(date),
    from: month ? prefix + '-01' : year + '-01-01',
    to: month ? prefix + '-' + endDay : year + '-12-31',
    label: month ? THAI_MONTHS[month - 1] + ' ' + (year + 543) : 'พ.ศ. ' + (year + 543)
  };
}

function reportsHarvest(tasks, cropName) {
  const grouped = new Map();
  let missing = 0;
  for (const t of tasks) {
    if (taskIncomeMode(t) !== 'harvest') continue;
    const raw = t.harvestQty ?? (t.type === 'harvest' ? t.qty : null);
    if (raw == null || raw === '' || !Number.isFinite(Number(raw)) || Number(raw) < 0) {
      missing++;
      continue;
    }
    const savedUnit = String(t.harvestUnit || 'กก.').trim();
    const mass = ['kg','กก','กก.','กิโลกรัม','g','กรัม'].includes(savedUnit.toLowerCase());
    const unit = mass ? 'กก.' : savedUnit || 'ไม่ระบุหน่วย';
    const qty = ['g','กรัม'].includes(savedUnit.toLowerCase()) ? Number(raw) / 1000 : Number(raw);
    const crop = cropName(t);
    const key = JSON.stringify([crop,unit]);
    const row = grouped.get(key) || {crop, unit, qty:0, revenue:0, records:0};
    row.qty += qty;
    row.revenue += Number(t.revenue) || 0;
    row.records++;
    grouped.set(key,row);
  }
  const rows = [...grouped.values()].sort((a,b) => a.unit.localeCompare(b.unit,'th') || b.qty - a.qty);
  const kg = rows.filter(row => row.unit === 'กก.');
  return {rows, missing, kg:kg.length ? kg.reduce((sum,row) => sum + row.qty,0) : null};
}

function reportsFarmModel(state, year, filters = {}) {
  const period = reportsPeriod(year, filters.month);
  const fullYear = reportsPeriod(year);
  const plotNames = new Map((state.plots || []).map(p => [p.id,p]));
  const cycles = new Map((state.cycles || []).map(c => [c.id,c]));
  const actual = actualTasks(state).filter(t => {
    const plot = filters.plot;
    if (plot === REPORTS_CENTRAL) return !t.plotId;
    return (!plot || t.plotId === plot) && (!filters.cycle || t.cycleId === filters.cycle);
  });
  const dated = actual.filter(t => fullYear.matches(taskRecordDate(t)));
  const tasks = dated.filter(t => period.matches(taskRecordDate(t)));
  const scoped = {...state,tasks};
  const yearState = {...state,tasks:dated};
  const hasMonths = new Set(dated.map(t => taskRecordDate(t).slice(5,7)));
  const months = monthlySeries(yearState,year).map((row,index) => ({
    ...row, month:index + 1, recorded:hasMonths.has(String(index + 1).padStart(2,'0'))
  }));
  // Use posted task totals once per group. Detail rows and project links are other views of those same tasks.
  const groups = (keyFor, describe) => {
    const buckets = new Map();
    for (const t of tasks) {
      const key = keyFor(t);
      if (!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(t);
    }
    return [...buckets].map(([key, rows]) => ({
      ...describe(key), ...taskFinance({...state,tasks:rows}, () => true), count:rows.length
    })).sort((a,b) => b.net - a.net);
  };
  const plots = groups(t => t.plotId || '', id => ({
    name:id ? plotNames.get(id)?.name || 'แปลงเดิมที่ไม่พบ' : 'งานส่วนกลาง',
    plotId:plotNames.has(id) ? id : ''
  }));
  const rounds = groups(t => cycles.has(t.cycleId) ? t.cycleId : '', id => {
    const cycle = cycles.get(id);
    if (!cycle) return {name:'ไม่ผูกรอบปลูก', status:'งานส่วนกลาง / รายการไม่ผูกรอบ'};
    return {
      name:[plotNames.get(cycle.plotId)?.name,cycle.plant,'รอบ ' + (cycle.round || '—')].filter(Boolean).join(' · '),
      cycleId:id, status:cycle.status === 'active' ? 'กำลังปลูก' : 'ปิดรอบแล้ว'
    };
  });
  const cropName = t => cropBaseName(cycles.get(t.cycleId)?.plant || plotNames.get(t.plotId)?.crop) || 'ไม่ระบุพืช';
  const pending = tasks.filter(t => taskDataPending(t) || (t.costItems || []).some(i => i.amountPending && !materialIsSupported(i)));
  const harvestRevenue = taskFinance(scoped,t => taskIncomeMode(t) === 'harvest').revenue;
  const undated = actual.filter(t => !reportsRecordedDay(taskRecordDate(t)));
  return {
    tasks, scoped, period, months, plots, rounds, pending, undated, harvestRevenue,
    finance:ytdFinance(scoped,year), costs:costBreakdown(scoped,year).filter(row => row.value),
    crops:cropMargins(scoped,year), stages:cycleStageFinance(scoped,year),
    harvest:reportsHarvest(tasks,cropName)
  };
}

function reportsShopModel(state, year, month) {
  const period = reportsPeriod(year,month);
  const fullYear = reportsPeriod(year);
  const yearSales = activeSales(state).filter(s => fullYear.matches(s.date));
  const sales = yearSales.filter(s => period.matches(s.date));
  const scoped = {...state,sales};
  const monthRows = salesMonthlySeries({...state,sales:yearSales},year).map((row,index) => {
    const monthKey = String(index + 1).padStart(2,'0');
    const rows = yearSales.filter(s => s.date.slice(5,7) === monthKey);
    const costs = rows.map(s => saleCost(s,state));
    const cost = costs.includes(null) ? null : costs.reduce((sum,value) => sum + value,0);
    return {...row, month:index + 1, revenue:row.value, cost, value:cost === null ? null : row.value - cost, recorded:rows.length > 0};
  });
  const stock = (state.stock || []).map(item => {
    const qty = (Number(item.qty) || 0) + (Number(item.openQty) || 0);
    return {...item, available:qty, value:qty * (Number(item.avgCost) || 0)};
  });
  const coverage = stockPriceCoverage(stock);
  const inventory = stockValue(state);
  return {
    period, months:monthRows, count:sales.length, revenue:salesRevenue(scoped,year),
    cost:salesCostYTD(scoped,year), net:salesProfitYTD(scoped,year),
    missing:sales.filter(s => saleCost(s,state) === null).length,
    products:topSaleItems(scoped,year,8), customers:topCustomers(scoped,year,8),
    inventory, coverage, valuedTotal:coverage.missing && !coverage.priced ? null : inventory.total,
    stockTop:stock.filter(row => row.value > 0).sort((a,b) => b.value - a.value).slice(0,8),
    stockOut:stock.filter(row => row.available <= 0).length,
    stockLow:stock.filter(row => row.available > 0 && row.available <= 5).length
  };
}

const ReportsDashboard = (() => {
  const filters = {month:0, plot:'', cycle:''};
  let netView = false, chartResize;
  const n = value => fmtNum(value);
  const money = value => value === null ? 'รอตรวจ' : fmtMoney(Math.round(value * 100) / 100);
  const baht = value => value === null ? 'รอตรวจ' : money(value) + ' บาท';
  const tone = value => value < 0 ? 'negative' : value > 0 ? 'positive' : '';
  const empty = (text = 'ยังไม่มีข้อมูลในช่วงที่เลือก') => `<div class="rp-empty">${ic('chart')}<p>${esc(text)}</p></div>`;
  const action = (method,id,text) => `<button type="button" class="rp-text-button" data-rp-id="${esc(id)}" onclick="ReportsDashboard.open('${method}',this)">${esc(text)} ${ic('chevron')}</button>`;
  const card = (title, subtitle, html, cls = '') => `<section class="rp-card ${cls}"><header><h2>${title}</h2>${subtitle ? '<p>' + subtitle + '</p>' : ''}</header>${html}</section>`;
  const metric = (label,value,unit,sub,icon,cls = '') => `<div class="rp-metric ${cls}"><span>${ic(icon)} ${label}</span><strong>${value}${unit ? ' <small>' + unit + '</small>' : ''}</strong><p>${sub}</p></div>`;
  const table = (label, headings, rows, opts = '') => rows.length ? `<div class="rp-table-scroll" role="region" aria-label="${esc(label)}" tabindex="0"><table class="${opts}"><thead><tr>${headings.map(h => '<th scope="col">' + h + '</th>').join('')}</tr></thead><tbody>${rows.map(row => '<tr><th scope="row">' + row[0] + '</th>' + row.slice(1).map((cell,i) => '<td data-label="' + esc(headings[i+1]) + '">' + cell + '</td>').join('') + '</tr>').join('')}</tbody></table></div>` : empty();
  const details = (title, html) => `<details class="rp-details"><summary>${title}</summary>${html}</details>`;
  const signed = value => `<b class="${tone(value)}">${value > 0 ? '+' : ''}${money(value)}</b>`;

  // Keep an honest zero line even with returns, tiny amounts or a loss-only year.
  function monthScale(rows) {
    const values = rows.filter(r=>r.recorded).flatMap(r=>netView ? [r.value] : [r.revenue,r.cost]).filter(Number.isFinite);
    const hi = Math.max(0,...values), lo = Math.min(0,...values);
    const rough = Math.max(.01,(hi-lo || 4)/4);
    const power = 10 ** Math.floor(Math.log10(rough));
    const step = [1,2,2.5,5,10].map(x=>x*power).find(x=>x>=rough) || power*10;
    const bottom = Math.floor(lo/step), top = Math.ceil(hi/step) || (lo<0 ? 0 : 4);
    const ticks = Array.from({length:top-bottom+1},(_,i)=>(top-i)*step);
    const unit = step >= 1e6 ? 1e6 : step >= 1e3 ? 1e3 : 1;
    return {ticks,unit,min:bottom*step,span:(top-bottom)*step};
  }

  function monthlyChart(rows, totals, shop = false) {
    const records = rows.filter(row=>row.recorded);
    if (!records.length) return empty(shop ? 'ยังไม่มีใบขายในปีนี้' : 'ยังไม่มีบันทึกกิจกรรมในปีนี้');
    const revenueLabel = shop ? 'ยอดขายสุทธิ' : 'รายรับ';
    const costLabel = shop ? 'ต้นทุนขาย' : 'ต้นทุน';
    const picked = rows.find(row => row.month === filters.month);
    const {ticks,unit,min,span} = monthScale(rows);
    const zero = -min/span*100;
    const axis = v => (v < 0 ? '−' : '') + n(Number((Math.abs(v)/unit).toFixed(3)));
    const bar = (value,cls) => !Number.isFinite(value) || value === 0 ? '' :
      `<span class="rp-column ${cls}${value < 0 ? ' below' : ''}" style="--rp-h:${Math.abs(value)/span*100}%;--rp-base:${value < 0 ? (value-min)/span*100 : zero}%"></span>`;
    const readout = row => `<strong>${esc(row.label)}</strong>${row.recorded ?
      `<span>${revenueLabel} <b>${baht(row.revenue)}</b></span><span>${costLabel} <b>${baht(row.cost)}</b></span><span>ส่วนต่าง ${row.value === null ? '<b>รอตรวจ</b>' : signed(row.value) + ' บาท'}</span>` :
      '<span>ไม่มีรายการในเดือนนี้</span>'}`;
    const current = picked || {label:'รวมทั้งปี',recorded:true,revenue:totals.revenue,cost:totals.cost,value:totals.net};
    const missing = '<span class="rp-missing">–</span>', zeroLabel = '<span class="rp-missing">0</span>';
    function columns(row) {
      if (!row.recorded) return missing;
      if (row.cost === null) return (netView ? '' : bar(row.revenue,'in')) + '<span class="rp-unpriced">?</span>';
      if (netView) return row.value ? bar(row.value,'net') : zeroLabel;
      return bar(row.revenue,'in') + bar(row.cost,'out') || zeroLabel;
    }
    const chart = `<div class="rp-chart-mode" role="group" aria-label="รูปแบบกราฟ">
        <button type="button" data-chart-mode="pair" aria-pressed="${!netView}" onclick="ReportsDashboard.setChart(false)">${revenueLabel} / ${costLabel}</button>
        <button type="button" data-chart-mode="net" aria-pressed="${netView}" onclick="ReportsDashboard.setChart(true)">ส่วนต่าง</button>
      </div>
      <div class="rp-chart-legend">
        <span><i class="rp-key in"></i>${netView?'ส่วนต่างบวก':revenueLabel}</span><span><i class="rp-key ${netView?'loss':'out'}"></i>${netView?'ส่วนต่างลบ':costLabel}</span>
        <span class="rp-scale">${unit===1e6?'ล้านบาท':unit===1e3?'พันบาท':'บาท'}</span>

      </div>
      <div class="rp-chart-frame">
        <div class="rp-axis" aria-hidden="true">${ticks.map(v=>'<span>'+esc(axis(v))+'</span>').join('')}</div>
        <div class="rp-month-scroll" data-rp-current-month="${(picked || records[records.length-1]).month}" role="region" aria-label="กราฟรายเดือน เลื่อนเพื่อดูครบทุกเดือน" tabindex="0">
        <div class="rp-month-chart">
          <div class="rp-month-groups" style="--rp-zero:${zero}%;--rp-step:${100/(ticks.length-1)}%">
            ${rows.map(row => {
              const label = row.label + ' · ' + (row.recorded ? revenueLabel + ' ' + baht(row.revenue) + ' · ' + costLabel + ' ' + baht(row.cost) + ' · ส่วนต่าง ' + baht(row.value) : 'ไม่มีรายการ');
              return `<button type="button" aria-label="${esc(label)}" aria-pressed="${filters.month === row.month}" class="rp-month" onclick="ReportsDashboard.pickMonth(${row.month})" data-rp-month="${row.month}"><span class="rp-bar-pair" aria-hidden="true">${columns(row)}</span><span>${esc(row.label)}</span></button>`;
            }).join('')}
          </div>
        </div>
      </div>
      </div>
      ${picked?`<div class="rp-month-scope"><span>กำลังดู ${esc(THAI_MONTHS[picked.month-1])}</span>
        <button class="rp-all-months" type="button" onclick="ReportsDashboard.clearMonth()">${ic('x')} ล้างเดือน</button></div>`:''}
      <div class="rp-chart-readout">${readout(current)}</div>
      <div class="rp-chart-note"><span class="rp-chart-swipe">เลื่อนดูเดือนอื่นได้</span>${records.length < rows.length ? '<span>– ไม่มีรายการ</span>' : ''}${records.some(r=>r.cost===null) ? '<span>? รอตรวจต้นทุน</span>' : ''}</div>
      ${rows.map(row=>`<template data-month-preview="${row.month}">${readout(row)}</template>`).join('')}`;
    return chart + details('ดูตัวเลขรายเดือน (บาท)',table('ตัวเลขรายเดือน',['เดือน',revenueLabel,costLabel,'ส่วนต่าง'],rows.map(r => [
      esc(r.label), r.recorded ? money(r.revenue) : '—', r.recorded ? money(r.cost) : '—', r.recorded ? (r.value === null ? 'รอตรวจ' : signed(r.value)) : '—'
    ]),'rp-money-table'));
  }

  function mountChart(track) {
    if (!track || track.dataset.mounted) return;
    chartResize?.disconnect();
    track.dataset.mounted = 'true';
    const card = track.closest('.rp-card');
    const output = card.querySelector('.rp-chart-readout');
    const original = output.cloneNode(true);
    const months = Array.from(track.querySelectorAll('[data-rp-month]'));
    function center(month) {
      if (!month || track.scrollWidth <= track.clientWidth) return;
      const box = month.getBoundingClientRect();
      const bounds = track.getBoundingClientRect();
      track.scrollLeft += box.left + box.width/2 - (bounds.left + bounds.right)/2;
    }
    function preview(month) {
      const source = month ? card.querySelector(`[data-month-preview="${month.dataset.rpMonth}"]`).content : original;
      output.replaceChildren(...Array.from(source.childNodes,node=>node.cloneNode(true)));
    }
    const selected = months.find(m=>m.dataset.rpMonth === track.dataset.rpCurrentMonth);
    center(selected);
    if (typeof ResizeObserver !== 'undefined') {
      chartResize = new ResizeObserver((entries,observer)=>{
        if (!track.isConnected) { observer.disconnect(); return; }
        if (entries.length) center(months.find(m=>m===document.activeElement) || selected);
      });
      chartResize.observe(track);
    }
    months.forEach((month,i) => {
      month.addEventListener('pointerenter', e=>{ if (e.pointerType==='mouse') preview(month); });
      month.addEventListener('pointerleave', ()=>preview(months.find(m=>m.matches(':focus-visible'))));
      month.addEventListener('focus', ()=>{ if (month.matches(':focus-visible')) { center(month); preview(month); } });
      month.addEventListener('blur', ()=>preview());
      month.addEventListener('keydown', e=>{
        const next = {ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:months.length-1}[e.key];
        if (next === undefined) return;
        e.preventDefault();
        months[next]?.focus({preventScroll:true});
      });
    });
  }

  function costChart(costs, total) {
    if (!costs.length) return empty('ยังไม่มีต้นทุนที่บันทึก');
    if (total <= 0 || costs.some(row => row.value < 0)) return table('ต้นทุนตามหมวด',['หมวด','ต้นทุน (บาท)'],costs.map(c => [esc(c.label),money(c.value)]),'rp-money-table');
    const slices = costs.length <= 6 ? costs : [...costs.slice(0,5), {label:'หมวดอื่นรวม',value:costs.slice(5).reduce((sum,c) => sum + c.value,0)}];
    let start = 0;
    const arc = slices.map((c,i) => {
      const end = i === slices.length - 1 ? 100 : start + c.value / total * 100;
      const stop = `var(--rp-slice-${i}) ${start}% ${end}%`;
      start = end;
      return stop;
    }).join(',');
    return `<div class="rp-donut-layout"><div class="rp-donut" style="--rp-arcs:conic-gradient(${arc})" aria-hidden="true"><div><small>ต้นทุนรวม</small><strong>${money(total).length>10 ? esc(fmtChartVal(total)) : money(total)}</strong><small>บาท</small></div></div>
      <ul class="rp-donut-list" aria-label="ต้นทุนรวม ${baht(total)}">${slices.map((c,i) => `<li><i style="--rp-key:var(--rp-slice-${i})"></i><span>${esc(c.label)}</span><b>${money(c.value)} <small>${c.value / total < .0005 ? '&lt;0.1' : n(Math.round(c.value / total * 1000) / 10)}%</small></b></li>`).join('')}</ul></div>`
      + (costs.length > 6 ? details('ดูทุกหมวดต้นทุน (บาท)',table('หมวดต้นทุน',['หมวด','ต้นทุน'],costs.map(c => [esc(c.label),money(c.value)]),'rp-money-table')) : '');
  }

  function ranking(rows, {label,value,format = baht, signedBars = false, limit = 6}) {
    if (!rows.length) return empty();
    const shown = rows.slice(0,limit);
    const max = Math.max(1,...shown.map(row => Math.abs(value(row))));
    return `<ul class="rp-ranking ${signedBars ? 'rp-diverging' : ''}">${shown.map(row => {
      const amount = value(row);
      return `<li><div>${label(row)}<strong class="${signedBars ? tone(amount) : ''}">${format(amount)}</strong></div><span class="rp-track" aria-hidden="true"><i class="${tone(amount)}" style="--rp-size:${Math.abs(amount)/max*(signedBars ? 50 : 100)}%"></i></span></li>`;
    }).join('')}</ul>`;
  }

  const plotLabel = row => row.plotId ? action('plot',row.plotId,row.name) : esc(row.name);
  const roundLabel = row => row.cycleId ? action('cycle',row.cycleId,row.name) : esc(row.name);
  const financeCells = row => [money(row.revenue),money(row.cost),signed(row.net)];
  const financeHeadings = ['รายรับ','ต้นทุน','ส่วนต่าง'];

  function pendingList(tasks) {
    return table('รายการข้อมูลรอตรวจ',['กิจกรรม','วันที่','ข้อมูลที่ต้องตรวจ'],tasks.map(t => [
      action('task',t.id,t.title || 'กิจกรรม'),
      reportsRecordedDay(taskRecordDate(t)) ? esc(dateLabel(taskRecordDate(t))) : 'ยังไม่ระบุวัน',
      esc(taskDataIssues(t).join(' · ') || (reportsRecordedDay(taskRecordDate(t)) ? 'ต้นทุนวัสดุรอระบุ' : 'วันที่ทำจริง'))
    ]),'rp-pending-table');
  }

  function farm(year) {
    const model = reportsFarmModel(S,year,filters), f = model.finance;
    const hasValues = model.tasks.length > 0;
    const show = value => hasValues ? money(value) : '—';
    const margin = f.revenue > 0 ? 'อัตราส่วนต่าง ' + n(Math.round(f.margin * 10) / 10) + '%' : 'ยังไม่มีรายรับสำหรับคิดอัตราส่วนต่าง';
    const plotRows = model.plots.filter(row => row.revenue || row.cost);
    const ranked = [...plotRows].sort((a,b) => Math.abs(b.net) - Math.abs(a.net));
    const crops = model.crops.map(c => [esc(c.crop),money(c.revenue),money(c.cost),c.revenue > 0 ? n(c.margin) + '%' : 'ยังไม่มีรายรับ']);
    const harvestKgRows = model.harvest.rows.filter(r=>r.unit==='กก.');
    const materials = materialHistoryModel(model.tasks);
    const products = [...materials.products].sort((a,b) => b.cost - a.cost || b.tasks.size - a.tasks.size);
    const chem = plotChemUse(model.scoped,year);
    const otherIncome = model.tasks.filter(t => taskIncomeMode(t) !== 'harvest' && (Number(t.revenue) || 0) > 0);
    return `<div class="rp-metrics">
      ${metric('รายรับฟาร์ม',show(f.revenue),hasValues?'บาท':'',hasValues ? 'เก็บเกี่ยว ' + baht(model.harvestRevenue) + ' · อื่น ๆ ' + baht(f.revenue - model.harvestRevenue) : 'ยังไม่มีรายการในช่วงนี้','dollar')}
      ${metric('ต้นทุนที่บันทึก',show(f.cost),hasValues?'บาท':'',n(model.tasks.length) + ' บันทึกที่มีการทำจริง','box')}
      ${metric('ส่วนต่างรายรับ–ต้นทุน',show(f.net),hasValues?'บาท':'',margin,'chart',tone(f.net))}
      ${metric('ผลผลิตที่ชั่งได้',model.harvest.kg === null ? '—' : n(model.harvest.kg),model.harvest.kg === null ? '' : 'กก.',model.harvest.kg !== null ? 'รวมเฉพาะหน่วยน้ำหนัก' : model.harvest.rows.length ? 'ดูหน่วยอื่นในตารางผลผลิต' : 'ยังไม่มีบันทึกปริมาณผลผลิต','leaf')}
    </div>
    ${model.pending.length || model.undated.length ? `<aside class="rp-notice">${ic('alert')}<div><strong>ยอดอิงตามข้อมูลที่บันทึก</strong>${model.pending.length ? '<p>มี ' + n(model.pending.length) + ' บันทึกรอตรวจในช่วงนี้</p>' + details('ดูรายการรอตรวจ',pendingList(model.pending)) : ''}${model.undated.length ? details('บันทึกไม่ระบุวันที่ ' + n(model.undated.length) + ' รายการ · ยังไม่รวมในยอดรายช่วง',pendingList(model.undated)) : ''}</div></aside>` : ''}
    ${otherIncome.length ? details('ตรวจรายการรายรับอื่น ๆ ' + n(otherIncome.length) + ' รายการ', table('รายรับที่ไม่ใช่ผลผลิต',['กิจกรรม','วันที่','รายรับ (บาท)'],otherIncome.map(t => [action('task',t.id,t.title || 'กิจกรรม'),reportsRecordedDay(taskRecordDate(t)) ? esc(dateLabel(taskRecordDate(t))) : 'ยังไม่ระบุวัน',money(Number(t.revenue) || 0)]),'rp-money-table')) : ''}
    <div class="rp-grid rp-primary-grid">
      ${card('รายรับและต้นทุนรายเดือน','เทียบทั้งปีตามแปลงและรอบที่เลือก · กดเดือนเพื่อกรองรายงาน',monthlyChart(model.months,f),'rp-wide')}
      ${card('ต้นทุนไปอยู่ที่ไหน','สัดส่วนตามหมวดค่าใช้จ่ายในช่วงที่เลือก',costChart(model.costs,f.cost))}
    </div>
    <div class="rp-grid">
      ${card('ส่วนต่างรายแปลง','บาท · แสดงแปลงที่มีส่วนต่างมากที่สุดทั้งบวกและลบ',
        ranking(ranked,{label:plotLabel,value:r=>r.net,format:baht,signedBars:true}) + (plotRows.length ? details('ดูรายรับและต้นทุนทุกแปลง',table('ส่วนต่างทุกแปลง',['แปลง',...financeHeadings],plotRows.map(r=>[plotLabel(r),...financeCells(r)]),'rp-money-table')) : ''))}
      ${card('ผลผลิตตามชนิดพืช','แยกหน่วยตามที่บันทึก · รวมกรัมและกิโลกรัมเป็น กก.',
        (harvestKgRows.length > 1 ? ranking(harvestKgRows,{label:r=>esc(r.crop),value:r=>r.qty,format:value=>n(value)+' กก.'}) : '') +
        table('ผลผลิตตามชนิดพืช',['พืช','ผลผลิต','รายรับเก็บเกี่ยว (บาท)'],model.harvest.rows.map(r => [esc(r.crop),n(r.qty) + ' ' + esc(r.unit),money(r.revenue)]),'rp-money-table') +
        (model.harvest.missing ? '<p class="rp-note">มี ' + n(model.harvest.missing) + ' บันทึกเก็บเกี่ยวที่ยังไม่ระบุปริมาณ</p>' : ''))}
      ${card('รายรับและต้นทุนตามรอบปลูก','บาท · รอบที่ยังปลูกแสดงส่วนต่างสะสมในช่วงที่เลือก',
        table('รายรับและต้นทุนตามสถานะรอบ',['สถานะ',...financeHeadings],model.stages.filter(r=>r.count || r.cost || r.revenue).map(r => [esc(r.label),...financeCells(r)]),'rp-money-table') +
        (model.rounds.length ? details('ดูรายละเอียดแต่ละรอบ',table('รายละเอียดแต่ละรอบ',['รอบปลูก','สถานะปัจจุบัน',...financeHeadings],model.rounds.map(r=>[roundLabel(r),r.status,...financeCells(r)]),'rp-money-table rp-round-table')) : ''))}
      ${card('รายรับและอัตราส่วนต่างตามพืช','บาท · คิดอัตราส่วนต่างเมื่อมีรายรับ',
        table('อัตราส่วนต่างตามพืช',['พืช','รายรับ','ต้นทุน','ส่วนต่าง (%)'],crops,'rp-money-table'))}
    </div>
    ${card('วัสดุที่ใช้ในฟาร์ม','แสดงปริมาณตามหน่วยที่บันทึกและค่าวัสดุที่ทราบ',
      table('สรุปวัสดุที่ใช้',['วัสดุ','ปริมาณ','ค่าวัสดุ (บาท)'],products.slice(0,8).map(p=>[
        esc(p.name) + (p.supported ? '<small>ได้รับสนับสนุน ' + n(p.supported) + ' รายการ</small>' : ''),
        [...p.quantities.values()].map(q=>esc(materialHistoryQuantityText(q))).join('<br>'),
        esc(materialHistoryMoney(p.cost,p.missingCosts))
      ]),'rp-money-table') + (products.length > 8 ? '<p class="rp-note">แสดง 8 จาก ' + products.length + ' วัสดุ · ดูทุกรายการได้ที่สมุดฟาร์ม</p>' : '') +
      (chem.length ? details('ดูต้นทุนสารเคมีตามแปลง',table('ต้นทุนสารเคมีตามแปลง',['แปลง','รายการหลัก','ต้นทุน (บาท)'],chem.map(c=>[plotLabel(c),
        c.items.map(i=>esc(i.name) + ' · ' + (i.qty == null ? 'ไม่ระบุปริมาณ' : n(i.qty) + ' ' + esc(i.unit)) + (i.missingCount && i.qty != null ? ' (บางรายการไม่ระบุ)' : '')).join('<br>') || '—',money(c.cost)
      ]),'rp-money-table')) : ''))}`;
  }

  function shop(year) {
    const m = reportsShopModel(S,year,filters.month);
    const stockValueText = money(m.valuedTotal);
    const stockPart = value => baht(m.valuedTotal === null ? null : value);
    return `<div class="rp-metrics">
      ${metric('ยอดขายสุทธิ',money(m.revenue),'บาท',n(m.count) + ' ใบขายหลังหักส่วนลด','dollar')}
      ${metric('ต้นทุนขาย',money(m.cost),m.cost === null ? '' : 'บาท',m.missing ? n(m.missing) + ' ใบไม่มีต้นทุน ณ วันขาย' : 'ต้นทุน ณ วันขาย','box')}
      ${metric('กำไรขั้นต้นร้านค้า',money(m.net),m.net === null ? '' : 'บาท',m.net === null ? 'สรุปได้เมื่อมีต้นทุนขายครบ' : 'ยอดขายสุทธิ − ต้นทุนขาย','chart',tone(m.net))}
      ${metric(m.coverage.missing ? 'มูลค่าคลังที่ทราบ' : 'มูลค่าคลังคงเหลือ',stockValueText,stockValueText === 'รอตรวจ' ? '' : 'บาท','ยอดคงเหลือปัจจุบัน','box')}
    </div>
    ${m.missing ? `<aside class="rp-notice">${ic('alert')}<div><strong>ต้นทุนขายยังไม่ครบ</strong><p>ใบขาย ${m.missing} ใบยังไม่มีต้นทุนสินค้า ณ วันขาย</p></div></aside>` : ''}
    <div class="rp-grid rp-primary-grid">
      ${card('ยอดขายและต้นทุนขายรายเดือน','เทียบยอดหลังส่วนลดทั้งปี · กดเดือนเพื่อกรองรายงาน',monthlyChart(m.months,m,true),'rp-wide')}
      ${card('สินค้าขายดี','เรียงตามยอดก่อนส่วนลด',ranking(m.products,{label:r=>esc(r.name),value:r=>r.revenue,limit:8}))}
    </div>
    <div class="rp-grid">
      ${card('ลูกค้าที่ซื้อสูงสุด','ยอดซื้อสุทธิและจำนวนใบขาย',table('ยอดซื้อของลูกค้า',['ลูกค้า','ใบขาย','ยอดสุทธิ (บาท)'],m.customers.map(c=>[esc(c.name),n(c.count),money(c.total)]),'rp-money-table'))}
      ${card('สถานะคลังปัจจุบัน','ใช้ต้นทุนถัวเฉลี่ย · รวมของในสต็อกหลักและของเปิดแล้ว',
        `<div class="rp-stock-facts"><span>สต็อกหลัก <b>${stockPart(m.inventory.main)}</b></span><span>เปิดใช้แล้ว <b>${stockPart(m.inventory.open)}</b></span><span>หมด <b>${n(m.stockOut)} รายการ</b></span><span>เหลือไม่เกิน 5 หน่วย <b>${n(m.stockLow)} รายการ</b></span></div>
        ${m.coverage.missing ? '<p class="rp-note">มี ' + n(m.coverage.missing) + ' รายการคงเหลือที่ยังไม่ระบุต้นทุน</p>' : ''}
        ${ranking(m.stockTop,{label:r=>esc(r.name),value:r=>r.value,limit:8})}<button class="btn btn-ghost" onclick="App.nav('stock')">เปิดคลังวัสดุและยา ${ic('chevron')}</button>`)}
    </div>`;
  }

  function work(year) {
    const period = reportsPeriod(year,filters.month), today = todayISO(), end = addDaysISO(today,6);
    const tasks = S.tasks || [];
    const recorded = taskActivityRows(tasks.filter(t => ['done','failed'].includes(t.status) && period.matches(taskRecordDate(t))));
    const pending = recorded.filter(taskDataPending);
    const undatedPending = taskActivityRows(tasks.filter(t => ['done','failed'].includes(t.status) && taskDataPending(t) && !reportsRecordedDay(taskRecordDate(t))));
    const upcoming = tasks.filter(t => !['done','failed'].includes(t.status) && t.date >= today && t.date <= end);
    const overdue = tasks.filter(t => taskStatusOf(t) === 'overdue');
    const projects = (S.projects || []).filter(p => p.status !== 'done' || tasks.some(t => t.projectId === p.id && period.matches(taskRecordDate(t))));
    const tasksInPeriod = tasks.filter(t => period.matches(taskRecordDate(t)));
    const completed = recorded.filter(t=>t.status==='done').length;
    const outcomes = [
      {name:'ทำแล้ว',qty:completed},
      {name:'ไม่สำเร็จ',qty:recorded.length - completed},
      {name:'รอทำในช่วงที่เลือก',qty:tasksInPeriod.filter(t=>!['done','failed'].includes(t.status)).length}
    ];
    const projectRows = projects.map(p => {
      const plan = projectPlanProgress(p);
      const trialCount = projectLinkedTrials(p).length;
      return [action('project',p.id,p.name) + '<small>' + esc(projectCode(p)) + '</small>',
        p.status==='done' ? 'ปิดแล้ว' : 'กำลังทำ',
        plan.total ? `<span>${n(plan.done)}/${n(plan.total)} งาน · ${plan.percent}%</span><progress max="100" value="${plan.percent}" aria-label="งานตามแผนที่ทำแล้ว"></progress>` : 'ยังไม่มีงานตามแผน',
        trialCount ? n(trialCount) : '—',
        money(taskFinance(S,t => t.projectId === p.id && period.matches(taskRecordDate(t))).cost)
      ];
    });
    return `<div class="rp-metrics">
      ${metric('กิจกรรมที่ทำแล้ว',n(completed),'งาน','ในช่วงที่เลือก','check')}
      ${metric('กิจกรรมไม่สำเร็จ',n(recorded.length - completed),'งาน','ในช่วงที่เลือก','alert')}
      ${metric('ข้อมูลรอตรวจ',n(pending.length + undatedPending.length),'งาน',undatedPending.length ? 'ในช่วงที่เลือก ' + n(pending.length) + ' · ไม่ระบุวัน ' + n(undatedPending.length) : 'จากกิจกรรมในช่วงที่เลือก','info')}
      ${metric('โครงการที่กำลังทำ',n((S.projects || []).filter(p => p.status !== 'done').length),'โครงการ','สถานะปัจจุบัน','briefcase')}
    </div>
    <div class="rp-grid">
      ${card('สถานะงานในช่วงที่เลือก','นับตามสถานะของกิจกรรมที่บันทึกไว้',outcomes.some(row => row.qty) ? ranking(outcomes,{label:r=>r.name,value:r=>r.qty,format:value=>n(value)+' งาน'}) : empty())}
      ${card('งานที่ต้องดูแลตอนนี้','สถานะปัจจุบันของฟาร์ม',`<div class="rp-task-links"><button class="btn btn-outline" onclick="App.openPlannerFilter('overdue')">เลยกำหนด <b>${n(overdue.length)} งาน</b> ${ic('chevron')}</button><button class="btn btn-outline" onclick="App.nav('planner')">7 วันข้างหน้า <b>${n(upcoming.length)} งาน</b> ${ic('chevron')}</button></div>`)}
    </div>
    ${card('ความคืบหน้าโครงการ','ความคืบหน้าปัจจุบันนับเฉพาะงานตามแผน · ต้นทุนตามช่วงที่เลือก',
      table('ความคืบหน้าโครงการ',['โครงการ','สถานะ','งานตามแผน','การทดลอง','ต้นทุน (บาท)'],projectRows,'rp-project-table'))}
    ${card('ข้อมูลที่ยังต้องตรวจ','เปิดบันทึกต้นทางเพื่อดูรายละเอียด',(pending.length ? pendingList(pending) : empty('ไม่มีบันทึกรอตรวจในช่วงนี้')) +
      (undatedPending.length ? details('งานรอตรวจที่ไม่ระบุวันที่ ' + n(undatedPending.length) + ' รายการ',pendingList(undatedPending)) : ''))}`;
  }

  const option = (value, label, selected) => `<option value="${esc(value)}" ${String(value)===String(selected) ? 'selected' : ''}>${esc(label)}</option>`;
  const select = (id,label,options,value) => `<label for="rp-${id}">${label}<select id="rp-${id}" data-rp-filter="${id}" onchange="ReportsDashboard.change(this)">${options.map(([v,l])=>option(v,l,value)).join('')}</select></label>`;
  const yearOf = () => Number(route.year) || Number(todayISO().slice(0,4));

  function html() {
    const tab = REPORTS_TABS.some(([id])=>id===route.analyticsTab) ? route.analyticsTab : 'farm';
    const year = yearOf(), period = reportsPeriod(year,filters.month);
    const years = [...new Set([...analyticsYears(S),year])].filter(y => Number.isInteger(y) && y >= 1900 && y <= 9999).sort((a,b)=>b-a);
    const plots = S.plots || [];
    if (filters.plot !== REPORTS_CENTRAL && !plots.some(p=>p.id===filters.plot)) filters.plot = '';
    const cycles = (S.cycles || []).filter(c=>c.plotId===filters.plot);
    if (!cycles.some(c=>c.id===filters.cycle)) filters.cycle = '';
    const shortcut = tab === 'shop' ? '<button class="btn btn-outline" onclick="App.nav(\'sales\')">เปิดรายการขาย</button>'
      : tab === 'work' ? '<button class="btn btn-outline" onclick="App.nav(\'projects\')">เปิดงานและการทดลอง</button>'
      : '<button class="btn btn-outline" onclick="ReportsDashboard.ledger()">' + ic('clipboard') + ' เปิดสมุดฟาร์ม</button>';
    return `<section class="rp-page" aria-labelledby="rp-title"><header class="rp-header"><div><h1 id="rp-title">รายงานและวิเคราะห์</h1><p>ติดตามต้นทุน ผลผลิต และยอดขายจากบันทึกในฟาร์ม</p></div>${shortcut}</header>
      <div class="rp-controls">
        <div class="rp-tabs" role="group" aria-label="มุมมองรายงาน">${REPORTS_TABS.map(([id,label,icon])=>`<button type="button" data-rp-tab="${id}" aria-pressed="${id===tab}" onclick="ReportsDashboard.tab('${id}')">${ic(icon)} <span>${label}</span></button>`).join('')}</div>
        <div class="rp-filters">
          ${select('year','ปี',years.map(y=>[y,'พ.ศ. ' + (y + 543)]),year)}
          ${select('month','เดือน',[[0,'ทั้งปี'],...THAI_MONTHS.map((m,i)=>[i+1,m])],filters.month)}
          ${tab==='farm' ? select('plot','แปลง',[['','ทุกแปลงและงานส่วนกลาง'],...plots.map(p=>[p.id,p.name]),[REPORTS_CENTRAL,'งานส่วนกลาง']],filters.plot) : ''}
          ${tab==='farm' && cycles.length ? select('cycle','รอบปลูก',[['','ทุกรอบและรายการไม่ผูกรอบ'],...cycles.map(c=>[c.id,(c.plant || 'รอบปลูก') + ' · รอบ ' + (c.round || '—')])],filters.cycle) : ''}
        </div>
      </div>
      <p class="rp-scope" role="status">${esc(period.label)} ${tab === 'farm' ? '· อิงกิจกรรมที่มีการทำจริง' : tab === 'shop' ? '· ไม่นับใบขายที่ยกเลิก' : '· ภาพรวมสถานะกิจกรรมและโครงการ'}</p>
      ${tab === 'shop' ? shop(year) : tab === 'work' ? work(year) : farm(year)}
    </section>`;
  }

  function focus(selector) {
    document.querySelector(selector)?.focus({preventScroll:true});
  }
  return {
    html,
    mount(root) {
      mountChart(root.querySelector('[data-rp-current-month]'));
    },
    tab(tab) {
      App.analyticsTab(tab);
      focus(`[data-rp-tab="${tab}"]`);
    },
    change(input) {
      const key = input.dataset.rpFilter;
      if (key==='year') App.analyticsYear(Number(input.value));
      else {
        if (key === 'month') filters.month = Number(input.value) || 0;
        if (key === 'plot') { filters.plot = input.value; filters.cycle = ''; }
        if (key === 'cycle') filters.cycle = input.value;
        render();
      }
      focus('#rp-' + key);
    },
    setChart(net) {
      if (netView === net) return;
      netView = net;
      render();
      focus(`[data-chart-mode="${net?'net':'pair'}"]`);
    },
    pickMonth(month) {
      filters.month = filters.month === month ? 0 : month;
      render();
      focus(month ? `[data-rp-month="${month}"]` : '#rp-month');
    },
    clearMonth() {
      const previous=filters.month;
      filters.month=0;
      render();
      focus(`[data-rp-month="${previous}"]`);
    },
    ledger() {
      const period = reportsPeriod(yearOf(),filters.month);
      LedgerPreview.filters = {ledgerFrom:period.from,ledgerTo:period.to,ledgerPlot:filters.plot,ledgerCycle:filters.cycle};
      App.openLedgerPreview();
    },
    open(method,button) {
      const id = button.dataset.rpId;
      if (method === 'task') App.viewTask(id);
      if (method === 'plot') App.openPlot(id);
      if (method === 'cycle') App.openCycle(id);
      if (method === 'project') App.projectOpen(id);
    }
  };
})();
