/* Explicit sealed-package withdrawals. Stock is cut once here; activities can
   spend the issued balance through stockMode=issued without touching stock. */
const StockWithdrawals = {
  busy: false,
  ownerKey: '',
  draft: {stockId: '', query: '', qty: '', recipient: '', plotId: '', date: '', note: ''},
  search: '',
  rows() { return (S.stockWithdrawals || []).slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt); },
  products() {
    const q = this.draft.query.trim().toLocaleLowerCase('th');
    return (S.stock || []).filter(item => /ยา|สาร|อาหารเสริม|ฮอร์โมน/.test(String(item.category || '')) &&
      (!q || [item.name, item.code, item.category].some(v => String(v || '').toLocaleLowerCase('th').includes(q))));
  },
  read() {
    for (const [key, id] of [['qty','swQty'],['recipient','swRecipient'],['plotId','swPlot'],['date','swDate'],['note','swNote']]) {
      const el = document.getElementById(id); if (el) this.draft[key] = el.value;
    }
  },
  open() {
    if (stockIsSharedView()) { toast('เบิกได้เฉพาะสต็อกของบัญชีนี้'); return; }
    const owner = String((typeof Auth !== 'undefined' && Auth.session?.email) || 'local-preview').toLowerCase();
    if (this.ownerKey !== owner) this.draft = {stockId: '', query: '', qty: '', recipient: '', plotId: '', date: '', note: ''};
    this.ownerKey = owner;
    this.search = '';
    this.list();
  },
  list() {
    const q = this.search.trim().toLocaleLowerCase('th');
    const rows = this.rows().filter(row => !q || [row.name, row.code, row.recipient, row.note,
      (S.plots || []).find(p => p.id === row.plotId)?.name].some(v => String(v || '').toLocaleLowerCase('th').includes(q)));
    const totals = new Map();
    (S.stockWithdrawals || []).forEach(row => totals.set(row.stockId, (totals.get(row.stockId) || 0) + Number(row.qty || 0)));
    openModal(`<button class="modal-x" onclick="App.closeModal()">✕</button><h3>${ic('box')} รายการเบิกยา</h3>
      <p class="modal-sub">เบิกเป็นขวด/หน่วยบรรจุเต็ม · ตัดสต็อกทันที · กิจกรรมที่ใช้จากใบเบิกเลือก “ใช้จากที่เบิกแล้ว”</p>
      <div class="sw-top"><button class="btn btn-primary" onclick="StockWithdrawals.form()">${ic('plus')} เบิกยา</button><input id="swSearch" type="search" aria-label="ค้นหารายการเบิก" placeholder="ค้นชื่อยา ผู้เบิก แปลง" value="${esc(this.search)}" oninput="StockWithdrawals.filter(this.value)"></div>
      <div id="swRows">${this.rowsHtml(rows, totals)}</div><div class="modal-actions"><button class="btn btn-ghost" onclick="App.closeModal()">ปิด</button></div>`);
  },
  rowsHtml(rows, totals) {
    return rows.length ? rows.map(row => `<article class="sw-row"><div><strong>${esc(row.name)}</strong><small>${esc([row.code, row.size].filter(Boolean).join(' · '))}</small></div>
      <b>${fmtNum(row.qty)} ${esc(row.unit)}</b><div class="sw-meta">${esc(dateLabel(row.date))} · ผู้เบิก ${esc(row.recipient)}${row.plotId ? ` · ${(S.plots || []).find(p => p.id === row.plotId) ? esc(S.plots.find(p => p.id === row.plotId).name) : 'แปลงที่ลบแล้ว'}` : ''}${row.note ? `<br>${esc(row.note)}` : ''}</div>
      <small>รายการนี้ตัดสต็อกแล้ว · ยอดเบิกคงใช้ของสินค้านี้ ${fmtNum(stockIssuedAvailable(S, row.stockId))} ${esc(row.unit)} จากเบิกทั้งหมด ${fmtNum(totals.get(row.stockId) || 0)} ${esc(row.unit)}</small></article>`).join('') : '<div class="empty">ยังไม่มีรายการเบิกยาที่ตรงคำค้น</div>';
  },
  filter(value) {
    this.search = value;
    const q = value.trim().toLocaleLowerCase('th');
    const totals = new Map();
    (S.stockWithdrawals || []).forEach(row => totals.set(row.stockId, (totals.get(row.stockId) || 0) + Number(row.qty || 0)));
    const rows = this.rows().filter(row => !q || [row.name, row.code, row.recipient, row.note,
      (S.plots || []).find(p => p.id === row.plotId)?.name].some(v => String(v || '').toLocaleLowerCase('th').includes(q)));
    const el = document.getElementById('swRows'); if (el) el.innerHTML = this.rowsHtml(rows, totals);
  },
  form() {
    if (stockIsSharedView()) return;
    if (this.ownerKey !== String((typeof Auth !== 'undefined' && Auth.session?.email) || 'local-preview').toLowerCase()) { toast('บัญชีเปลี่ยน กรุณาเปิดรายการเบิกใหม่'); return; }
    if (!this.draft.date) this.draft.date = todayISO();
    const selected = S.stock.find(item => item.id === this.draft.stockId);
    openModal(`<button class="modal-x" onclick="App.closeModal()">✕</button><h3>${ic('box')} เบิกยาเป็นขวด</h3>
      <p class="modal-sub">บันทึกครั้งละหนึ่งชนิด · จำนวนต้องเป็นขวด/หน่วยบรรจุเต็ม สต็อกหลักลดเมื่อยืนยัน</p>
      <form onsubmit="return StockWithdrawals.submit(event)">
      <div class="field"><label for="swProductSearch">ค้นหายา</label><input id="swProductSearch" type="search" placeholder="ชื่อหรือรหัสยา" value="${esc(this.draft.query)}" oninput="StockWithdrawals.productSearch(this.value)"></div>
      <div id="swProducts" class="sw-products">${this.productsHtml()}</div>
      ${selected ? `<div class="sw-selected">เลือก <strong>${esc(selected.name)}</strong> · คงเหลือพร้อมเบิก ${fmtNum(stockSealedAvailable(S, selected.id))} ${esc(selected.unit)}${selected.size ? ` · ขนาด ${esc(selected.size)}` : ''}</div>` : ''}
      <div class="form-row-2"><div class="field"><label for="swQty">จำนวนขวด/หน่วยเต็ม</label><input id="swQty" type="number" min="1" step="1" inputmode="numeric" required value="${esc(this.draft.qty)}"></div>
      <div class="field"><label for="swDate">วันที่เบิก</label><input id="swDate" type="date" max="${todayISO()}" required value="${esc(this.draft.date)}"></div></div>
      <div class="form-row-2"><div class="field"><label for="swRecipient">ผู้เบิก</label><input id="swRecipient" maxlength="120" required value="${esc(this.draft.recipient)}" placeholder="ชื่อผู้รับยา"></div>
      <div class="field"><label for="swPlot">แปลง (ถ้าทราบ)</label><select id="swPlot"><option value="">ยังไม่ระบุแปลง</option>${(S.plots || []).map(p => `<option value="${esc(p.id)}" ${this.draft.plotId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div></div>
      <div class="field"><label for="swNote">เหตุผล/หมายเหตุ (ถ้ามี)</label><input id="swNote" maxlength="500" value="${esc(this.draft.note)}" placeholder="เช่น นำไปฉีดแปลง A และ B"></div>
      <div id="swError" class="sw-error" role="alert" hidden></div>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="StockWithdrawals.read();StockWithdrawals.list()">กลับรายการ</button><button type="submit" class="btn btn-primary">ยืนยันเบิกและตัดสต็อก</button></div></form>`);
  },
  productsHtml() {
    return this.products().slice(0, 30).map(item => `<button type="button" class="sw-product ${item.id === this.draft.stockId ? 'selected' : ''}" data-id="${esc(item.id)}" onclick="StockWithdrawals.select(this.dataset.id)"><span>${esc(item.name)}<small>${esc([item.code, item.size].filter(Boolean).join(' · '))}</small></span><b>${fmtNum(stockSealedAvailable(S, item.id))} ${esc(item.unit)}</b></button>`).join('') || '<div class="muted">ไม่พบยาในสต็อก ลองค้นชื่ออื่น</div>';
  },
  productSearch(value) { this.draft.query = value; const el = document.getElementById('swProducts'); if (el) el.innerHTML = this.productsHtml(); },
  select(id) { this.read(); this.draft.stockId = id; this.form(); },
  submit(event) {
    event.preventDefault();
    if (this.busy) return false;
    this.busy = true;
    this.read();
    const error = document.getElementById('swError');
    try {
      if (stockIsSharedView() || this.ownerKey !== String((typeof Auth !== 'undefined' && Auth.session?.email) || 'local-preview').toLowerCase()) throw Error('บัญชีหรือแหล่งสต็อกเปลี่ยน กรุณาเปิดรายการเบิกใหม่');
      if (!this.draft.stockId) throw Error('เลือกยาที่จะเบิก');
      const staged = {...S, stock: S.stock.map(item => ({...item})), stockWithdrawals: [...(S.stockWithdrawals || [])]};
      issueStockPackages(staged, this.draft);
      const silent = typeof Auth !== 'undefined' ? Auth._silentLocalSave : false;
      try {
        if (typeof Auth !== 'undefined') Auth._silentLocalSave = true;
        saveState(staged);
      } finally { if (typeof Auth !== 'undefined') Auth._silentLocalSave = silent; }
      if (storageSaveFailed) throw Error('บันทึกในเครื่องไม่สำเร็จ กรุณาตรวจพื้นที่จัดเก็บ');
      S.stock = staged.stock; S.stockWithdrawals = staged.stockWithdrawals;
      if (typeof Auth !== 'undefined' && Auth.session && !Auth.suppress) {
        if (typeof setLocalDirty === 'function') setLocalDirty(true);
        Auth.queueSave();
      }
      this.draft = {stockId: '', query: '', qty: '', recipient: this.draft.recipient, plotId: this.draft.plotId, date: todayISO(), note: ''};
      toast('บันทึกใบเบิกแล้ว · สต็อกลดหนึ่งครั้ง');
      render(); this.list();
    } catch (e) { if (error) { error.textContent = e.message; error.hidden = false; } }
    finally { this.busy = false; }
    return false;
  }
};
