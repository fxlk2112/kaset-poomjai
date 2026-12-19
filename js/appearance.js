/* Appearance is device-local UI state. Never reads or writes farm records. */
(function (root) {
  'use strict';
  const themes = ['light', 'dark', 'system', 'auto'];
  const read = (key, fallback) => { try { return root.localStorage.getItem(key) || fallback; } catch (_) { return fallback; } };
  const write = (key, value) => { try { root.localStorage.setItem(key, value); } catch (_) {} };
  const media = query => !!root.matchMedia?.(query).matches;
  const resolve = (mode, systemDark, hour) => mode === 'dark' || (mode === 'system' && systemDark) || (mode === 'auto' && (hour >= 18 || hour < 6));
  let theme = read('farmult-theme', 'system');
  let motion = read('farmult-motion', 'system');
  let textSize = read('farmult-text-size', 'normal');
  if (!themes.includes(theme)) theme = 'system';
  if (!['system', 'calm'].includes(motion)) motion = 'system';
  if (!['normal', 'large'].includes(textSize)) textSize = 'normal';
  const icon = dark => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${dark ? '<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"/>' : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'}</svg>`;
  let returnFocus = null, themeTransition = null;
  const cancelThemeTransition = () => {
    themeTransition?.skipTransition();
    themeTransition = null;
    root.document?.documentElement.removeAttribute('data-theme-changing');
  };
  const api = {
    resolve,
    getTheme: () => theme,
    reduced: () => motion === 'calm' || media('(prefers-reduced-motion: reduce)'),
    scrollBehavior() { return this.reduced() ? 'auto' : 'smooth'; },
    apply() {
      const doc = root.document;
      if (!doc) return theme;
      const dark = resolve(theme, media('(prefers-color-scheme: dark)'), new Date().getHours());
      doc.documentElement.setAttribute('data-appearance', 'farm');
      if (dark) doc.documentElement.setAttribute('data-theme', 'dark');
      else doc.documentElement.removeAttribute('data-theme');
      doc.documentElement.setAttribute('data-motion', this.reduced() ? 'calm' : 'system');
      doc.documentElement.setAttribute('data-text-size', textSize);
      doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#101917' : '#f2f5f3');
      if (this.reduced()) cancelThemeTransition();
      const toggle = doc.getElementById('appearanceToggle') || doc.getElementById('theme');
      if (toggle) {
        toggle.innerHTML = icon(dark);
        toggle.title = toggle.ariaLabel = dark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด';
        toggle.setAttribute('aria-pressed', String(dark));
      }
      doc.querySelectorAll('[data-theme-mode]').forEach(button => {
        const active = button.dataset.themeMode === theme;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      doc.querySelectorAll('[data-appearance-motion]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.appearanceMotion === motion)));
      doc.querySelectorAll('[data-appearance-text]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.appearanceText === textSize)));
      root.dispatchEvent?.(new Event('farmappearancechange'));
      return theme;
    },
    setTheme(value, source) {
      if (!themes.includes(value)) return;
      const doc=root.document, wasDark=doc?.documentElement.getAttribute('data-theme')==='dark';
      const nextDark=resolve(value,media('(prefers-color-scheme: dark)'),new Date().getHours());
      theme=value; write('farmult-theme',value);
      cancelThemeTransition();
      if (!doc?.startViewTransition || this.reduced() || wasDark===nextDark) { this.apply(); return; }
      const button=source?.currentTarget || source || doc.getElementById('appearanceToggle') || doc.getElementById('theme');
      const rect=button?.getBoundingClientRect?.();
      const x=rect?rect.left+rect.width/2:root.innerWidth/2, y=rect?rect.top+rect.height/2:0;
      const radius=Math.hypot(Math.max(x,root.innerWidth-x),Math.max(y,root.innerHeight-y));
      const html=doc.documentElement;
      root.AppMotion?.finish();
      html.setAttribute('data-theme-changing','true');
      let transition;
      try { transition=doc.startViewTransition(()=>this.apply()); }
      catch (_) { html.removeAttribute('data-theme-changing'); this.apply(); return; }
      themeTransition=transition;
      transition.ready.then(()=>{
        if(themeTransition!==transition)return;
        html.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radius}px at ${x}px ${y}px)`]},
          {duration:720,easing:'cubic-bezier(.22,1,.36,1)',pseudoElement:'::view-transition-new(root)'});
      }).catch(()=>{});
      transition.updateCallbackDone?.catch(()=>this.apply());
      transition.finished.catch(()=>{}).finally(()=>{
        if(themeTransition===transition){themeTransition=null;html.removeAttribute('data-theme-changing');}
      });
    },
    toggle(source) { this.setTheme(resolve(theme,media('(prefers-color-scheme: dark)'),new Date().getHours())?'light':'dark',source); },
    setMotion(value) { if (!['system', 'calm'].includes(value)) return; motion = value; write('farmult-motion', value); this.apply(); },
    setTextSize(value) { if (!['normal', 'large'].includes(value)) return; textSize = value; write('farmult-text-size', value); this.apply(); },
    open() {
      const panel = root.document.getElementById('appearancePanel');
      if (!panel || panel.open) return;
      returnFocus = root.document.activeElement;
      panel.showModal(); this.apply();
      panel.querySelector('[data-theme-mode][aria-pressed="true"]')?.focus();
    },
    close() { root.document.getElementById('appearancePanel')?.close(); },
    init() {
      const doc = root.document;
      if (doc.getElementById('appearancePanel') || doc.documentElement.hasAttribute?.('data-appearance-readonly')) return;
      const actions = doc.querySelector('.topbar-actions') || doc.querySelector('body > header .top-actions, body > header .header-actions') || doc.querySelector('body > header');
      if (actions) {
        const button = doc.getElementById('theme') || doc.createElement('button');
        if (!button.id) button.id = 'appearanceToggle';
        button.type = 'button'; button.classList.add('icon-btn', 'appearance-toggle');
        button.onclick = event => api.toggle(event);
        if (!button.isConnected) actions.insertBefore(button, doc.getElementById('profileBtn') || null);
        if (!doc.getElementById('profileBtn')) {
          const settings = doc.createElement('button'); settings.type = 'button'; settings.className = 'appearance-settings-link';
          settings.textContent = 'การแสดงผล'; settings.onclick = () => api.open(); actions.append(settings);
        }
      }
      const panel = doc.createElement('dialog'); panel.id = 'appearancePanel'; panel.className = 'appearance-panel';
      panel.setAttribute('aria-labelledby', 'appearanceTitle');
      panel.innerHTML = `<header><h2 id="appearanceTitle">การแสดงผล</h2><button type="button" aria-label="ปิดการแสดงผล" onclick="AppAppearance.close()">×</button></header>
        <fieldset><legend>โหมดสี</legend><div class="appearance-options">${[['light','สว่าง'],['dark','มืด'],['system','ตามระบบ'],['auto','ตามเวลา']].map(([value,label])=>`<button type="button" data-theme-mode="${value}" onclick="AppAppearance.setTheme('${value}',this)">${label}</button>`).join('')}</div><p>ตามเวลา: โหมดมืดช่วง 18:00–06:00 ตามเวลาเครื่อง</p></fieldset>
        <fieldset><legend>การเคลื่อนไหว</legend><div class="appearance-options"><button type="button" data-appearance-motion="system" onclick="AppAppearance.setMotion('system')">ตามระบบ</button><button type="button" data-appearance-motion="calm" onclick="AppAppearance.setMotion('calm')">ลดการเคลื่อนไหว</button></div><p>เคารพการตั้งค่าลดการเคลื่อนไหวของเครื่องเสมอ</p></fieldset>
        <fieldset><legend>ขนาดตัวอักษร</legend><div class="appearance-options"><button type="button" data-appearance-text="normal" onclick="AppAppearance.setTextSize('normal')">ปกติ</button><button type="button" data-appearance-text="large" onclick="AppAppearance.setTextSize('large')">ใหญ่</button></div></fieldset><p class="appearance-note">จดจำการตั้งค่าบนเครื่องนี้</p>`;
      panel.addEventListener('click', e => { if (e.target === panel) { const r=panel.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) panel.close(); } });
      panel.addEventListener('close', () => { if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true}); });
      doc.body.append(panel);
      root.addEventListener('farmappearancechange', () => { if(typeof root.drawCharts === 'function') root.drawCharts(); });
      this.apply();
    }
  };
  root.AppAppearance = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;
  api.apply(); // Before CSS: no light flash, including the existing timed mode.
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', () => api.init(), {once:true});
  else api.init();
  for (const query of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']) root.matchMedia?.(query).addEventListener?.('change', () => api.apply());
  root.addEventListener('storage', e => { if (['farmult-theme','farmult-motion','farmult-text-size'].includes(e.key)) { theme=read('farmult-theme','system'); motion=read('farmult-motion','system'); textSize=read('farmult-text-size','normal'); api.apply(); } });
  root.setInterval(() => { if (theme === 'auto') api.apply(); }, 60000);
})(typeof window !== 'undefined' ? window : globalThis);
