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
      const countedFields = {sealed: Boolean(sealedRaw), opened: Boolean(openedRaw)};
      const size = sizeOf(item);
      const sealed = sealedRaw ? readAmount(sealedRaw, true) : before.sealed;
      const measured = openedRaw ? readAmount(openedRaw, false) : before.opened * (size?.amount || 1);
      if (sealed === null) {
        errors.push({id, field: 'sealed', text: (item.name || 'สินค้า') + ': จำนวนของยังไม่เปิดต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป'});
        continue;
      }
      if (measured === null) {
        errors.push({id, field: 'opened', text: (item.name || 'สินค้า') + ': จำนวนของเปิดใช้แล้วต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'});
        continue;
      }
      const opened = openedRaw ? round(size ? measured / size.amount : measured) : before.opened;
      if (openedRaw && Math.abs((size ? opened * size.amount : opened) - measured) > 1e-8) {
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
        before: {...before}, counted: {sealed, opened}, countedFields, measured,
        confirmedMissing: values?.confirmedMissing === true && sealedRaw === '0' && openedRaw === '0',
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
      if (row.countedFields.sealed) item.qty = row.counted.sealed;
      if (row.countedFields.opened) item.openQty = row.counted.opened;
    }
    staged.stockCounts.push(record);
    return {staged, record, review};
  }
  function correctionPlan(state, recordId, itemId, fields, expectedRevisionId = null) {
    const source = (state.stockCounts || []).find(record => String(record.id) === String(recordId) && !record.correctionOf);
    const original = source?.items?.find(row => String(row.id) === String(itemId));
    if (!source || !original) throw Error('ไม่พบผลนับเดิม กรุณาโหลดประวัติอีกครั้ง');
    const revisions = (state.stockCounts || []).filter(record =>
      String(record.correctionOf?.recordId) === String(recordId) && String(record.correctionOf?.itemId) === String(itemId));
    const latest = revisions.at(-1) || null;
    if (String(latest?.id || '') !== String(expectedRevisionId || '')) throw Error('ผลนับนี้มีการแก้ไขใหม่แล้ว กรุณาเปิดประวัติอีกครั้ง');
    const previous = latest?.items?.[0] || original;
    const sealedRaw = String(fields?.sealed ?? '').trim(), openedRaw = String(fields?.opened ?? '').trim();
    if (!sealedRaw && !openedRaw) throw Error('กรอกผลนับอย่างน้อยหนึ่งช่อง');
    const sealed = sealedRaw ? readAmount(sealedRaw, true) : Number(original.before?.sealed) || 0;
    const measured = openedRaw ? readAmount(openedRaw, false) :
      (Number(original.before?.opened) || 0) * (Number(original.contentSize) || 1);
    if (sealed === null) throw Error('จำนวนของยังไม่เปิดต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
    if (measured === null) throw Error('จำนวนของเปิดใช้แล้วต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป');
    const size = Number(original.contentSize) || 1;
    const opened = round(measured / size);
    if (openedRaw && Math.abs(opened * size - measured) > 1e-8) throw Error('จำนวนของเปิดละเอียดเกินกว่าระบบจะบันทึกได้');
    const countedFields = {sealed: Boolean(sealedRaw), opened: Boolean(openedRaw)};
    if (sealed === Number(previous.counted?.sealed) && opened === Number(previous.counted?.opened) &&
      countedFields.sealed === (previous.countedFields?.sealed !== false) &&
      countedFields.opened === (previous.countedFields?.opened !== false)) throw Error('ยังไม่มีจำนวนที่เปลี่ยนจากผลนับล่าสุด');
    const corrected = {...previous, before: {...original.before}, counted: {sealed, opened}, countedFields,
      measured, confirmedMissing: false,
      delta: {sealed: round(sealed - (Number(original.before?.sealed) || 0)),
        opened: round(opened - (Number(original.before?.opened) || 0))},
      valueDelta: round((sealed + opened - (Number(original.before?.sealed) || 0) -
        (Number(original.before?.opened) || 0)) * (Number(original.avgCost) || 0))};
    const item = (state.stock || []).find(product => String(product.id) === String(itemId));
    const lastApplied = (state.stockCounts || []).filter(record => record.mode === 'apply' &&
      record.items?.some(row => String(row.id) === String(itemId))).at(-1);
    const appliedBase = latest || source;
    const stockMatches = item && same(current(item), {
      sealed: Number(previous.counted?.sealed) || 0,
      opened: Number(previous.counted?.opened) || 0,
      size: String(original.size || '')
    });
    const reserved = item && typeof stockReservationBreakdown === 'function'
      ? stockReservationBreakdown(state, itemId) : {package: 0, open: 0, tracked: 0, content: 0};
    const packageNeed = Number(reserved.package) || 0, openNeed = Number(reserved.open) || 0;
    const flexibleNeed = (Number(reserved.tracked) || 0) + (Number(reserved.content) || 0);
    const reservationBlocked = sealed < packageNeed || opened + .00005 < openNeed ||
      sealed + opened + .00005 < packageNeed + openNeed + flexibleNeed;
    const canApply = source.mode === 'apply' && appliedBase.mode === 'apply' &&
      lastApplied?.id === appliedBase.id && Boolean(stockMatches) && !reservationBlocked;
    return {source, original, previous, latest, corrected, canApply,
      reason: reservationBlocked ? 'จำนวนที่แก้ต่ำกว่ายอดจองตามแผน' :
        !item ? 'ไม่พบสินค้านี้ในคลังปัจจุบัน' :
        source.mode !== 'apply' ? 'รอบเดิมบันทึกผลนับอย่างเดียว' :
        lastApplied?.id !== appliedBase.id ? 'มีการปรับยอดจากผลนับรอบอื่นภายหลัง' :
        !stockMatches ? 'ยอดปัจจุบันเปลี่ยนไปจากผลนับล่าสุดแล้ว' : ''};
  }
  function correct(state, recordId, itemId, fields, meta) {
    const plan = correctionPlan(state, recordId, itemId, fields, meta.expectedRevisionId);
    if (!['record', 'apply'].includes(meta.mode)) throw Error('เลือกวิธีบันทึกคำแก้ไข');
    if (meta.mode === 'apply' && !plan.canApply) throw Error(plan.reason || 'ไม่สามารถปรับยอดปัจจุบันจากผลนับย้อนหลัง');
    const note = String(meta.note || '').trim();
    if (!note) throw Error('ระบุเหตุผลที่แก้ผลนับ');
    if ((state.stockCounts || []).some(record => String(record.id) === String(meta.id))) throw Error('รหัสคำแก้ไขซ้ำ กรุณาลองอีกครั้ง');
    const staged = {...state, stock: (state.stock || []).map(item => ({...item})), stockCounts: [...(state.stockCounts || [])]};
    const record = {id: meta.id, date: meta.date, createdAt: meta.createdAt, by: meta.by || '', note,
      mode: meta.mode, correctionOf: {recordId: plan.source.id, itemId: plan.original.id,
        previousRevisionId: plan.latest?.id || null}, items: [plan.corrected]};
    if (meta.mode === 'apply') {
      const item = staged.stock.find(product => String(product.id) === String(itemId));
      item.qty = plan.corrected.counted.sealed;
      item.openQty = plan.corrected.counted.opened;
    }
    staged.stockCounts.push(record);
    return {staged, record, plan};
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
  return {snapshot, plan, commit, correctionPlan, correct, sizeOf, protectImportedQty};
})();
