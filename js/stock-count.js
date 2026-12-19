/* Current physical stock count. Drafts stay with the signed-in account. */
const StockCount = {
  active: false, view: 'form', scope: 'medicine', category: '', query: '', missingScope: 'never', draft: null, review: null, correction: null, correctionReview: null, focusRecordId: '', message: '', busy: false,
  owner() { return String((typeof Auth !== 'undefined' && Auth.session?.email) || 'local-preview').toLowerCase(); },
  key() { return 'farmult-stock-count-draft:' + this.owner(); },
  persist() {
    try { sessionStorage.setItem(this.key(), JSON.stringify(this.draft)); return true; }
    catch (_) { this.message = 'เก็บร่างในแท็บนี้ไม่ได้ กรุณาอย่าปิดหน้าจนกว่าจะบันทึก'; return false; }
  },
  open(itemId, view = 'form') {
    if (stockIsSharedView()) { toast('ตรวจนับได้เฉพาะสต็อกของบัญชีนี้'); return; }
    if (document.getElementById('modalRoot')?.firstElementChild) closeModal();
    this.active = true; this.view = view === 'missing' ? 'missing' : 'form'; this.review = null; this.message = '';
    const owner = this.owner();
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(this.key()) || 'null'); } catch (_) {}
    this.draft = saved?.owner === owner && saved?.snapshot && saved?.entries ? saved
      : {owner, snapshot: StockCountCore.snapshot(S), entries: {}, note: ''};
    this.scope = itemId ? 'all' : 'medicine';
    this.category = '';
    this.missingScope = 'never';
    this.query = itemId ? String(S.stock.find(x => String(x.id) === String(itemId))?.name || '') : '';
    rerender(); window.scrollTo(0, 0);
  },
  openMissing() { this.open(null, 'missing'); },
  close() { this.active = false; this.review = null; this.message = ''; rerender(); },
  reset() {
    App.confirm('เริ่มตรวจนับใหม่?', 'จำนวนที่กรอกไว้ในร่างนี้จะถูกล้าง แต่ผลนับที่เคยบันทึกยังอยู่', () => {
      this.draft = {owner: this.owner(), snapshot: StockCountCore.snapshot(S), entries: {}, note: ''};
      this.review = null; this.message = ''; this.persist(); rerender();
    });
  },
  set(id, field, value, input) {
    if (!this.draft || !['sealed', 'opened'].includes(field)) return;
    const row = this.draft.entries[id] || (this.draft.entries[id] = {sealed: '', opened: ''});
    delete row.confirmedMissing;
    row[field] = value; this.review = null; this.message = ''; this.persist();
    const card = input?.closest('.sc-row');
    if (card) {
      const missing = String(row.sealed).trim() && !String(row.opened).trim() ? 'opened'
        : String(row.opened).trim() && !String(row.sealed).trim() ? 'sealed' : '';
      const hint = card.querySelector('[data-sc-hint]');
      if (hint) {
        const touched = String(row.sealed).trim() || String(row.opened).trim();
        hint.hidden = !touched;
        hint.querySelector('span').hidden = !missing;
        hint.querySelector('span').textContent = missing === 'opened'
          ? 'ของเปิดใช้แล้วไม่ได้ตรวจ · คงยอดเดิม' : 'ของยังไม่เปิดไม่ได้ตรวจ · คงยอดเดิม';
      }
      const line=card.querySelector('[data-sc-delta]');
      if(line) {
        const changed=this.countFeedback(id,row);
        line.textContent=changed;
        line.hidden=!changed;
      }
      card.classList.remove('sc-row-error');
      card.querySelector('.sc-inline-error')?.remove();
      card.querySelectorAll('input[data-field]').forEach(el => el.removeAttribute('aria-invalid'));
      document.getElementById('stockCountMessage')?.remove();
    }
    this.updateProgress();
  },
  // Validate against the same count snapshot as the confirmation screen.
  countFeedback(id, values, existing) {
    if(!['sealed','opened'].some(field=>String(values[field]??'').trim()))return '';
    const entry=existing===undefined ? StockCountCore.plan(S,{snapshot:this.draft.snapshot,entries:{[id]:values}}).rows[0] : existing;
    if(!entry)return 'ตรวจจำนวนและยอดตั้งต้นก่อนบันทึก';
    const difference=(delta,unit)=>!delta?'ตรงกับระบบ':(delta>0?'เกิน ':'ขาด ')+Math.abs(delta).toLocaleString('th-TH',{maximumFractionDigits:8})+' '+unit;
    const parts=[];
    if(entry.countedFields.sealed)parts.push('ของเต็ม '+difference(entry.delta.sealed,entry.unit));
    if(entry.countedFields.opened)parts.push('ของเปิด '+difference(Math.round(entry.delta.opened*entry.contentSize*1e8)/1e8,entry.contentUnit));
    if(entry.blocked)parts.push('น้อยกว่ายอดจอง');
    return parts.join(' · ');
  },
  progress() {
    const values = Object.values(this.draft?.entries || {});
    const filled = x => String(x ?? '').trim() !== '';
    return {ready: values.filter(x => filled(x?.sealed) || filled(x?.opened)).length,
      partial: values.filter(x => filled(x?.sealed) !== filled(x?.opened)).length};
  },
  progressText() {
    const {ready, partial} = this.progress();
    return `พร้อมตรวจ ${ready} รายการ${partial ? ` · คงยอดบางช่อง ${partial} รายการ` : ''}`;
  },
  updateProgress() {
    const status = document.getElementById('stockCountProgress');
    if (status) status.textContent = this.progressText();
  },
  removeFromRound(button) {
    const id = button.closest('.sc-row')?.querySelector('input[data-id]')?.dataset.id;
    if (!id || !this.draft?.entries?.[id]) return;
    const item = (S.stock || []).find(x => String(x.id) === id);
    App.confirm('ไม่นับรายการนี้ในรอบนี้?', `จำนวนที่กรอกไว้ของ ${item?.name || 'สินค้านี้'} จะถูกล้าง สต็อกจะไม่เปลี่ยน และกลับมานับในรอบหน้าได้`, () => {
      delete this.draft.entries[id];
      this.review = null; this.message = ''; this.persist();
      this.refreshRows(); this.updateProgress();
      document.getElementById('stockCountMessage')?.remove();
    });
  },
  setNote(value) { this.draft.note = value; this.persist(); },
  setScope(value) {
    this.scope = ['all', 'counted', 'uncounted', 'difference'].includes(value) ? value : 'medicine';
    if (this.category && !this.categoryCounts().has(this.category)) this.category = '';
    const select = document.getElementById('stockCountCategory');
    if (select) select.innerHTML = this.categoryOptionsHtml();
    this.refreshRows();
  },
  setCategory(value) { this.category = value; this.refreshRows(); },
  search(value) { this.query = value; this.refreshRows(); },
  refreshRows() {
    const body = document.getElementById('stockCountRows');
    if (body) body.innerHTML = this.rowsHtml();
    const clear = document.getElementById('stockCountClear');
    if (clear) clear.hidden = !this.query;
  },
  scopeItems() {
    const different=this.scope==='difference' ? new Set(StockCountCore.plan(S,this.draft).rows
      .filter(row=>row.delta.sealed||row.delta.opened).map(row=>row.id)) : null;
    return (S.stock || []).filter(item => {
      if(different)return different.has(String(item.id));
      if(this.scope==='uncounted') {
        const values=this.draft?.entries?.[String(item.id)];
        return !['sealed','opened'].some(field=>String(values?.[field]??'').trim());
      }
      if (this.scope === 'medicine' && !/ยา|สาร/.test(String(item.category || ''))) return false;
      if (this.scope === 'counted' && !Object.values(this.draft?.entries?.[String(item.id)] || {}).some(v => String(v ?? '').trim())) return false;
      return true;
    });
  },
  categoryOf(item) { return String(item.category || '').trim() || '__none__'; },
  categoryCounts() {
    const counts = new Map();
    this.scopeItems().forEach(item => {
      const category = this.categoryOf(item);
      counts.set(category, (counts.get(category) || 0) + 1);
    });
    return counts;
  },
  categoryOptionsHtml() {
    const counts = this.categoryCounts();
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    return `<option value="" ${this.category ? '' : 'selected'}>ทุกประเภท (${total})</option>${[...counts].sort(([a], [b]) => a === '__none__' ? 1 : b === '__none__' ? -1 : a.localeCompare(b, 'th')).map(([category, count]) =>
      `<option value="${esc(category)}" ${this.category === category ? 'selected' : ''}>${esc(category === '__none__' ? 'ไม่มีหมวด' : category)} (${count})</option>`).join('')}`;
  },
  remainingItems() {
    return (S.stock || []).filter(item => {
      const values = this.draft?.entries?.[String(item.id)] || {};
      const entered = ['sealed', 'opened'].some(field => String(values[field] ?? '').trim() !== '');
      return !entered && ((Number(item.qty) || 0) > 0 || (Number(item.openQty) || 0) > 0);
    });
  },
  neverCountedItems() {
    const counted = new Set((S.stockCounts || []).flatMap(record => (record.items || []).map(row => String(row.id))));
    return this.remainingItems().filter(item => !counted.has(String(item.id)));
  },
  setMissingScope(value) {
    this.missingScope = value === 'all' ? 'all' : 'never';
    rerender();
  },
  searchMissing(value) {
    const q = String(value || '').trim().toLocaleLowerCase('th').replace(/\s+/g, ' ');
    document.querySelectorAll('.sc-missing-row').forEach(row => { row.hidden = !row.dataset.search.includes(q); });
  },
  updateMissingSelection() {
    const count = document.querySelectorAll('.sc-missing-row input:checked').length;
    const status = document.getElementById('stockCountMissingSelection');
    if (status) status.textContent = count ? `เลือกยืนยันว่าไม่มีของ ${count} รายการ` : 'ยังไม่ได้เลือกรายการ';
  },
  markMissingZero(ids) {
    if (this.draft?.owner !== this.owner() || stockIsSharedView()) return;
    const selected = ids || [...document.querySelectorAll('.sc-missing-row input:checked')].map(input => input.dataset.id);
    const eligible = new Map(this.remainingItems().map(item => [String(item.id), item]));
    const unique = [...new Set(selected.map(String))].filter(id => eligible.has(id));
    if (!unique.length) {
      const status = document.getElementById('stockCountMissingSelection');
      if (status) status.textContent = 'เลือกรายการที่ตรวจแล้วว่าไม่มีของก่อน';
      return;
    }
    const names = unique.slice(0, 3).map(id => eligible.get(id).name || 'ไม่ระบุชื่อ').join(', ');
    App.confirm(`ยืนยันว่าไม่มีของ ${unique.length} รายการ?`,
      `${names}${unique.length > 3 ? ` และอีก ${unique.length - 3} รายการ` : ''} · จะใส่ 0 ให้ทั้งของยังไม่เปิดและของเปิดใช้แล้วเฉพาะรายการที่เลือก กรุณาตรวจผลต่างอีกครั้งก่อนกดบันทึกและปรับยอด สินค้าจะยังอยู่ในประวัติและขึ้นว่าของหมดในคลัง`, () => {
        if (this.draft?.owner !== this.owner() || stockIsSharedView()) return;
        const stillEligible = new Set(this.remainingItems().map(item => String(item.id)));
        unique.forEach(id => { if (stillEligible.has(id)) this.draft.entries[id] = {sealed: '0', opened: '0', confirmedMissing: true}; });
        this.persist();
        this.check();
      });
  },
  missingHtml(standalone = false) {
    const remaining = standalone && this.missingScope === 'never' ? this.neverCountedItems() : this.remainingItems();
    if (!remaining.length) return standalone ? '<div class="empty">ไม่พบสินค้าที่ยังไม่เคยนับและยังมียอด ลองดู “สินค้าที่ยังมียอดทั้งหมด” หากต้องการตรวจซ้ำ</div>' : '';
    const heading = standalone
      ? this.missingScope === 'never' ? `ยังไม่เคยนับ ${remaining.length} รายการที่ระบบมียอด` : `สินค้าที่ยังมียอด ${remaining.length} รายการ`
      : `ยังไม่ได้ตรวจ ${remaining.length} รายการที่ระบบมียอด`;
    return `<details class="sc-missing" ${standalone ? 'open' : ''}><summary><span><b>${heading}</b><small>เลือกเฉพาะสินค้าที่ตรวจแล้วว่าไม่มีของจริง</small></span></summary>
      <p>รายการจากทุกหมวด ไม่ขึ้นกับตัวกรองหน้าก่อน · สินค้าที่กรอกจำนวนบางช่องแล้วให้กลับไปแก้ในฟอร์ม · รายการที่ไม่เลือกจะคงยอดเดิม · รายการที่เลือกจะเป็น 0 เมื่อกดบันทึกและปรับยอดเท่านั้น</p>
      <input class="sc-missing-search" type="search" placeholder="ค้นชื่อ รหัส หรือหมวด" aria-label="ค้นรายการที่ยังไม่ได้ตรวจ" oninput="StockCount.searchMissing(this.value)">
      <div class="sc-missing-list">${remaining.map(item => {
        const size = StockCountCore.sizeOf(item);
        const search = [item.name, item.code, item.category].join(' ').toLocaleLowerCase('th').replace(/\s+/g, ' ');
        const meta = [item.code, item.category].filter(Boolean).join(' · ');
        return `<label class="sc-missing-row" data-search="${esc(search)}"><input type="checkbox" data-id="${esc(String(item.id))}" onchange="StockCount.updateMissingSelection()"><span><b>${esc(item.name || 'ไม่ระบุชื่อ')}</b><small>${meta ? esc(meta) + ' · ' : ''}ระบบยังไม่เปิด ${fmtNum(item.qty)} ${esc(item.unit || 'หน่วย')} · เปิดใช้แล้ว ${esc(size ? fmtNum((Number(item.openQty) || 0) * size.amount) + ' ' + size.unit : fmtNum(item.openQty) + ' ' + (item.unit || 'หน่วย'))}</small></span></label>`;
      }).join('')}</div>
      <div class="sc-missing-actions"><span id="stockCountMissingSelection" role="status">ยังไม่ได้เลือกรายการ</span><button type="button" class="btn btn-outline" onclick="StockCount.markMissingZero()">ยืนยันว่ารายการที่เลือกไม่มีของ</button></div>
    </details>`;
  },
  missingPageHtml() {
    const never = this.neverCountedItems().length, all = this.remainingItems().length;
    return `<div class="sc-top"><button class="btn btn-ghost" onclick="StockCount.history()">← กลับประวัติ</button><h2>ตรวจสินค้าที่ยังมีในระบบ</h2><button class="btn btn-ghost" onclick="StockCount.open()">กรอกจำนวนปกติ</button></div>
      <p class="muted">ผลนับที่บันทึกไว้ยังอยู่ครบ สินค้าที่ไม่ได้ตรวจในรอบก่อนยังคงยอดเดิมไว้ เริ่มรอบใหม่ได้โดยเลือกเฉพาะรายการที่ตรวจแล้วว่าไม่มีของจริง ไม่ต้องนับสินค้าที่บันทึกไปแล้วซ้ำ</p>
      <div class="sc-missing-switch" role="group" aria-label="แสดงสินค้าที่ยังมียอด">
        <button type="button" class="btn ${this.missingScope === 'never' ? 'btn-primary' : 'btn-outline'}" aria-pressed="${this.missingScope === 'never'}" onclick="StockCount.setMissingScope('never')">ยังไม่เคยนับ (${never})</button>
        <button type="button" class="btn ${this.missingScope === 'all' ? 'btn-primary' : 'btn-outline'}" aria-pressed="${this.missingScope === 'all'}" onclick="StockCount.setMissingScope('all')">สินค้าที่ยังมียอดทั้งหมด (${all})</button>
      </div>
      ${this.missingHtml(true)}
      <p class="muted">การกดยืนยันจะเพิ่ม 0 เฉพาะรายการที่เลือกลงในร่าง จากนั้นตรวจผลต่างและกด “บันทึกและปรับยอด” อีกครั้ง สินค้ายังอยู่ในทะเบียนและประวัติ แต่จะไม่ขึ้นเมื่อกรองคลังเป็น “มีของ”</p>`;
  },
  filtered() {
    const q = this.query.trim().toLocaleLowerCase('th').replace(/\s+/g, ' ');
    return this.scopeItems().filter(item => {
      if (this.category && this.categoryOf(item) !== this.category) return false;
      return !q || [item.name, item.code, item.category, item.generic].some(v =>
        String(v || '').toLocaleLowerCase('th').replace(/\s+/g, ' ').includes(q));
    });
  },
  rowsHtml() {
    const items = this.filtered();
    const preview=new Map(StockCountCore.plan(S,this.draft).rows.map(row=>[row.id,row]));
    return items.length ? items.map(item => {
      const id = String(item.id), snap = this.draft.snapshot[id], size = StockCountCore.sizeOf(item);
      const values = this.draft.entries[id] || {sealed: '', opened: ''};
      const stale = !snap || snap.sealed !== (Number(item.qty) || 0) || snap.opened !== (Number(item.openQty) || 0) || snap.size !== String(item.size || '');
      const error = this.review?.errors.find(x => x.id === id);
      const missing = String(values.sealed).trim() && !String(values.opened).trim() ? 'opened'
        : String(values.opened).trim() && !String(values.sealed).trim() ? 'sealed' : '';
      const touched = String(values.sealed).trim() || String(values.opened).trim();
      const feedback=this.countFeedback(id,values,preview.get(id)||null);
      return `<article class="sc-row ${stale ? 'sc-stale' : ''} ${error ? 'sc-row-error' : ''}">
        <div class="sc-product"><strong>${esc(item.name || 'ไม่ระบุชื่อ')}</strong><small>${esc([item.code, item.category, item.size].filter(Boolean).join(' · '))}</small></div>
        <div class="sc-fields">
          <label><span>ยังไม่เปิด <small>ระบบ ${fmtNum(item.qty)} ${esc(item.unit || 'หน่วย')}</small></span>
            <input type="number" min="0" step="1" inputmode="numeric" placeholder="คงยอดเดิม" value="${esc(values.sealed)}" data-id="${esc(id)}" data-field="sealed" oninput="StockCount.set(this.dataset.id,'sealed',this.value,this)" aria-label="นับของยังไม่เปิด ${esc(item.name)}" ${error?.field === 'sealed' ? 'aria-invalid="true"' : ''}></label>
          <label><span>เปิดใช้แล้ว <small>ระบบ ${esc(size ? fmtNum((Number(item.openQty) || 0) * size.amount) + ' ' + size.unit : fmtNum(item.openQty) + ' ' + (item.unit || 'หน่วย'))}</small></span>
            <input type="number" min="0" step="any" inputmode="decimal" placeholder="คงยอดเดิม" value="${esc(values.opened)}" data-id="${esc(id)}" data-field="opened" oninput="StockCount.set(this.dataset.id,'opened',this.value,this)" aria-label="นับของเปิดใช้แล้ว ${esc(item.name)}" ${error?.field === 'opened' ? 'aria-invalid="true"' : ''}><small>ไม่ตรวจให้เว้นว่าง · ถ้านับให้กรอกเป็น ${esc(size?.unit || item.unit || 'หน่วย')}${size ? ' ไม่ใช่จำนวนขวด/ถุง' : ''}</small></label>
        </div>
        <output class="sc-delta" data-sc-delta aria-live="polite" ${feedback?'':'hidden'}>${esc(feedback)}</output>
        <div class="sc-count-hint" data-sc-hint ${touched ? '' : 'hidden'}><span>${values.confirmedMissing ? 'ยืนยันว่าไม่มีของ · ทั้งสองช่องเป็น 0' : missing === 'opened' ? 'ของเปิดใช้แล้วไม่ได้ตรวจ · คงยอดเดิม' : missing === 'sealed' ? 'ของยังไม่เปิดไม่ได้ตรวจ · คงยอดเดิม' : ''}</span><button type="button" class="btn btn-ghost" onclick="StockCount.removeFromRound(this)">ไม่นับรายการนี้</button></div>
        ${error ? `<p class="sc-error sc-inline-error" role="alert">${esc(error.text)}</p>` : stale ? '<p class="sc-error sc-inline-error">ยอดในระบบเปลี่ยนแล้ว กรุณาเริ่มนับใหม่</p>' : ''}
      </article>`;
    }).join('') : `<div class="empty">${this.scope === 'counted' && !this.category && !this.query ? 'ยังไม่มีรายการที่กรอกในรอบนี้ เลือก “ยาและสาร” หรือ “ทุกสินค้า” เพื่อเริ่มนับ' : 'ไม่พบสินค้าในประเภทหรือคำค้นนี้ ลองเลือก “ทุกประเภท” หรือล้างคำค้น'}</div>`;
  },
  check() {
    if (this.draft?.owner !== this.owner() || stockIsSharedView()) { this.message = 'บัญชีหรือแหล่งสต็อกเปลี่ยน กรุณาเปิดหน้าตรวจนับใหม่'; rerender(); return; }
    this.review = StockCountCore.plan(S, this.draft);
    if (this.review.errors.length) {
      this.message = (this.review.errors.length > 1 ? 'ตรวจพบ ' + this.review.errors.length + ' รายการที่ต้องแก้ · ' : '')
        + this.review.errors[0].text;
      this.view = 'form';
      const first = this.review.errors[0];
      if (first.id && !this.filtered().some(item => String(item.id) === first.id)) {
        this.query = ''; this.scope = 'all'; this.category = '';
      }
    }
    else { this.view = 'review'; this.message = ''; }
    rerender();
    const first = this.review.errors[0];
    const inputs = typeof document.querySelectorAll === 'function'
      ? [...document.querySelectorAll('#stockCountRows input[data-field]')] : [];
    const input = first?.field && inputs.find(el => el.dataset.id === first.id && el.dataset.field === first.field);
    if (input) {
      const reveal = () => {
        if (!input.isConnected) return;
        input.closest('.sc-row')?.scrollIntoView({block: 'start', behavior: 'instant'});
        input.focus({preventScroll: true});
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(reveal);
      else reveal();
    }
    else window.scrollTo(0, 0);
  },
  edit() { this.view = 'form'; this.review = null; this.message = ''; rerender(); },
  save(mode) {
    if (this.busy || !this.review || this.draft?.owner !== this.owner() || stockIsSharedView()) return;
    if (mode === 'apply' && !document.getElementById('stockCountConfirm')?.checked) {
      this.message = 'กรุณายืนยันว่าต้องการปรับจำนวนคงเหลือตามผลนับ'; rerender(); return;
    }
    this.busy = true;
    try {
      const result = StockCountCore.commit(S, this.draft, {id: uid(), date: todayISO(), createdAt: Date.now(),
        by: (typeof Auth !== 'undefined' && (Auth.session?.name || Auth.session?.email)) || '',
        note: this.draft.note, mode});
      const silent = typeof Auth !== 'undefined' ? Auth._silentLocalSave : false;
      try {
        if (typeof Auth !== 'undefined') Auth._silentLocalSave = true;
        saveState(result.staged);
      } finally { if (typeof Auth !== 'undefined') Auth._silentLocalSave = silent; }
      if (storageSaveFailed) throw Error('บันทึกในเครื่องไม่สำเร็จ กรุณาคงหน้าจอนี้ไว้และตรวจพื้นที่เก็บข้อมูล');
      S.stock = result.staged.stock;
      S.stockCounts = result.staged.stockCounts;
      if (typeof Auth !== 'undefined' && Auth.session && !Auth.suppress) {
        if (typeof setLocalDirty === 'function') setLocalDirty(true);
        Auth.queueSave();
      }
      try { sessionStorage.removeItem(this.key()); } catch (_) {}
      this.draft = null; this.review = null; this.view = 'history'; this.message = '';
      toast(mode === 'apply' ? `บันทึกและปรับยอด ${result.record.items.length} รายการแล้ว · สินค้าอื่นไม่เปลี่ยน` : `บันทึกผลนับ ${result.record.items.length} รายการแล้ว · ยอดสต็อกยังไม่เปลี่ยน`);
      rerender(); window.scrollTo(0, 0);
    } catch (error) { this.message = error.message || 'บันทึกไม่สำเร็จ'; rerender(); }
    finally { this.busy = false; }
  },
  history() { if (stockIsSharedView()) return; this.active = true; this.view = 'history'; this.message = ''; rerender(); window.scrollTo(0, 0); },
  latestCorrection(recordId, itemId) {
    return this.correctionsFor(recordId, itemId).at(-1) || null;
  },
  correctionsFor(recordId, itemId) {
    return (S.stockCounts || []).filter(record =>
      String(record.correctionOf?.recordId) === String(recordId) &&
      String(record.correctionOf?.itemId) === String(itemId));
  },
  correctionWhen(record) {
    const time = Number(record.createdAt);
    const clock = Number.isFinite(time) && time > 0 ? new Date(time) : null;
    return `${dateLabel(record.date)}${clock && !Number.isNaN(clock.getTime()) ? ' ' + clock.toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit'}) : ''}`;
  },
  openCorrection(recordId, itemId) {
    if (stockIsSharedView()) return;
    const source = (S.stockCounts || []).find(record => String(record.id) === String(recordId) && !record.correctionOf);
    const original = source?.items?.find(row => String(row.id) === String(itemId));
    if (!original) { this.message = 'ไม่พบผลนับเดิม กรุณาโหลดประวัติอีกครั้ง'; rerender(); return; }
    const latest = this.latestCorrection(recordId, itemId);
    const row = latest?.items?.[0] || original;
    this.correction = {owner: this.owner(), recordId: String(recordId), itemId: String(itemId), expectedRevisionId: latest?.id || null,
      sealed: row.countedFields?.sealed === false ? '' : String(Number(row.counted?.sealed) || 0),
      opened: row.countedFields?.opened === false ? '' : String(Number(row.measured ?? (Number(row.counted?.opened) || 0) * (Number(row.contentSize) || 1)) || 0), note: ''};
    this.correctionReview = null; this.message = ''; this.active = true; this.view = 'correction';
    this.focusRecordId = String(recordId); rerender(); window.scrollTo(0, 0);
  },
  setCorrection(field, value) {
    if (!this.correction || !['sealed', 'opened', 'note'].includes(field)) return;
    this.correction[field] = value; this.correctionReview = null; this.message = '';
  },
  checkCorrection() {
    if (!this.correction || this.correction.owner !== this.owner() || stockIsSharedView()) {
      this.message = 'บัญชีหรือแหล่งสต็อกเปลี่ยน กรุณาเปิดประวัติใหม่'; rerender(); return;
    }
    try {
      this.correctionReview = StockCountCore.correctionPlan(S, this.correction.recordId,
        this.correction.itemId, this.correction, this.correction.expectedRevisionId);
      if (!this.correction.note.trim()) throw Error('ระบุเหตุผลที่แก้ผลนับ');
      this.view = 'correctionReview'; this.message = ''; rerender(); window.scrollTo(0, 0);
    } catch (error) { this.message = error.message || 'ตรวจคำแก้ไขไม่สำเร็จ'; rerender(); }
  },
  saveCorrection(mode) {
    if (this.busy || !this.correctionReview || !this.correction ||
      this.correction.owner !== this.owner() || stockIsSharedView()) return;
    if (mode === 'apply' && !document.getElementById('stockCountCorrectionConfirm')?.checked) {
      this.message = 'กรุณายืนยันว่าไม่มีการรับ เบิก หรือใช้สินค้านี้หลังผลนับหรือคำแก้ไขล่าสุด'; rerender(); return;
    }
    this.busy = true;
    try {
      const result = StockCountCore.correct(S, this.correction.recordId, this.correction.itemId, this.correction,
        {id: uid(), date: todayISO(), createdAt: Date.now(),
          by: (typeof Auth !== 'undefined' && (Auth.session?.name || Auth.session?.email)) || '',
          note: this.correction.note, mode, expectedRevisionId: this.correction.expectedRevisionId});
      const silent = typeof Auth !== 'undefined' ? Auth._silentLocalSave : false;
      try {
        if (typeof Auth !== 'undefined') Auth._silentLocalSave = true;
        saveState(result.staged);
      } finally { if (typeof Auth !== 'undefined') Auth._silentLocalSave = silent; }
      if (storageSaveFailed) throw Error('บันทึกในเครื่องไม่สำเร็จ กรุณาคงหน้าจอนี้ไว้และตรวจพื้นที่เก็บข้อมูล');
      S.stock = result.staged.stock; S.stockCounts = result.staged.stockCounts;
      if (typeof Auth !== 'undefined' && Auth.session && !Auth.suppress) {
        if (typeof setLocalDirty === 'function') setLocalDirty(true);
        Auth.queueSave();
      }
      this.focusRecordId = this.correction.recordId; this.correction = null; this.correctionReview = null;
      this.view = 'history'; this.message = '';
      toast(mode === 'apply' ? 'บันทึกคำแก้ไขและปรับยอดสินค้านี้แล้ว' : 'บันทึกคำแก้ไขในประวัติแล้ว · ยอดสต็อกปัจจุบันไม่เปลี่ยน');
      rerender(); window.scrollTo(0, 0);
    } catch (error) { this.message = error.message || 'บันทึกคำแก้ไขไม่สำเร็จ'; rerender(); }
    finally { this.busy = false; }
  },
  searchHistory(input) {
    const q = String(input.value || '').trim().toLocaleLowerCase('th').replace(/\s+/g, ' ');
    input.closest('.sc-history')?.querySelectorAll('[data-sc-history-row]').forEach(row => {
      row.hidden = !row.dataset.search.includes(q);
    });
  },
  historyHtml() {
    const records = (S.stockCounts || []).filter(record => !record.correctionOf).slice().reverse();
    const historyNumber = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 8});
    const amount = (value, factor) => {
      if (value == null || String(value).trim() === '' || !Number.isFinite(Number(value))) return '—';
      return historyNumber.format(Number(value) * factor);
    };
    const historyLine = (original, shown, field) => {
      const opened = field === 'opened';
      const size = opened && StockCountCore.sizeOf(original);
      const factor = opened ? Number(original.contentSize) || size?.amount || 1 : 1;
      const unit = esc((opened && (original.contentUnit || size?.unit)) || original.unit || 'หน่วย');
      const before = amount(original.before?.[field], factor);
      const result = shown.countedFields?.[field] === false ? unit + ' (ไม่ได้ตรวจ · คงเดิม)'
        : `→ นับจริง ${amount(shown.counted?.[field], factor)} ${unit}`;
      return `${opened ? 'ของเปิด' : 'ของเต็ม'} ก่อนนับ ${before} ${result}`;
    };
    return `<div class="sc-top"><button class="btn btn-ghost" onclick="StockCount.close()">← กลับสต็อก</button><h2>ประวัติการตรวจนับ</h2><button class="btn btn-outline" onclick="StockCount.openMissing()">ตรวจรายการที่ยังมีในระบบ</button><button class="btn btn-primary" onclick="StockCount.open()">เริ่มรอบนับใหม่</button></div>
      <button type="button" class="sc-report-entry" onclick="StockCountReport.open()">
        <span><b>รายงานเปรียบเทียบสต็อก</b><small>ยอดก่อนนับ · นับจริง · คงเหลือปัจจุบัน</small></span>
        <span>Excel / พิมพ์ ›</span>
      </button>
      <p class="muted">เปิดรอบเพื่อดูหรือแก้ผลนับ ระบบเก็บประวัติการแก้ไขทุกครั้ง</p>
      ${records.length ? records.map(record => {
        const changed = (record.items || []).filter(row => this.latestCorrection(record.id, row.id)).length;
        return `<details class="sc-history" ${this.focusRecordId === String(record.id) ? 'open' : ''}><summary><span><b>${esc(dateLabel(record.date))}</b> · ${record.items?.length || 0} รายการ · ${record.mode === 'apply' ? 'ปรับยอดแล้ว' : 'บันทึกผลนับเท่านั้น'}${changed ? ` · แก้ไขแล้ว ${changed} รายการ` : ''}</span><small>${esc(record.note || '')}</small></summary>
        <div class="sc-history-body">
          <button type="button" class="btn btn-outline sc-history-report" data-record-id="${esc(String(record.id))}" onclick="StockCountReport.open(this.dataset.recordId)">ดูยอดก่อนนับและผลต่างรอบนี้</button>
          <input class="sc-history-search" type="search" placeholder="ค้นชื่อหรือรหัสในรอบนี้" aria-label="ค้นสินค้าในผลนับ ${esc(dateLabel(record.date))}" oninput="StockCount.searchHistory(this)">
          <div class="sc-history-list">${(record.items || []).map(row => {
            const revisions = this.correctionsFor(record.id, row.id), revision = revisions.at(-1), shown = revision?.items?.[0] || row;
            const search = [row.name, row.code].join(' ').toLocaleLowerCase('th').replace(/\s+/g, ' ');
            return `<div class="sc-history-item" data-sc-history-row data-search="${esc(search)}"><div><b>${esc(row.name)}${shown.confirmedMissing ? ' · ยืนยันว่าไม่มีของ' : ''}</b>
              <span>${historyLine(row, shown, 'sealed')}</span>
              <span>${historyLine(row, shown, 'opened')}</span>
              ${revision ? `<small>แก้ไข ${esc(this.correctionWhen(revision))} · ${esc(revision.note)} · ผลเดิม: ${fmtNum(row.counted?.sealed)} ${esc(row.unit)} / ${fmtNum((row.counted?.opened || 0) * (row.contentSize || 1))} ${esc(row.contentUnit || row.unit)} · ${revision.mode === 'apply' ? 'ปรับยอดปัจจุบันแล้ว' : 'ยอดปัจจุบันไม่เปลี่ยน'}</small>` : ''}
              ${revisions.length ? `<details class="sc-revisions"><summary>ดูร่องรอยการแก้ ${revisions.length} ครั้ง</summary><ol>${revisions.map((entry, index) => {
                const before = index ? revisions[index - 1].items?.[0] : row, after = entry.items?.[0] || row;
                return `<li><b>${esc(this.correctionWhen(entry))} · ${esc(entry.by || 'ไม่ระบุผู้แก้')}</b><span>ของเต็ม ${fmtNum(before.counted?.sealed)} → ${fmtNum(after.counted?.sealed)} ${esc(row.unit)} · ของเปิด ${fmtNum((before.counted?.opened || 0) * (row.contentSize || 1))} → ${fmtNum((after.counted?.opened || 0) * (row.contentSize || 1))} ${esc(row.contentUnit || row.unit)}</span><small>${esc(entry.note)} · ${entry.mode === 'apply' ? 'ปรับยอดปัจจุบันแล้ว' : 'แก้เฉพาะประวัติ'}</small></li>`;
              }).join('')}</ol></details>` : ''}</div>
              <button type="button" class="btn btn-outline" data-record-id="${esc(String(record.id))}" data-item-id="${esc(String(row.id))}" onclick="StockCount.openCorrection(this.dataset.recordId,this.dataset.itemId)">แก้ผลนับ</button></div>`;
          }).join('')}</div></div>
        </details>`;
      }).join('') : '<div class="empty">ยังไม่มีประวัติการตรวจนับ</div>'}`;
  },
  correctionHtml(review = false) {
    const c = this.correction;
    if (!c) return '<div class="empty">ไม่พบรายการที่กำลังแก้</div>';
    const source = (S.stockCounts || []).find(record => String(record.id) === c.recordId && !record.correctionOf);
    const original = source?.items?.find(row => String(row.id) === c.itemId);
    if (!original) return '<div class="empty">ไม่พบผลนับเดิม กรุณากลับประวัติ</div>';
    const latest = this.latestCorrection(c.recordId, c.itemId);
    const previous = latest?.items?.[0] || original;
    const p = this.correctionReview;
    return `<div class="sc-top"><button class="btn btn-ghost" onclick="${review ? "StockCount.view='correction';StockCount.correctionReview=null;rerender()" : 'StockCount.history()'}">← ${review ? 'กลับไปแก้จำนวน' : 'กลับประวัติ'}</button><h2>${review ? 'ตรวจคำแก้ไข' : 'แก้ผลนับย้อนหลัง'}</h2></div>
      <p class="muted">${esc(original.name)} · ผลนับวันที่ ${esc(dateLabel(source.date))} · ${source.mode === 'apply' ? 'รอบเดิมปรับยอดแล้ว' : 'รอบเดิมบันทึกผลอย่างเดียว'}</p>
      <div class="sc-correction-original"><b>${latest ? 'ผลนับครั้งแรก' : 'ผลนับเดิม'}</b><span>ของยังไม่เปิด ${fmtNum(original.counted?.sealed)} ${esc(original.unit)} · ของเปิดใช้แล้ว ${fmtNum((original.counted?.opened || 0) * (original.contentSize || 1))} ${esc(original.contentUnit || original.unit)}</span>
        ${latest ? `<small>ผลล่าสุดหลังแก้: ${fmtNum(previous.counted?.sealed)} ${esc(original.unit)} · ของเปิด ${fmtNum((previous.counted?.opened || 0) * (original.contentSize || 1))} ${esc(original.contentUnit || original.unit)}</small>` : ''}</div>
      ${review && p ? `<article class="sc-review-row"><strong>${esc(original.name)}</strong><div><span>ยังไม่เปิด</span><b>${fmtNum(p.previous.counted?.sealed)} → ${fmtNum(p.corrected.counted.sealed)} ${esc(original.unit)}</b></div><div><span>เปิดใช้แล้ว</span><b>${fmtNum((p.previous.counted?.opened || 0) * (original.contentSize || 1))} → ${fmtNum(p.corrected.measured)} ${esc(original.contentUnit || original.unit)}</b></div></article>
        <p class="sc-warning">${p.canApply ? 'ยอดปัจจุบันยังตรงกับผลนับล่าสุดและไม่มียอดจองขัดกัน เลือกบันทึกประวัติอย่างเดียวหรือปรับยอดปัจจุบันด้วยก็ได้' : `ปรับยอดปัจจุบันจากรายการนี้ไม่ได้: ${esc(p.reason)} · คำแก้ไขยังบันทึกไว้ในประวัติได้ แล้วเริ่มรอบนับใหม่เพื่อแก้ยอดจริง`}</p>
        ${p.canApply ? '<label class="sc-confirm"><input id="stockCountCorrectionConfirm" type="checkbox"> ตรวจแล้วว่าไม่มีการรับ เบิก หรือใช้สินค้านี้หลังผลนับหรือคำแก้ไขล่าสุด และต้องการปรับยอดปัจจุบัน</label>' : ''}
        <div class="sc-actions"><button type="button" class="btn btn-outline" onclick="StockCount.saveCorrection('record')">บันทึกคำแก้ไขในประวัติ</button>${p.canApply ? '<button type="button" class="btn btn-primary" onclick="StockCount.saveCorrection(\'apply\')">บันทึกและปรับยอดปัจจุบัน</button>' : ''}</div>` : `
        <div class="sc-fields sc-correction-fields"><label><span>จำนวนที่นับ · ยังไม่เปิด <small>${esc(original.unit)}</small></span><input type="number" min="0" step="1" inputmode="numeric" value="${esc(c.sealed)}" placeholder="ไม่ได้ตรวจ" oninput="StockCount.setCorrection('sealed',this.value)"></label>
          <label><span>จำนวนที่นับ · เปิดใช้แล้ว <small>${esc(original.contentUnit || original.unit)}</small></span><input type="number" min="0" step="any" inputmode="decimal" value="${esc(c.opened)}" placeholder="ไม่ได้ตรวจ" oninput="StockCount.setCorrection('opened',this.value)"></label></div>
        <p class="muted">ช่องว่างหมายถึงไม่ได้ตรวจช่องนั้น · 0 หมายถึงตรวจแล้วไม่มีของ</p>
        <label class="sc-note">เหตุผลที่แก้ผลนับ *<textarea rows="2" placeholder="เช่น จดจำนวนขวดผิดจากใบตรวจนับ" oninput="StockCount.setCorrection('note',this.value)">${esc(c.note)}</textarea></label>
        <p class="sc-warning">ระบบเก็บผลนับเดิมไว้ตรวจย้อนหลัง คำแก้ไขจะเป็นบันทึกใหม่ การปรับยอดสต็อกปัจจุบันจะให้เลือกในขั้นตรวจเมื่อระบบยืนยันว่าปลอดภัย</p>
        <div class="sc-actions"><button type="button" class="btn btn-primary" onclick="StockCount.checkCorrection()">ตรวจคำแก้ไข</button></div>`}`;
  },
  reviewHtml() {
    const p = this.review;
    return `<div class="sc-top"><button class="btn btn-ghost" onclick="StockCount.edit()">← กลับไปแก้จำนวน</button><h2>ตรวจผลนับก่อนบันทึก</h2></div>
      <p class="muted">ตรวจเฉพาะ ${p.rows.length} รายการที่เลือกในรอบนี้ · สินค้าอื่นไม่เปลี่ยนยอด · ต่างจากระบบ ${p.changed} รายการ${p.blocked ? ` · จองตามแผนเกินยอดจริง ${p.blocked} รายการ` : ''}</p>
      ${this.missingHtml()}
      ${p.rows.map(row => `<article class="sc-review-row ${row.blocked ? 'sc-stale' : ''}"><strong>${esc(row.name)}${row.confirmedMissing ? ' · ยืนยันว่าไม่มีของ' : ''}</strong><small>${esc(row.code)}</small>
        <div><span>ของเต็ม</span><b>${fmtNum(row.before.sealed)} → ${fmtNum(row.counted.sealed)} ${esc(row.unit)}</b><em class="${row.countedFields.sealed ? row.delta.sealed < 0 ? 'sc-neg' : '' : 'sc-muted'}">${row.countedFields.sealed ? `${row.delta.sealed > 0 ? '+' : ''}${fmtNum(row.delta.sealed)}` : 'คงเดิม'}</em></div>
        <div><span>ของเปิด</span><b>${fmtNum(row.before.opened * row.contentSize)} → ${fmtNum(row.measured)} ${esc(row.contentUnit)}</b><em class="${row.countedFields.opened ? row.delta.opened < 0 ? 'sc-neg' : '' : 'sc-muted'}">${row.countedFields.opened ? `${row.delta.opened > 0 ? '+' : ''}${fmtNum(row.delta.opened * row.contentSize)}` : 'คงเดิม'}</em></div>
        ${row.blocked ? '<p class="sc-error">ยอดจริงน้อยกว่าจำนวนที่จองตามแผน บันทึกผลนับได้ แต่ยังปรับยอดไม่ได้</p>' : ''}</article>`).join('')}
      <label class="sc-note">หมายเหตุการตรวจนับ *<textarea rows="2" placeholder="เช่น ตรวจนับชั้นยา วันที่..." oninput="StockCount.setNote(this.value)">${esc(this.draft.note || '')}</textarea></label>
      <p class="sc-warning">ปรับยอดจะเปลี่ยนเฉพาะจำนวนสต็อก ไม่เพิ่มต้นทุนแปลงหรือใบเบิก หากซิงก์จำนวนจาก Lark ภายหลัง ยอด Lark อาจทับยอดที่ปรับในเว็บ</p>
      <label class="sc-confirm"><input id="stockCountConfirm" type="checkbox"> ตรวจแล้ว ต้องการปรับยอดคงเหลือตามจำนวนที่นับจริง</label>
      <div class="sc-actions"><button class="btn btn-outline" onclick="StockCount.save('record')">บันทึกผลนับอย่างเดียว</button><button class="btn btn-primary" ${p.blocked ? 'disabled' : ''} onclick="StockCount.save('apply')">บันทึกและปรับยอด</button></div>`;
  },
  render() {
    if (this.view === 'report') return StockCountReport.render();
    if ((['form', 'missing', 'review'].includes(this.view) && this.draft && this.draft.owner !== this.owner()) ||
      (['correction', 'correctionReview'].includes(this.view) && this.correction && this.correction.owner !== this.owner()))
      return '<div class="card"><h2>บัญชีเปลี่ยนแล้ว</h2><p>ปิดหน้าตรวจนับและเปิดใหม่ด้วยบัญชีปัจจุบัน</p><button class="btn btn-outline" onclick="StockCount.close()">กลับสต็อก</button></div>';
    return `<div class="sc-page">${this.message ? `<p id="stockCountMessage" class="sc-error sc-message" role="alert">${esc(this.message)}</p>` : ''}
      ${this.view === 'history' ? this.historyHtml() : this.view === 'correction' ? this.correctionHtml() : this.view === 'correctionReview' ? this.correctionHtml(true) : this.view === 'missing' ? this.missingPageHtml() : this.view === 'review' && this.review ? this.reviewHtml() : `
      <div class="sc-top"><button class="btn btn-ghost" onclick="StockCount.close()">← กลับสต็อก</button><h2>ตรวจนับสต็อกยา</h2><button class="btn btn-ghost" onclick="StockCount.openMissing()">รายการที่ยังมีในระบบ</button><button class="btn btn-ghost" onclick="StockCount.history()">ประวัติ</button></div>
      <p class="muted">นับทีละส่วนได้ เว้นว่างเพื่อคงยอดเดิม ใส่ <b>0</b> เมื่อยืนยันว่าของหมด</p>
      <div class="sc-controls"><label><span>แสดง</span><select onchange="StockCount.setScope(this.value)"><option value="medicine" ${this.scope === 'medicine' ? 'selected' : ''}>ยาและสาร</option><option value="all" ${this.scope === 'all' ? 'selected' : ''}>ทุกสินค้า</option><option value="counted" ${this.scope === 'counted' ? 'selected' : ''}>รายการที่กรอกในรอบนี้</option><option value="uncounted" ${this.scope === 'uncounted'?'selected':''}>ยังไม่นับในรอบนี้</option><option value="difference" ${this.scope === 'difference'?'selected':''}>มีผลต่างในรอบนี้</option></select></label>
        <label><span>ประเภทสาร / หมวด</span><select id="stockCountCategory" onchange="StockCount.setCategory(this.value)" aria-label="กรองประเภทสารหรือหมวดสินค้า">${this.categoryOptionsHtml()}</select></label>
        <div class="sc-search"><input id="stockCountSearch" type="search" placeholder="ค้นชื่อหรือรหัสสินค้า" value="${esc(this.query)}" oninput="StockCount.search(this.value)" aria-label="ค้นสินค้าที่จะนับ"><button id="stockCountClear" type="button" ${this.query ? '' : 'hidden'} onclick="StockCount.query='';document.getElementById('stockCountSearch').value='';StockCount.refreshRows();document.getElementById('stockCountSearch').focus()">ล้าง</button></div></div>
      <div id="stockCountRows">${this.rowsHtml()}</div>
      <div class="sc-footer"><span id="stockCountProgress">${this.progressText()}</span><div><button class="btn btn-ghost" onclick="StockCount.reset()">ล้างร่างรอบนี้</button><button class="btn btn-primary" onclick="StockCount.check()">ตรวจรายการที่นับ</button></div></div>`}</div>`;
  }
};
