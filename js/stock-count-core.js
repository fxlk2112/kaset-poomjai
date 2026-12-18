/* Stocktaking is an inventory reconciliation, not a farm expense or a stock issue. */
const StockCountCore = (() => {
  const round = n => Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;
  const current = item => ({sealed: Number(item.qty) || 0, opened: Number(item.openQty) || 0, size: String(item.size || '')});
  const same = (a, b) => a && b && round(a.sealed) === round(b.sealed) && round(a.opened) === round(b.opened) && a.size === b.size;
  const sizeOf = item => {
    const match = String(item.size || '').trim().match(/^([\d.,]+)\s*(\S.*)$/);
    const amount = match ? Number(match[1].replace(/,/g, '')) : 0;
    return amount > 0 ? {amount, unit: match[2].trim().replace(/\.+$/, '')} : null;
  };
  const snapshot = state => Object.fromEntries((state.stock || []).map(item => [String(item.id), current(item)]));
  const readAmount = (raw, integer) => {
    const s = String(raw ?? '').trim();
    if (!/^(?:\d+)(?:\.\d+)?$/.test(s)) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0 || n > 1e9 || (integer && !Number.isInteger(n))) return null;
    return n;
  };
  function plan(state, draft) {
    const rows = [], errors = [];
    const byId = new Map((state.stock || []).map(item => [String(item.id), item]));
    for (const [id, values] of Object.entries(draft.entries || {})) {
      const sealedRaw = String(values?.sealed ?? '').trim(), openedRaw = String(values?.opened ?? '').trim();
      if (!sealedRaw && !openedRaw) continue;
      const item = byId.get(id), before = draft.snapshot?.[id];
      if (!item || !same(before, current(item))) { errors.push({id, text: 'ยอดในระบบเปลี่ยนแล้ว กรุณาเริ่มนับใหม่'}); continue; }
      if (!sealedRaw || !openedRaw) {
        const field = !sealedRaw ? 'sealed' : 'opened';
        const label = field === 'sealed' ? 'ของยังไม่เปิด' : 'ของเปิดใช้แล้ว';
        errors.push({id, field, text: (item.name || 'สินค้า') + ': ยังไม่กรอก' + label + ' หากไม่มีให้ใส่ 0'});
        continue;
      }
      const sealed = readAmount(sealedRaw, true), measured = readAmount(openedRaw, false);
      if (sealed === null) {
        errors.push({id, field: 'sealed', text: (item.name || 'สินค้า') + ': จำนวนของยังไม่เปิดต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป'});
        continue;
      }
      if (measured === null) {
        errors.push({id, field: 'opened', text: (item.name || 'สินค้า') + ': จำนวนของเปิดใช้แล้วต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'});
        continue;
      }
      const size = sizeOf(item);
      const opened = round(size ? measured / size.amount : measured);
      if (Math.abs((size ? opened * size.amount : opened) - measured) > 1e-8) {
        errors.push({id, text: 'จำนวนของเปิดละเอียดเกินกว่าระบบจะบันทึกได้ (4 ตำแหน่งของหน่วยบรรจุ)'}); continue;
      }
      const reserved = typeof stockReservationBreakdown === 'function'
        ? stockReservationBreakdown(state, item.id) : {package: 0, open: 0, tracked: 0, content: 0};
      const packageNeed = Number(reserved.package) || 0, openNeed = Number(reserved.open) || 0;
      const flexibleNeed = (Number(reserved.tracked) || 0) + (Number(reserved.content) || 0);
      const blocked = sealed < packageNeed || opened + .00005 < openNeed ||
        sealed + opened + .00005 < packageNeed + openNeed + flexibleNeed;
      rows.push({id, name: item.name || 'ไม่ระบุชื่อ', code: item.code || '', unit: item.unit || 'หน่วย', size: item.size || '',
        contentUnit: size?.unit || item.unit || 'หน่วย', contentSize: size?.amount || 1,
        before: {...before}, counted: {sealed, opened}, measured,
        delta: {sealed: round(sealed - before.sealed), opened: round(opened - before.opened)},
        valueDelta: round((sealed + opened - before.sealed - before.opened) * (Number(item.avgCost) || 0)),
        avgCost: Number(item.avgCost) || 0, blocked});
    }
    if (!rows.length && !errors.length) errors.push({id: '', text: 'กรอกจำนวนที่นับได้อย่างน้อย 1 รายการ'});
    return {rows, errors, changed: rows.filter(row => row.delta.sealed || row.delta.opened).length,
      blocked: rows.filter(row => row.blocked).length};
  }
  function commit(state, draft, meta) {
    const review = plan(state, draft);
    if (review.errors.length) throw Error(review.errors[0].text);
    if (meta.mode === 'apply' && review.blocked) throw Error('ยอดที่นับได้น้อยกว่าจำนวนที่จองตามแผน กรุณาตรวจงานที่จองก่อนปรับยอด');
    const note = String(meta.note || '').trim();
    if (!note) throw Error('ระบุหมายเหตุการตรวจนับ');
    if (!['record', 'apply'].includes(meta.mode)) throw Error('เลือกวิธีบันทึกผลนับ');
    const staged = {...state, stock: (state.stock || []).map(item => ({...item})), stockCounts: [...(state.stockCounts || [])]};
    const record = {id: meta.id, date: meta.date, createdAt: meta.createdAt, by: meta.by || '', note,
      mode: meta.mode, items: review.rows.map(row => ({...row, before: {...row.before}, counted: {...row.counted}, delta: {...row.delta}}))};
    if (meta.mode === 'apply') for (const row of review.rows) {
      const item = staged.stock.find(x => String(x.id) === row.id);
      item.qty = row.counted.sealed;
      item.openQty = row.counted.opened;
    }
    staged.stockCounts.push(record);
    return {staged, record, review};
  }
  function protectImportedQty(state, products, importPlan) {
    const protectedIds = new Set((state.stockCounts || []).filter(record => record.mode === 'apply')
      .flatMap(record => (record.items || []).map(row => String(row.id))));
    const protectedOrders = new Set((importPlan.rows || [])
      .filter(row => row.old && protectedIds.has(String(row.old.id))).map(row => row.order));
    return products.map((product, order) => {
      if (!protectedOrders.has(order)) return product;
      const withoutQty = {...product};
      delete withoutQty.qty;
      return withoutQty;
    });
  }
  return {snapshot, plan, commit, sizeOf, protectImportedQty};
})();
