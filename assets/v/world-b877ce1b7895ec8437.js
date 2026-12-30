(() => {
  if (window.top === window.self) return;
  let w = window;
  try {
    while (w !== w.parent) {
      if (w.parent.location.origin !== location.origin) throw new Error();
      w = w.parent;
    }
  } catch {
    document.documentElement.inert = true;
    document.documentElement.hidden = true;
  }
})();
(() => {
  'use strict';
  const lang = document.querySelector('.w-lang');
  if (lang) {
    const close = evt => { if (!lang.contains(evt.target)) lang.open = false; };
    document.addEventListener('click',close);
    document.addEventListener('focusin',close);
    lang.addEventListener('keydown',evt => {
      if (evt.key === 'Escape' && lang.open) {
        evt.preventDefault();
        lang.open = false;
        lang.querySelector('summary').focus();
      }
    });
  }
  const extra = document.querySelector('.w-extra');
  function reveal() {
    if (!extra) return;
    const id = location.hash.split('?')[0];
    if (id === '#academy' || id === '#explore' || id === '#answer') {
      extra.open = true;
      document.getElementById(id.substring(1))?.scrollIntoView({block:'start'});
    }
  }
  reveal();
  window.addEventListener('hashchange',reveal);
  const filter = document.getElementById('w-filter');
  if (filter) {
    const pane = filter.closest('.w-filter'), status = pane.querySelector('[role=status]');
    const groups = Array.from(document.querySelectorAll('.w-groups section'));
    const normal = v => v.normalize('NFKD').replace(/[\u064b-\u065f\u0640]/g,'').replace(/ى/g,'ي').toLowerCase().trim();
    const filterItems = () => {
      let total = 0;
      const words = normal(filter.value).split(/\s+/);
      groups.forEach(group => {
        const label = group.querySelector('h2').textContent;
        let count = 0;
        for (const item of group.querySelectorAll('li')) {
          const a = item.querySelector('a');
          const text=normal(label+' '+a.textContent+' '+a.pathname.replaceAll('-',' '));
          item.hidden = !words.every(w => text.includes(w));
          if (!item.hidden) count++;
        }
        const rest = group.querySelector('details');
        if (rest) {
          const active = !!filter.value.trim();
          if(active && !rest.hasAttribute('data-was-open')) rest.dataset.wasOpen = rest.open ? 'yes' : 'no';
          rest.hidden = !rest.querySelector('li:not([hidden])');
          if(active) rest.open = !rest.hidden;
          else if(rest.hasAttribute('data-was-open')){
            rest.open = rest.dataset.wasOpen === 'yes';
            delete rest.dataset.wasOpen;
          }
        }
        group.hidden = !count;
        total += count;
      });
      document.querySelector('.w-groups').classList.toggle('filtering', !!filter.value.trim());
      status.textContent = !filter.value ? '' : total ? status.dataset.count+' · '+total.toLocaleString(document.documentElement.lang) : status.dataset.zero;
    };
    pane.hidden = false;
    filter.addEventListener('input',filterItems);
    filter.addEventListener('keydown',e=>{if(e.key==='Escape'){filter.value='';filterItems();}});
    filterItems();
  }
})();

(() => {
  const detail = document.querySelector('.ds-advanced');
  if (!detail) return;
  function revealComparison() {
    const key=location.hash.slice(1);
    const target=key && document.getElementById(key);
    if(target && detail.contains(target)) {
      detail.open=true;
      target.scrollIntoView({block:'start'});
    }
  }
  revealComparison();
  window.addEventListener('hashchange',revealComparison);
})();

/* Keep keyboard selections in the reading area when a browser scrolls only
 * the first line of a card into view. Leave pointer and scripted moves alone. */
