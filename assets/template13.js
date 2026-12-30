(()=>{
'use strict';
/* The original select covers the entire field and still owns option semantics,
   label, focus and native picker. A non-interactive label can wrap beneath it. */
function fitChoice(select){
  const wrap=document.createElement('span'), current=document.createElement('span');
  wrap.className='fit-choice';
  current.setAttribute('aria-hidden','true');
  current.className='fit-label';
  function sync(){
    const label=select.selectedOptions[0]?.label||'';
    if(current.textContent!==label)current.textContent=label;
  }
  sync();
  select.replaceWith(wrap);
  wrap.append(select,current);
  select.addEventListener('input',sync);
  select.addEventListener('change',sync);
  return sync;
}

;
(() => {
  'use strict';
  const page = document.getElementById('pb13');
  if (!page) return;
  const format = new Intl.NumberFormat(document.documentElement.lang === 'ar' ? 'ar-SA-u-nu-arab' : 'en');
  const search = page.querySelector('#pb13-search');
  const menus = Array.from(page.querySelectorAll('[data-pb-filter]'));
  const fitMenus=menus.map(fitChoice);
  const toggle = page.querySelector('#pb13-toggle');
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded') !== 'true'));
  });
  const normalize = s => s.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/[ٱأإآ]/g,'ا').replace(/[ىی]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه')
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    .replace(/\b(?:[a-z]\.\s*){1,4}[a-z]\b\.?/g,s=>s.replace(/[.\s]/g,''))
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const entries = Array.from(page.querySelectorAll('.pb13-entry'), element => ({
    element,
    index: normalize([element.dataset.pbTerms, element.querySelector('.pb13-copy').textContent].join(' '))
  }));
  function apply() {
    fitMenus.forEach(sync=>sync());
    const words = normalize(search.value).split(/\s+/u);
    let count = 0;
    for (const {element, index} of entries) {
      const matches = menus.every(menu => !menu.value || menu.value === element.dataset[menu.dataset.pbFilter])
        && words.every(word => index.includes(word));
      element.hidden = !matches;
      if (matches) count++;
    }
    const selected = menus.filter(menu => menu.value);
    const selection = page.querySelector('#pb13-selection');
    selection.hidden = !selected.length;
    selection.textContent = selected.map(menu => menu.selectedOptions[0].textContent).join(' · ');
    page.querySelector('#pb13-active').textContent = selected.length ? ' (' + format.format(selected.length) + ')' : '';
    page.querySelector('#pb13-total').textContent = format.format(count);
    page.querySelector('#pb13-empty').hidden = count !== 0;
  }
  function clear() {
    search.value = '';
    menus.forEach(menu => {menu.value = '';});
    fitMenus.forEach(sync=>sync());
    apply();
  }
  function revealLink() {
    const id = window.location.hash.slice(1);
    const target = entries.find(({element}) => element.id === id);
    if (!target) return;
    const el = target.element;
    if (el.hidden) clear();
    el.tabIndex = -1;
    el.focus({preventScroll:true});
    el.scrollIntoView({block: 'start'});
  }
  search.addEventListener('input', apply);
  menus.forEach(menu => menu.addEventListener('change', apply));
  page.querySelector('#pb13-reset').addEventListener('click', () => {
    clear();
    search.focus();
  });
  // A saved or search result can target the current hash after a filter hid it.
  // React to the link itself because a repeated hash does not fire hashchange.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (window.location.hash && link?.href === window.location.href) revealLink();
  });
  window.addEventListener('hashchange', revealLink);
  window.addEventListener('pageshow', event => {apply(); if (!event.persisted) revealLink();});
  page.querySelector('.pb13-tools').hidden = false;
  apply();
})();

})();
