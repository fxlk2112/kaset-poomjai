(() => {
const DATE_INPUT = 'input[type="date"]';
const DAY_MS = 86_400_000;
const MONTH_TITLE = new Intl.DateTimeFormat('th-TH', { month:'long', year:'numeric', timeZone:'UTC' });
const FULL_DATE = new Intl.DateTimeFormat('th-TH', { dateStyle:'full', timeZone:'UTC' });
const TODAY = new Intl.DateTimeFormat('en-CA', { year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Bangkok' });
const WEEKS = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];

function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = new Date(value + 'T00:00:00Z');
  return isoDay(date) === value ? date : null;
}

function isoDay(date) {
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

function monthStart(date) {
  const month = new Date(date);
  month.setUTCDate(1);
  return month;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

// Preserve the day number when possible, without jumping past shorter months.
function shiftDateMonth(date, months) {
  const next = monthStart(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  const last = new Date(next);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  next.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()));
  return next;
}

function calendarDates(date) {
  const first = monthStart(date);
  const weekday = (first.getUTCDay() + 6) % 7;
  const last = shiftDateMonth(first, 1);
  last.setUTCDate(0);
  const count = Math.ceil((weekday + last.getUTCDate()) / 7) * 7;
  return Array.from({length:count}, (_, index) => {
    const day = index - weekday + 1;
    return day > 0 && day <= last.getUTCDate() ? isoDay(addDays(first, day - 1)) : '';
  });
}

function activeInput(input) {
  return input?.matches?.(DATE_INPUT) && !input.matches(':disabled,[readonly]');
}

function install() {
  const panel = document.createElement('div');
  if (typeof panel.showPopover !== 'function') {
    document.addEventListener('click', event => {
      const input = event.target;
      if (!activeInput(input) || typeof input.showPicker !== 'function') return;
      try { input.showPicker(); } catch (_) { /* Native indicator remains available. */ }
    });
    return;
  }
  document.documentElement.classList.add('farm-date-enhanced');
  panel.id = 'farmDatePicker';
  panel.className = 'farm-date-picker';
  panel.setAttribute('popover', 'manual');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'เลือกวันที่');
  panel.innerHTML = `
    <div class="fdp-header">
      <button type="button" class="fdp-arrow" data-date-action="prev" aria-label="เดือนก่อนหน้า">‹</button>
      <h2 class="fdp-month" aria-live="polite"></h2>
      <button type="button" class="fdp-arrow" data-date-action="next" aria-label="เดือนถัดไป">›</button>
    </div>
    <table class="fdp-grid" aria-label="วันในเดือน">
      <thead><tr>${WEEKS.map(day => '<th scope="col">' + day + '</th>').join('')}</tr></thead>
      <tbody></tbody>
    </table>
    <div class="fdp-footer">
      <button type="button" data-date-action="today">วันนี้</button>
      <button type="button" data-date-action="clear">ล้างวันที่</button>
      <button type="button" data-date-action="close">ปิด</button>
    </div>`;
  const tbody = panel.querySelector('tbody');
  const title = panel.querySelector('.fdp-month');
  const action = name => panel.querySelector('[data-date-action="' + name + '"]');
  const observer = new MutationObserver(() => {
    if (source && !source.isConnected) close();
  });
  let source = null;
  let currentDay = null;
  let today = '';

  function focusDate() {
    const button = tbody.querySelector('[tabindex="0"]') || action('close');
    button.focus({preventScroll:true});
  }

  function validProbe() {
    // Keep the input's original value attribute: it can be the HTML step base.
    return source.cloneNode(false);
  }

  function available(value, probe) {
    probe.value = value;
    return probe.value === value && probe.validity.valid;
  }

  function monthAllowed(month) {
    const year = month.getUTCFullYear();
    if (year < 1 || year > 9999) return false;
    const first = monthStart(month);
    const last = shiftDateMonth(first, 1);
    last.setUTCDate(0);
    const min = parseDay(source.min), max = parseDay(source.max);
    return (!min || last >= min) && (!max || first <= max);
  }

  function renderDays() {
    title.textContent = MONTH_TITLE.format(currentDay);
    action('prev').disabled = !monthAllowed(shiftDateMonth(currentDay,-1));
    action('next').disabled = !monthAllowed(shiftDateMonth(currentDay,1));
    action('clear').hidden = source.required || !source.value;
    const probe = validProbe();
    action('today').disabled = !available(today, probe);
    const dates = calendarDates(currentDay);
    const focused = isoDay(currentDay);
    const rows = [];
    for (let i = 0; i < dates.length; i += 7) {
      const row = document.createElement('tr');
      for (const value of dates.slice(i, i + 7)) {
        const cell = row.insertCell();
        if (!value) continue;
        const date = parseDay(value);
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.dateValue = value;
        button.textContent = String(date.getUTCDate());
        button.tabIndex = value === focused ? 0 : -1;
        button.setAttribute('aria-label', FULL_DATE.format(date));
        button.setAttribute('aria-pressed', String(value === source.value));
        if (value === today) button.setAttribute('aria-current', 'date');
        if (!available(value, probe)) button.setAttribute('aria-disabled', 'true');
        cell.append(button);
      }
      rows.push(row);
    }
    tbody.replaceChildren(...rows);
  }

  function position() {
    if (!source) return;
    if (!source.isConnected || !source.getClientRects().length || !activeInput(source)) {
      close();
      return;
    }
    const anchor = source.getBoundingClientRect();
    const viewport = window.visualViewport;
    const gap = 8;
    const left = (viewport?.offsetLeft || 0) + gap;
    const top = (viewport?.offsetTop || 0) + gap;
    const width = (viewport?.width || document.documentElement.clientWidth) - 2 * gap;
    const height = (viewport?.height || document.documentElement.clientHeight) - 2 * gap;
    const bottom = top + height;
    if (anchor.bottom <= top - gap || anchor.top >= bottom + gap || anchor.right <= left - gap || anchor.left >= left + width + gap) {
      close();
      return;
    }
    panel.style.maxWidth = Math.max(0, width) + 'px';
    panel.style.maxHeight = Math.max(0, height) + 'px';
    const rect = panel.getBoundingClientRect();
    const below = anchor.bottom + gap, above = anchor.top - gap - rect.height;
    const ideal = below + rect.height > bottom && anchor.top - top > bottom - anchor.bottom ? above : below;
    panel.style.left = Math.max(left, Math.min(anchor.left, left + width - rect.width)) + 'px';
    panel.style.top = Math.max(top, Math.min(ideal, bottom - rect.height)) + 'px';
  }

  function close(returnFocus = false) {
    if (!source) return;
    const input = source;
    source = null;
    observer.disconnect();
    panel.hidePopover();
    panel.remove();
    input.removeAttribute('data-date-open');
    input.removeAttribute('aria-controls');
    if (returnFocus && input.isConnected) input.focus({preventScroll:true});
  }

  function open(input) {
    if (source === input) { close(true); return; }
    close();
    source = input;
    today = TODAY.format(new Date());
    currentDay = parseDay(input.value) || parseDay(today);
    const min = parseDay(input.min), max = parseDay(input.max);
    if (min && currentDay < min) currentDay = min;
    if (max && currentDay > max) currentDay = max;
    renderDays();
    // Stay inside native or app dialogs so their focus and accessibility ownership holds.
    (input.closest('dialog[open], .modal[role="dialog"]') || document.body).append(panel);
    input.setAttribute('data-date-open', '');
    input.setAttribute('aria-controls', panel.id);
    panel.showPopover();
    position();
    if (!source) return;
    focusDate();
    observer.observe(document.body, {childList:true, subtree:true});
  }

  function choose(value) {
    if (!activeInput(source)) return;
    if (value ? !available(value, validProbe()) : source.required) return;
    const input = source;
    const changed = input.value !== value;
    input.value = value;
    close(true);
    if (changed) {
      // The original field remains responsible for form submission, drafts and filters.
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.dispatchEvent(new Event('change', {bubbles:true}));
    }
  }

  function move(date, focus) {
    if (!monthAllowed(date)) return false;
    currentDay = date;
    renderDays();
    position();
    if (focus) focusDate();
    return true;
  }

  panel.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!source || !button) return;
    const {dateValue, dateAction} = button.dataset;
    if (dateValue) choose(dateValue);
    else if (dateAction === 'today') choose(today);
    else if (dateAction === 'clear') choose('');
    else if (dateAction === 'close') close(true);
    else if (dateAction === 'prev' || dateAction === 'next') {
      move(shiftDateMonth(currentDay, dateAction === 'prev' ? -1 : 1), false);
      if (button.disabled) focusDate();
    }
  });

  document.addEventListener('pointerdown', event => {
    if (source && event.target !== source && !panel.contains(event.target)) close();
    // Avoid the native date UI opening during pointer activation on touch browsers.
    if (activeInput(event.target)) event.preventDefault();
  }, true);
  document.addEventListener('click', event => {
    if (!activeInput(event.target)) return;
    event.preventDefault();
    open(event.target);
  }, true);
  document.addEventListener('keydown', event => {
    if (!source) {
      if (activeInput(event.target) && (['Enter', ' ', 'F4'].includes(event.key) || (event.altKey && event.key === 'ArrowDown'))) {
        event.preventDefault();
        event.stopPropagation();
        open(event.target);
      }
      return;
    }
    if (!panel.contains(event.target)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      const buttons = [...panel.querySelectorAll('button:not([disabled]):not([hidden])')].filter(button => button.tabIndex === 0);
      const current = buttons.indexOf(document.activeElement);
      const offset = event.shiftKey ? -1 : 1;
      buttons[(current + offset + buttons.length) % buttons.length]?.focus({preventScroll:true});
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!event.target.dataset.dateValue) return;
    const offsets = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 };
    const weekday = (currentDay.getUTCDay() + 6) % 7;
    let date;
    if (Object.hasOwn(offsets, event.key)) date = addDays(currentDay, offsets[event.key]);
    else if (event.key === 'Home') date = addDays(currentDay, -weekday);
    else if (event.key === 'End') date = addDays(currentDay, 6 - weekday);
    else if (event.key === 'PageUp' || event.key === 'PageDown') date = shiftDateMonth(currentDay, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
    else return;
    event.preventDefault();
    move(date, true);
  }, true);
  panel.addEventListener('focusin', event => {
    const value = event.target.dataset.dateValue;
    if (!value) return;
    currentDay = parseDay(value);
    tbody.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
    event.target.tabIndex = 0;
  });
  document.addEventListener('scroll', position, true);
  window.addEventListener('resize', position);
  window.visualViewport?.addEventListener('resize', position);
  window.visualViewport?.addEventListener('scroll', position);
}

if (typeof module === 'object' && module.exports) module.exports = { calendarDates, shiftDateMonth };
if (typeof document !== 'undefined') install();
})();
