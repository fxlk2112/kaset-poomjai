/* Read-only inventory comparison. Each physical count belongs to its original round,
   even when someone later corrects the result in history. */
const StockCountReport = (() => {
  const fields = ['sealed', 'opened'];
  const titles = {sealed: 'ยังไม่เปิด', opened: 'เปิดใช้แล้ว'};
  const filters = {all: 'ทุกรายการ', discrepancy: 'ต่างตอนนับ', different: 'ต่างจากยอดนับ',
    missing: 'ยังไม่ได้นับ', incompatible: 'เทียบไม่ได้'};
  const number = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 8});
  const rounded = value => Math.round(value * 1e8) / 1e8;
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const dateText = date => validDate(date) ? dateLabel(date) : 'ไม่ทราบวัน';
  const latestLabel = 'ยอดนับล่าสุดของแต่ละสินค้า';
  const differenceText = 'ต่างตอนนับ = นับจริง − ก่อนนับ · ต่างจากยอดนับ = ปัจจุบัน − นับจริง';
  const hasAmount = value => (typeof value === 'number' || typeof value === 'string') &&
    String(value).trim() !== '' && Number.isFinite(Number(value));
  let owner, roundId, category, status, query;

  function rounds(state) {
    return (state.stockCounts || []).filter(record => !record.correctionOf).reverse().sort((a, b) => {
      const dayA = validDate(a.date) ? a.date : '';
      const dayB = validDate(b.date) ? b.date : '';
      return dayB.localeCompare(dayA) || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
    });
  }

  function roundName(record) {
    const time = Number(record.createdAt);
    const clock = time > 0 && Number.isFinite(new Date(time).getTime())
      ? new Date(time).toLocaleTimeString('th-TH', {hour: '2-digit', minute: '2-digit'}) : '';
    return [dateText(record.date), clock, record.note].filter(Boolean).join(' · ');
  }

  function comparison(item, observation, field) {
    const opened = field === 'opened';
    const size = item && StockCountCore.sizeOf(item);
    const currentUnit = (opened && size?.unit) || item?.unit || 'หน่วย';
    const raw = opened ? item?.openQty : item?.qty;
    const current = item ? rounded((Number(raw) || 0) * (opened && size ? size.amount : 1)) : null;
    if (!observation) return {current, currentUnit, before: null, counted: null, countDelta: null, delta: null};

    const {row, date, corrected, measured, original} = observation;
    const oldSize = StockCountCore.sizeOf(row);
    const contentSize = Number(row.contentSize) || oldSize?.amount || 1;
    const countUnit = (opened && (row.contentUnit || oldSize?.unit)) || row.unit || currentUnit;
    // Corrections replace the measured value only. Always use the snapshot of that same round.
    const baseline = original.before?.[field];
    const factor = opened ? contentSize : 1;
    const before = hasAmount(baseline) ? rounded(Number(baseline) * factor) : null;
    const counted = measured ? rounded(Number(row.counted[field]) * factor) : null;
    const countDelta = before !== null && counted !== null ? rounded(counted - before) : null;
    const samePack = oldSize && size ? oldSize.amount === size.amount && oldSize.unit === size.unit
      : String(row.size || '').trim() === String(item?.size || '').trim();
    const compatible = item && samePack && countUnit === currentUnit && (!row.unit || row.unit === (item.unit || 'หน่วย'));
    const delta = compatible && counted !== null ? rounded(current - counted) : null;
    return {date: measured ? date : null, corrected, before, counted, countDelta, current, countUnit, currentUnit, delta};
  }

  function compare(state, selectedId = '', records = rounds(state)) {
    const stock = new Map((state.stock || []).map(item => [String(item.id), item]));
    const byProduct = new Map();
    const corrections = new Map();
    for (const entry of state.stockCounts || []) {
      const link = entry.correctionOf;
      if (!link || !entry.items?.[0]) continue;
      const key = String(link.recordId);
      if (!corrections.has(key)) corrections.set(key, new Map());
      corrections.get(key).set(String(link.itemId), entry.items[0]);
    }
    for (const record of records) {
      if (selectedId && String(record.id) !== selectedId) continue;
      const revisions = corrections.get(String(record.id));
      for (const original of record.items || []) {
        const id = String(original.id);
        const revision = revisions?.get(id);
        const row = revision || original;
        if (!byProduct.has(id)) byProduct.set(id, {original});
        const found = byProduct.get(id);
        for (const field of fields) {
          // Untouched fields carry the system balance in stored records, not a measurement.
          const measured = row.countedFields?.[field] !== false && hasAmount(row.counted?.[field]);
          // A specific round can show an untouched balance, but it must not displace an actual earlier count.
          if (found[field] || (!measured && !selectedId)) continue;
          found[field] = {row, original, measured, date: record.date, corrected: Boolean(revision)};
        }
      }
    }
    if (!selectedId) {
      for (const id of stock.keys()) if (!byProduct.has(id)) byProduct.set(id, {});
    }
    const rows = [];
    for (const [id, found] of byProduct) {
      const item = stock.get(id);
      const product = item || found.original;
      const sealed = comparison(item, found.sealed, 'sealed');
      const opened = comparison(item, found.opened, 'opened');
      const different = [sealed, opened].some(part => part.delta !== null && part.delta !== 0);
      const discrepancy = [sealed, opened].some(part => part.countDelta !== null && part.countDelta !== 0);
      const missing = sealed.counted === null && opened.counted === null;
      const incompatible = !item || [sealed, opened].some(part => part.counted !== null && part.delta === null);
      const notes = [];
      if (!item) notes.push('ไม่มีในคลังปัจจุบัน');
      else if (incompatible) notes.push('ขนาดหรือหน่วยเปลี่ยน');
      if (missing) notes.push('ยังไม่ได้นับ');
      if ([sealed, opened].some(part => part.counted !== null && part.before === null)) notes.push('ยอดก่อนนับไม่ครบ');
      if (sealed.corrected || opened.corrected) notes.push('ใช้ยอดแก้ไขแล้ว');
      rows.push({id, code: product.code || '', name: product.name || 'ไม่ระบุชื่อ',
        category: String(product.category || '').trim() || 'ไม่มีหมวด', size: product.size || '',
        sealed, opened, discrepancy, different, missing, incompatible, note: notes.join(' · ')});
    }
    return rows.sort((a, b) => a.category.localeCompare(b.category, 'th') || a.name.localeCompare(b.name, 'th', {numeric: true}));
  }

  function report() {
    const records = rounds(S);
    const label = roundId ? roundName(records.find(r => String(r.id) === roundId) || {}) : latestLabel;
    const all = compare(S, roundId, records);
    const categories = [...new Set(all.map(row => row.category))];
    const term = query.trim().toLocaleLowerCase('th');
    const rows = all.filter(row => (!category || row.category === category) &&
      (status === 'all' || row[status]) && (!term || [row.code, row.name, row.category].join(' ').toLocaleLowerCase('th').includes(term)));
    const scope = [label, category, status !== 'all' && filters[status], term && 'ค้นหา “' + query.trim() + '”'].filter(Boolean).join(' · ');
    const stamp = dateText(todayISO()) + ' ' + new Date().toLocaleTimeString('th-TH', {hour: '2-digit', minute: '2-digit'});
    const changed = rows.filter(row => row.different).length;
    const discrepancies = rows.filter(row => row.discrepancy).length;
    const summary = `${rows.length} รายการ · ต่างตอนนับ ${discrepancies} · ปัจจุบันต่างจากยอดนับ ${changed}`;
    return {records, categories, rows, scope, stamp, summary};
  }

  function differenceCell(value, label) {
    const diff = value === null ? '—' : (value > 0 ? '+' : '') + number.format(value);
    const color = value < 0 ? 'sc-r-less' : value > 0 ? 'sc-r-more' : '';
    return `<td data-label="${label}" class="sc-r-delta ${color}">${diff}</td>`;
  }

  function productRows(row) {
    const product = `<th scope="rowgroup" rowspan="2" class="sc-r-product">${esc(row.name)}
      <small>${esc([row.code, row.category, row.size].filter(Boolean).join(' · '))}</small>
      ${row.note ? `<small class="sc-r-note">${esc(row.note)}</small>` : ''}</th>`;
    return '<tbody>' + fields.map(field => {
      const part = row[field];
      const unit = part.countUnit || part.currentUnit;
      const date = row.missing ? '' : part.counted === null ? 'ยังไม่ได้นับ' : dateText(part.date);
      const amount = (value, u) => value === null ? '—' : number.format(value) + ' <small>' + esc(u) + '</small>';
      return `<tr>${field === 'sealed' ? product : ''}
        <th scope="row" class="sc-r-field">${titles[field]}${date ? `<small>${esc(date)}</small>` : ''}</th>
        <td data-label="ก่อนนับ">${amount(part.before, unit)}</td>
        <td data-label="นับจริง" class="sc-r-counted">${amount(part.counted, unit)}</td>
        ${differenceCell(part.countDelta, 'ต่างตอนนับ')}
        <td data-label="ปัจจุบัน" class="sc-r-current">${amount(part.current, part.currentUnit)}</td>
        ${differenceCell(part.delta, 'ต่างจากยอดนับ')}</tr>`;
    }).join('') + '</tbody>';
  }

  function table(rows) {
    return `<table class="sc-r-table" aria-label="เปรียบเทียบยอดในระบบก่อนนับ ยอดนับจริง และสต็อกปัจจุบัน"><thead><tr>
      <th scope="col">สินค้า</th><th scope="col">สภาพ / วันที่นับ</th>
      <th scope="col">ก่อนนับ</th><th scope="col">นับจริง</th><th scope="col">ต่างตอนนับ</th>
      <th scope="col" class="sc-r-current">ปัจจุบัน</th><th scope="col">ต่างจากยอดนับ</th>
    </tr></thead>${rows.map(productRows).join('')}</table>`;
  }

  function results(data) {
    return `<div class="sc-r-summary"><strong role="status">${data.summary}</strong>
      <span>${differenceText}</span></div>
      ${data.rows.length ? `<div class="sc-r-wrap">${table(data.rows)}</div>` : '<div class="empty">ไม่พบสินค้าในรายการที่เลือก</div>'}`;
  }

  function allowed() {
    return StockCount.active && StockCount.view === 'report' && owner === StockCount.owner() && !stockIsSharedView();
  }

  function open(selectedId = '') {
    if (stockIsSharedView()) return;
    owner = StockCount.owner();
    roundId = String(selectedId);
    category = query = '';
    status = 'all';
    StockCount.view = 'report';
    rerender();
    window.scrollTo(0, 0);
  }

  function render() {
    if (!allowed()) return '<button class="btn btn-outline" onclick="StockCount.close()">บัญชีเปลี่ยนแล้ว · กลับสต็อก</button>';
    const data = report();
    const option = (value, label, selected) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
    const disabled = data.rows.length ? '' : 'disabled';
    return `<div class="sc-page sc-report">
      <div class="sc-top">
        <button type="button" class="btn btn-ghost" onclick="StockCount.history()">← ประวัติ</button>
        <h2>รายงานเปรียบเทียบสต็อก</h2>
        <button type="button" class="btn btn-outline" data-sc-output ${disabled} onclick="StockCountReport.print()">${ic('printer')} พิมพ์ / PDF</button>
        <button type="button" class="btn btn-primary" data-sc-output ${disabled} onclick="StockCountReport.excel()">${ic('download')} Excel</button>
      </div>
      <div class="sc-controls">
        <label class="sc-r-round">รอบตรวจนับ<select onchange="StockCountReport.filter('round',this.value)">
          ${option('', latestLabel, roundId)}${data.records.map(r => option(String(r.id), roundName(r), roundId)).join('')}
        </select></label>
        <label>หมวดสินค้า<select onchange="StockCountReport.filter('category',this.value)">
          ${option('', 'ทุกหมวด', category)}${data.categories.map(c => option(c, c, category)).join('')}
        </select></label>
        <label>แสดง<select onchange="StockCountReport.filter('status',this.value)">
          ${Object.entries(filters).map(([key, name]) => option(key, name, status)).join('')}
        </select></label>
        <div class="sc-search"><input type="search" aria-label="ค้นสินค้าในรายงาน" placeholder="ค้นชื่อหรือรหัสสินค้า" value="${esc(query)}" oninput="StockCountReport.filter('query',this.value)"></div>
      </div>
      <p class="sc-r-hint">ก่อนนับคือยอดในระบบตอนเริ่มนับรอบนั้น · ${roundId ? 'แสดงเฉพาะสินค้าในรอบที่เลือก' : 'ของเต็มและของเปิดใช้วันที่นับล่าสุดแยกกัน'} · ขีด (—) คือไม่มีข้อมูลให้เทียบ</p>
      <div id="stockComparisonResults">${results(data)}</div>
    </div>`;
  }

  function filter(key, value) {
    if (!allowed()) return;
    if (key === 'round') {
      roundId = value;
      category = '';
      rerender();
      return;
    }
    if (key === 'category') category = value;
    if (key === 'status') status = value;
    if (key === 'query') query = value;
    const data = report();
    document.getElementById('stockComparisonResults').innerHTML = results(data);
    document.querySelectorAll('[data-sc-output]').forEach(button => { button.disabled = !data.rows.length; });
  }

  function print() {
    if (!allowed()) return;
    const data = report();
    if (!data.rows.length) return;
    document.getElementById('stockComparisonPrint')?.remove();
    const sheet = document.createElement('section');
    sheet.id = 'stockComparisonPrint';
    sheet.innerHTML = `<h1>รายงานเปรียบเทียบสต็อก</h1>
      <p>${esc(data.scope)} · ${data.summary}</p>
      <p>คงเหลือ ณ ${esc(data.stamp)} · ${differenceText} · ขีด (—) คือไม่มีข้อมูลให้เทียบ</p>${table(data.rows)}`;
    document.body.appendChild(sheet);
    document.body.classList.add('sc-report-printing');
    const cleanup = () => {
      document.body.classList.remove('sc-report-printing');
      sheet.remove();
    };
    window.addEventListener('afterprint', cleanup, {once: true});
    try { window.print(); }
    catch (error) { cleanup(); throw error; }
  }

  // One spreadsheet row per product. Store product codes as text and amounts as numbers.
  const spreadsheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const relationshipNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const style = {text: 0, title: 1, info: 2, header: 3, date: 4, amount: 5, delta: 6, current: 7};

  function stylesXml() {
    const font = (color, size, bold) => `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Tahoma"/></font>`;
    const fill = rgb => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
    const format = (fontId, fillId, numFmtId, horizontal) =>
      `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
        <alignment horizontal="${horizontal}" vertical="center" ${horizontal === 'left' ? 'wrapText="1"' : 'shrinkToFit="1"'}/>
      </xf>`;
    return `<styleSheet xmlns="${spreadsheetNS}">
      <numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>
        <numFmt numFmtId="165" formatCode="&quot;+&quot;General;[Red]&quot;-&quot;General;0"/></numFmts>
      <fonts count="4">${font('20332A', 10, false)}${font('FFFFFF', 14, true)}${font('FFFFFF', 10, true)}${font('15533C', 10, true)}</fonts>
      <fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
        ${fill('194F40')}${fill('347461')}${fill('EAF5EE')}</fills>
      <borders count="2"><border/><border><bottom style="thin"><color rgb="FFCFDED6"/></bottom></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="8">
        ${format(0, 0, 0, 'left')}${format(1, 2, 0, 'left')}${format(0, 4, 0, 'left')}${format(2, 3, 0, 'center')}
        ${format(0, 0, 164, 'center')}${format(0, 0, 0, 'right')}${format(0, 0, 165, 'right')}${format(3, 4, 0, 'right')}
      </cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`;
  }

  function sheetXml(data) {
    const fieldWidths = [14, 10, 11, 11, 13, 11, 16];
    const fieldHeadings = ['วันที่นับ', 'หน่วย', 'ก่อนนับ', 'นับจริง', 'ต่างตอนนับ', 'ปัจจุบัน', 'ต่างจากยอดนับ'];
    const widths = [16, 30, 17, 14, ...fieldWidths, ...fieldWidths, 22];
    const headings = ['รหัสสินค้า', 'ชื่อสินค้า', 'หมวด', 'ขนาด', ...fieldHeadings, ...fieldHeadings, 'หมายเหตุ'];
    function cell(ref, value, format) {
      const tag = `<c r="${ref}" s="${format}"`;
      if (value == null || value === '') return tag + '/>';
      if (typeof value === 'number') return `${tag}><v>${value}</v></c>`;
      return `${tag} t="inlineStr"><is><t xml:space="preserve">${projectXml(value)}</t></is></c>`;
    }
    function amounts(part, cols, n) {
      const date = validDate(part.date) ? Date.parse(part.date) / 86400000 + 25569 : null;
      const unit = part.countUnit && part.current !== null && part.countUnit !== part.currentUnit
        ? part.countUnit + ' → ' + part.currentUnit : part.countUnit || part.currentUnit;
      return cell(cols[0] + n, date, style.date) + cell(cols[1] + n, unit, style.text)
        + cell(cols[2] + n, part.before, style.amount) + cell(cols[3] + n, part.counted, style.amount)
        + cell(cols[4] + n, part.countDelta, style.delta) + cell(cols[5] + n, part.current, style.current)
        + cell(cols[6] + n, part.delta, style.delta);
    }
    const rows = data.rows.map((row, index) => {
      const n = index + 5;
      const height = Math.max(32, Math.ceil(row.name.length / 24) * 17, Math.ceil(row.note.length / 17) * 17);
      return `<row r="${n}" ht="${Math.min(height, 409)}" customHeight="1">
        ${cell('A'+n, row.code, style.text)}${cell('B'+n, row.name, style.text)}
        ${cell('C'+n, row.category, style.text)}${cell('D'+n, row.size, style.text)}
        ${amounts(row.sealed, 'EFGHIJK', n)}${amounts(row.opened, 'LMNOPQR', n)}
        ${cell('S'+n, row.note, style.text)}</row>`;
    }).join('');
    const title = 'รายงานเปรียบเทียบสต็อก · ' + data.scope;
    const info = `คงเหลือ ณ ${data.stamp} · ${data.summary} · ${differenceText} · ช่องว่างคือไม่มีข้อมูลให้เทียบ`;
    return `<worksheet xmlns="${spreadsheetNS}">
      <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
      <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="2" ySplit="4" topLeftCell="C5" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
      <cols>${widths.map((width, i) => `<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join('')}</cols>
      <sheetData>
        <row r="1" ht="32" customHeight="1">${cell('A1', title, style.title)}</row>
        <row r="2" ht="24" customHeight="1">${cell('A2', info, style.info)}</row>
        <row r="3" ht="23" customHeight="1">${cell('A3', 'สินค้า', style.header)}${cell('E3', titles.sealed, style.header)}${cell('L3', titles.opened, style.header)}${cell('S3', 'ตรวจสอบ', style.header)}</row>
        <row r="4" ht="24" customHeight="1">${headings.map((h, i) => cell(String.fromCharCode(65+i)+'4', h, style.header)).join('')}</row>
        ${rows}
      </sheetData>
      <autoFilter ref="A4:S${data.rows.length + 4}"/>
      <mergeCells count="5"><mergeCell ref="A1:S1"/><mergeCell ref="A2:S2"/><mergeCell ref="A3:D3"/><mergeCell ref="E3:K3"/><mergeCell ref="L3:R3"/></mergeCells>
      <printOptions horizontalCentered="1"/>
      <pageMargins left="0.28" right="0.28" top="0.4" bottom="0.45" header="0.18" footer="0.2"/>
      <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
      <headerFooter><oddFooter>&amp;Rหน้า &amp;P / &amp;N</oddFooter></headerFooter>
    </worksheet>`;
  }

  function workbook(data) {
    const types = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const rels = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const files = {
      '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Default Extension="xml" ContentType="application/xml"/>
        <Override PartName="/xl/workbook.xml" ContentType="${types}sheet.main+xml"/>
        <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${types}worksheet+xml"/>
        <Override PartName="/xl/styles.xml" ContentType="${types}styles+xml"/></Types>`,
      '_rels/.rels': `<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${relationshipNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<workbook xmlns="${spreadsheetNS}" xmlns:r="${relationshipNS}">
        <sheets><sheet name="เทียบสต็อก" sheetId="1" r:id="rId1"/></sheets>
        <definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'เทียบสต็อก'!$1:$4</definedName></definedNames></workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${rels}">
        <Relationship Id="rId1" Type="${relationshipNS}/worksheet" Target="worksheets/sheet1.xml"/>
        <Relationship Id="rId2" Type="${relationshipNS}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': stylesXml(),
      'xl/worksheets/sheet1.xml': sheetXml(data)
    };
    return new Blob([projectZip(files)], {type: types + 'sheet'});
  }

  function excel() {
    if (!allowed()) return;
    const data = report();
    if (!data.rows.length) return;
    downloadBlob('รายงานเปรียบเทียบสต็อก-' + todayISO() + '.xlsx', workbook(data));
  }
  return {open, render, filter, print, excel, compare, workbook};
})();
