
/* Resolve on the SVG itself, including after switching theme without rerendering. */
function chartCol(name, fallback) {
  return 'var(' + name + ',' + fallback + ')';
}
function chartText(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function chartNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}
function chartDescription(items) {
  return chartText(items.map(it=>(it.label || '')+' '+(chartNumber(it.value)===null ? 'ไม่มีข้อมูล' : fmtNum(it.value))).join(' · '));
}
/* ============================================================
   FARMULTIMATE SOLUTIONS v52 — lightweight SVG charts (no dependencies)
   ปรับสมดุล: กราฟจำกัดขนาดพอดี, แท่งค่าลบวาดจากเส้นศูนย์กลาง,
   ป้ายค่าย่อ (หมื่น/ล้าน) อ่านง่าย
   ============================================================ */
"use strict";

/* ย่อตัวเลขสำหรับป้ายกราฟ: 50,000 -> "5 หมื่น", 1,200,000 -> "1.2 ล." */
function fmtChartVal(v) {
  const n = Number(v) || 0;
  const a = Math.abs(n);
  if (a >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + " ล.";
  if (a >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + " หมื่น";
  return fmtNum(n);
}

const Charts = {

  /* Shared date axis with one series per treatment; absent measurements remain gaps. */
  series(container, dates, series, opts = {}) {
    dates = [...new Set(dates.filter(d => {
      const t = Date.parse(d+'T12:00:00Z');
      return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === d;
    }))].sort();
    const valid = new Set(dates);
    series = series.map(s=>({...s,points:s.points.map(p=>valid.has(p.date) ? p : {...p,value:null})}));
    const W = Math.max(260, Math.min(1100, container.clientWidth || 700));
    const H = Math.max(220, container.clientHeight || 300), L = 58, R = 20, T = 24, B = 44;
    const values = series.flatMap(s => s.points.filter(p => p.value !== null && Number.isFinite(p.value)).map(p => p.value));
    if (!dates.length || !values.length) { container.innerHTML = ''; return; }
    const rawMin = Math.min(...values), rawMax = Math.max(...values);
    const padding = (rawMax - rawMin || Math.abs(rawMax) || 1) * .12;
    const min = Math.max(opts.minValue ?? -Infinity, rawMin - padding);
    const max = Math.max(min + .000001, Math.min(opts.maxValue ?? Infinity, rawMax + padding));
    const time = d => Date.parse(d + 'T12:00:00Z');
    const first = time(dates[0]), span = time(dates[dates.length-1]) - first;
    const x = d => span ? L + (time(d)-first)/span*(W-L-R) : (L+W-R)/2;
    const y = v => T + (max-v)/(max-min)*(H-T-B);
    const text = chartText;
    const label = opts.dateLabel || (d => d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(2,4));
    const muted = chartCol('--muted','#64746c'), rule = chartCol('--line','#dae2dc');
    let out = '';
    for (let i=0;i<=4;i++) {
      const v=min+(max-min)*i/4, yy=y(v);
      out += `<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" stroke="${rule}"/><text x="${L-10}" y="${yy+4}" text-anchor="end" font-size="11" fill="${muted}">${text(fmtChartVal(Number(v.toFixed(2))))}</text>`;
    }
    const ticks = span ? Array.from({length: W<500 ? 3 : 5}, (_,i) => first+span*i/(W<500 ? 2 : 4)) : [first];
    let tickDates = [...new Set(ticks.map(t=>new Date(t).toISOString().slice(0,10)))];
    if (opts.recordDateTicks) {
      // Keep real time spacing, but label only recorded dates without crowding.
      const candidates = [...new Set(dates)];
      tickDates = [candidates[0]];
      const last = candidates[candidates.length-1];
      for (const d of candidates.slice(1,-1)) {
        if (x(d)-x(tickDates[tickDates.length-1])>=76 && x(last)-x(d)>=76) tickDates.push(d);
      }
      if (last!==tickDates[0]) tickDates.push(last);
    }
    tickDates.forEach(d => {
      out += `<text x="${Math.max(32,Math.min(W-32,x(d)))}" y="${H-16}" text-anchor="middle" font-size="11" fill="${muted}">${text(label(d))}</text>`;
    });
    series.forEach((s,index) => {
      const dash = ['', '8 4', '2 4', '10 3 2 3'][index%4];
      let segment=[], previous=null, missing=false;
      const flush = () => {
        if (segment.length>1) out += `<polyline points="${segment.join(' ')}" fill="none" stroke="${text(s.color)}" stroke-width="2.5" stroke-dasharray="${dash}" stroke-linejoin="round"/>`;
        segment=[];
      };
      s.points.forEach(p => {
        if (p.value === null || !Number.isFinite(p.value)) { flush(); missing=true; return; }
        if (opts.connectMissing && missing && previous) {
          out += `<line x1="${x(previous.date)}" y1="${y(previous.value)}" x2="${x(p.date)}" y2="${y(p.value)}" stroke="${text(s.color)}" stroke-width="2" stroke-dasharray="4 5" opacity="0.65"><title>${text('ช่วงไม่มีค่าวัด ระหว่าง '+label(previous.date)+' ถึง '+label(p.date))}</title></line>`;
        }
        previous=p;missing=false;
        segment.push(`${x(p.date)},${y(p.value)}`);
      });
      flush();
      s.points.forEach(p => {
        if (p.value === null || !Number.isFinite(p.value)) return;
        const title = `${s.label} · ${p.date}: ${Number(p.value.toFixed(2))} ${opts.unit || ''} · ${opts.sampleLabel ? p.n+' '+opts.sampleLabel : 'n='+p.n+'/'+s.expected}`;
        out += `<circle cx="${x(p.date)}" cy="${y(p.value)}" r="4" fill="${text(s.color)}" stroke="${chartCol('--card','#fff')}" stroke-width="1.5"><title>${text(title)}</title></circle>`;
      });
    });
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${text(opts.description || 'แนวโน้ม '+(opts.unit || '')+' แยก '+series.map(s=>s.label).join(', ')+' ตั้งแต่ '+dates[0]+' ถึง '+dates[dates.length-1]+'. ค่าตัวเลขและจำนวนแปลงอยู่ในตารางเปรียบเทียบทุกวันที่วัด')}"><title>${text(opts.title || 'แนวโน้มแต่ละสูตร')}</title>${out}</svg>`;
  },

  bars(container, items, opts = {}) {
    const data = items.map(it=>({...it,value:chartNumber(it.value)}));
    const values = data.map(it=>it.value).filter(Number.isFinite);
    if (!values.length) { container.innerHTML = ''; return; }
    const W = Math.max(300, Math.min(container.clientWidth || 480, 920)), H = 217;
    const hi = Math.max(0,...values), lo = Math.min(0,...values);
    const slot = (W-12)/data.length, bw = Math.min(46,slot*.56);
    const y = v => 25+(hi-v)/(hi-lo || 1)*(H-71);
    const zero = hi===lo ? H-46 : y(0);
    let out = `<line x1="6" x2="${W-6}" y1="${zero}" y2="${zero}" stroke="var(--control-border,#879b94)"/>`;
    const step = Math.ceil(58/slot);
    data.forEach(({label,value:v,color},i)=>{
      const cx = 6+slot*(i+.5);
      const title = chartText(label+' · '+(v===null ? 'ไม่มีข้อมูล' : fmtNum(v)));
      const fill = chartText(color || opts.color || (v<0 ? 'var(--red,#b63835)' : 'var(--green,#087452)'));
      const top = v ? y(v) : zero;
      if (v) out += `<rect x="${cx-bw/2}" y="${Math.min(top,zero)}" width="${bw}" height="${Math.abs(top-zero).toFixed(1)}" rx="4" fill="${fill}"><title>${title}</title></rect>`;
      if (i%step) return;
      const textX = Math.max(32,Math.min(W-32,cx));
      const name = String(label || '');
      const short = name.length>8 ? name.slice(0,7)+'…' : name;
      out += `<text x="${textX}" y="${top+(v<0?16:-7)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text,#162f29)">${v===null?'—':chartText(fmtChartVal(v))}</text>
        <text x="${textX}" y="${H-9}" text-anchor="middle" font-size="11" fill="var(--muted,#586c66)"><title>${title}</title>${chartText(short)}</text>`;
    });
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${chartDescription(data)}">${out}</svg>`;
  },

  donut(container, slices, opts = {}) {
    const data = slices.map(s=>({...s,value:chartNumber(s.value)})).filter(s=>s.value>0);
    const total = data.reduce((a,s)=>a+s.value,0);
    if (!total) { container.innerHTML=''; return; }
    let offset = 0;
    const arcs = data.map(s=>{
      const percent = s.value/total*100;
      const arc = `<circle cx="100" cy="100" r="73" pathLength="100" transform="rotate(-90 100 100)" fill="none" stroke="${chartText(s.color || 'var(--green)')}" stroke-width="24" stroke-dasharray="${percent} 100" stroke-dashoffset="${-offset}"><title>${chartText(s.label)} · ${chartText(fmtNum(s.value))}</title></circle>`;
      offset += percent;
      return arc;
    }).join('');
    const center = opts.centerLabel == null ? '' :
      `<text x="100" y="95" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text,#162f29)">${chartText(opts.centerLabel)}</text>
       <text x="100" y="114" text-anchor="middle" font-size="11" fill="var(--muted,#586c66)">${chartText(opts.centerSub)}</text>`;
    container.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${chartDescription(data)}">${arcs}${center}</svg>`;
  },

  line(container, items, opts = {}) {
    const data = items.map(it=>({...it,value:chartNumber(it.value)}));
    const values = data.map(it=>it.value).filter(Number.isFinite);
    if (!values.length) { container.innerHTML = ''; return; }
    const W = Math.max(280, Math.min(container.clientWidth || 420, 900)), H = 190;
    const color = chartText(opts.color || 'var(--green,#087452)');
    const max = Math.max(...values), min = Math.min(...values);
    const pad = (max-min || Math.abs(max) || 1)*.18;
    const low = min-pad, high = max+pad;
    const px = i => data.length===1 ? W/2 : 38+i*(W-76)/(data.length-1);
    const py = v => 12+(high-v)/(high-low)*(H-46);
    const base = py(Math.max(low,Math.min(high,0)));
    let paths = '', dots = '', labels = '', points = [], lastX = -Infinity;
    function flush() {
      if (points.length>1) {
        const pts = points.map(p=>p.join(',')).join(' ');
        paths += `<polygon points="${points[0][0]},${base} ${pts} ${points[points.length-1][0]},${base}" fill="${color}" opacity=".09"/>
          <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
      }
      points = [];
    }
    data.forEach(({label,value},i)=>{
      if (value===null) { flush(); return; }
      const x = px(i), y = py(value);
      points.push([x,y]);
      dots += `<circle cx="${x}" cy="${y}" r="3.6" fill="${color}" stroke="var(--card,#fff)" stroke-width="1.4"><title>${chartText(label)} · ${chartText(fmtNum(value))}</title></circle>`;
      if (x-lastX < 66 || (i>0 && i<data.length-1 && (!label || W-38-x<66))) return;
      lastX = x;
      labels += `<text x="${x}" y="${y-9}" text-anchor="middle" font-size="12" font-weight="650" fill="var(--text,#162f29)">${chartText(fmtChartVal(value))}</text>
        <text x="${x}" y="${H-9}" text-anchor="middle" font-size="11" fill="var(--muted,#586c66)">${chartText(label)}</text>`;
    });
    flush();
    const zero = low<=0 && high>=0 ? `<line x1="12" x2="${W-12}" y1="${base}" y2="${base}" stroke="var(--control-border,#879b94)" stroke-dasharray="4 3"/>` : '';
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${chartDescription(data)}">${zero}${paths}${dots}${labels}</svg>`;
  }
};