(() => {
  'use strict';
  let steering = false;
  const release = () => { steering = false; };
  document.addEventListener('keydown', event => {
    steering = event.key === 'Tab' ||
      (event.target.matches?.('input[type=radio]') && event.key.startsWith('Arrow'));
  }, true);
  document.addEventListener('keyup', release, true);
  document.addEventListener('pointerdown', release, true);
  window.addEventListener('blur', release);
  document.addEventListener('focusin', event => {
    const node = event.target;
    // A browser may show just a sliver of the next language while tabbing.
    // Keep the selection visible without moving a sticky header's page.
    if (steering && node.matches('header .w-lang[open] a[href]')) {
      requestAnimationFrame(() => {
        if (document.activeElement !== node || !node.matches(':focus-visible')) return;
        const panel = node.parentElement;
        const frame = panel.getBoundingClientRect();
        const link = node.getBoundingClientRect();
        const low = Math.min(frame.bottom, document.documentElement.clientHeight) - 6;
        const high = Math.max(frame.top, 0) + 6;
        if (!link.height || (link.top >= high && link.bottom <= low)) return;
        if (getComputedStyle(panel).position === 'static') {
          node.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
        } else {
          const dy = link.top < high || link.height > low - high ? link.top - high : link.bottom - low;
          panel.scrollBy({top:dy, behavior:'instant'});
        }
      });
      return;
    }
    if (!steering || !node.closest('main,footer') || node.closest('dialog')) return;
    requestAnimationFrame(() => {
      // WebKit may move a checked radio with the arrow keys without matching
      // :focus-visible. The keydown check above already excludes pointer focus.
      if (node !== document.activeElement || !node.matches(':focus-visible, input[type=radio]')) return;
      const r = node.getBoundingClientRect();
      const header = document.querySelector('body > header');
      const top = Math.max(0, header?.getBoundingClientRect().bottom || 0) + 8;
      const bottom = document.documentElement.clientHeight - 8;
      if (bottom <= top || !r.height) return;
      // Fit the entire control, or show its opening line when zoomed beyond a screen.
      const dy = r.top < top || r.height > bottom - top
        ? r.top - top
        : Math.max(0, r.bottom - bottom);
      if (Math.abs(dy) > 0.5) window.scrollBy({top: dy, behavior: 'instant'});
    });
  });
})();

/* SS Sphere UI. No animation is a prerequisite for reading or using a tool. */
(() => {
  'use strict';
  const panel=document.querySelector('.sg-work');
  if(panel){
    const controls=panel.querySelectorAll('[hidden]');
    const products=panel.querySelector('select'), status=panel.querySelector('output');
    const checks=[...panel.querySelectorAll('input[type=checkbox]')];
    const results=new Map(), ar=document.documentElement.dir==='rtl';
    const count=new Intl.NumberFormat(ar?'ar-SA-u-nu-arab':'en');
    function update(){
      const state=checks.map(c=>c.checked);
      results.set(products.value,state);
      const completed=state.filter(Boolean).length;
      status.textContent=status.dataset.complete+' · '+count.format(completed)+' / '+count.format(checks.length);
      panel.classList.toggle('sg-done',completed===checks.length);
      panel.querySelector('[data-clear]').disabled=completed===0;
    }
    function restore(){
      const state=results.get(products.value)||[];
      checks.forEach((box,i)=>box.checked=Boolean(state[i]));
      update();
    }
    products.addEventListener('change',restore);
    checks.forEach(box=>box.addEventListener('change',update));
    panel.querySelector('[data-clear]').addEventListener('click',()=>{
      results.delete(products.value);
      restore();
      checks[0].focus({preventScroll:true});
    });
    panel.querySelector('[data-sheet]').addEventListener('click',()=>window.print());
    controls.forEach(el=>{el.hidden=false});
    restore();
  }
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches || !('IntersectionObserver' in window) || !Element.prototype.animate)return;
  // Animate only on first entry. Keep everything visible if scripts are blocked.
  const items=[...document.querySelectorAll('.w-cards>a,.w-dock>a,.sg-tile,.sg-focus,.w-me figure,.sg-row,.ds-example .ds-card,.w-groups>section,.sg-systems>ul,.w-case .w-graphic,.ds-lab .ds-stages>li')];
  const effects=new Set();
  const observer=new IntersectionObserver(changes=>{
    for(const entry of changes){
      if(!entry.isIntersecting)continue;
      const node=entry.target;
      observer.unobserve(node);
      if(reduced.matches || node.matches(':focus-within,:hover'))continue;
      const order=[...node.parentElement.children].indexOf(node)%4;
      const animation=node.animate([{opacity:.78,transform:'translateY(13px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:485,delay:order*55,easing:'cubic-bezier(.2,.76,.25,1)',fill:'backwards'});
      effects.add(animation);
      animation.onfinish=animation.oncancel=()=>effects.delete(animation);
    }
  },{rootMargin:'0px 0px -4% 0px'});
  items.forEach(item=>observer.observe(item));
  const stop=()=>{
    observer.disconnect();
    effects.forEach(a=>a.cancel());
  };
  reduced.addEventListener('change',e=>{if(e.matches)stop()});
  window.addEventListener('beforeprint',stop);
})();

