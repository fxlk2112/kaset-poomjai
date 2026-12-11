/* Read-only presentation windows. Totals and saves must use the original collection. */
(function(root) {
  'use strict';
  const states = new Map();
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const api = {
    window(key, items, options = {}) {
      const signature = String(options.signature || '');
      let state = states.get(key);
      if (!state || state.signature !== signature) state = {page:0,size:state?.size || 25,limit:25,signature};
      state.mode = options.mode || 'pages'; state.refresh = options.refresh; state.anchor = options.anchor;
      state.total = items.length;
      state.page = Math.min(state.page, Math.max(0, Math.ceil(items.length / state.size) - 1));
      states.set(key, state);
      const start = state.mode === 'more' ? 0 : state.page * state.size;
      const end = Math.min(items.length, state.mode === 'more' ? state.limit : start + state.size);
      return {items:items.slice(start,end),start,end,total:items.length,key,state};
    },
    html(view) {
      const {state:s,key,total,start,end} = view;
      if (!total) return '';
      const attr = escape(key), action = verb => `FarmList.change(this.dataset.listKey,'${verb}')`;
      const count = `<span class="list-range" role="status">แสดง ${start+1}–${end} จาก ${total} รายการ</span>`;
      if (s.mode === 'more') return `<div class="list-navigation list-load-more" data-list-nav="${attr}">${count}${end<total?`<button class="btn btn-outline" data-list-key="${attr}" onclick="${action('more')}">โหลดเพิ่ม ${Math.min(25,total-end)} รายการ</button>`:'<span class="list-end">ครบแล้ว</span>'}</div>`;
      if (total <= 25 && s.size === 25) return `<div class="list-navigation" data-list-nav="${attr}">${count}</div>`;
      return `<nav class="list-navigation" aria-label="แบ่งหน้ารายการ" data-list-nav="${attr}">${count}<label>ต่อหน้า <select aria-label="จำนวนรายการต่อหน้า" data-list-key="${attr}" onchange="FarmList.resize(this.dataset.listKey,this.value)">${[25,50].map(n=>`<option ${n===s.size?'selected':''}>${n}</option>`).join('')}</select></label><div class="list-page-buttons"><button class="btn btn-outline" data-list-key="${attr}" onclick="${action('prev')}" ${start===0?'disabled':''}>ก่อนหน้า</button><span>หน้า ${s.page+1} / ${Math.max(1,Math.ceil(total/s.size))}</span><button class="btn btn-outline" data-list-key="${attr}" onclick="${action('next')}" ${end===total?'disabled':''}>ถัดไป</button></div></nav>`;
    },
    change(key, action) {
      const s = states.get(key); if (!s) return;
      if (action === 'more') s.limit += 25;
      else s.page = Math.max(0,Math.min(Math.max(0,Math.ceil(s.total/s.size)-1),s.page+(action==='next'?1:-1)));
      this.refresh(key, action === 'more');
    },
    resize(key,value) { const s=states.get(key),size=Number(value); if(!s||![25,50].includes(size))return;s.size=size;s.page=0;this.refresh(key,false); },
    refresh(key, more) {
      const s=states.get(key); if(!s)return;
      const y=root.scrollY || 0;
      const view=root.document?.getElementById('view'), vy=view?.scrollTop || 0;
      if (s.refresh) s.refresh(); else if (typeof rerender==='function') rerender();
      root.requestAnimationFrame?.(()=>{
        if(more){root.scrollTo({top:y,behavior:'instant'});if(view)view.scrollTop=vy;}
        else if(s.anchor) root.document.querySelector(s.anchor)?.scrollIntoView({block:'start',behavior:root.AppAppearance?.scrollBehavior() || 'auto'});
        const nav=[...root.document.querySelectorAll('[data-list-nav]')].find(el=>el.dataset.listNav===key);
        if(more){const target=nav?.querySelector('button') || nav?.querySelector('[role=status]');target?.setAttribute('tabindex','-1');target?.focus({preventScroll:true});}
      });
    },
    clear() { states.clear(); }
  };
  root.FarmList = api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
