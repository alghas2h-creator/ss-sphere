(() => {
  'use strict';
  const room = document.querySelector('.rr');
  if (!room) return;
  const byId = id => document.getElementById('rr-' + id);
  const ar = document.documentElement.lang === 'ar';
  const num = n => n.toLocaleString(ar ? 'ar-SA-u-nu-arab' : 'en');
  const query = byId('q'), count = byId('count'), more = byId('more');
  const filters = ['lang', 'where', 'topic', 'credit'].map(k => [k, byId(k)]);
  const toggle = byId('toggle'), choices = byId('choices');
  const small = matchMedia('(max-width: 41rem)');
  function expand(open) {
    toggle.setAttribute('aria-expanded', String(open));
    choices.hidden = !open;
  }
  function adapt() {
    toggle.hidden = !small.matches;
    expand(!small.matches || choices.contains(document.activeElement));
  }
  toggle.addEventListener('click', () => expand(choices.hidden));
  if (small.addEventListener) small.addEventListener('change', adapt);
  else small.addListener(adapt);
  adapt();
  const pageSize = 12;
  const normalize = s => s.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/[ٱأإآ]/g,'ا').replace(/[ىی]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه')
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    .replace(/\b(?:[a-z]\.\s*){1,4}[a-z]\b\.?/g,s=>s.replace(/[.\s]/g,''))
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const cards = [...room.querySelectorAll('.rr-item')].map(el => ({el, text:normalize(el.dataset.terms)}));
  const language = [...document.querySelectorAll('a.language[hreflang]')];
  let limit = pageSize;
  function clear() {
    query.value = '';
    for (const [, select] of filters) select.value = '';
  }
  function apply() {
    const words = normalize(query.value).split(' ').filter(Boolean);
    const terms = filters.filter(([, el]) => el.value);
    byId('active').textContent = terms.length ? ' (' + num(terms.length) + ')' : '';
    let matches = 0;
    for (const {el, text} of cards) {
      const hit = terms.every(([key, select]) => el.dataset[key] === select.value) && words.every(word => text.includes(word));
      if (hit) matches++;
      el.hidden = !hit || matches > limit;
    }
    const shown = num(Math.min(matches,limit));
    count.textContent = ar ? 'المعروض ' + shown + ' من ' + num(matches) : 'Showing ' + shown + ' of ' + num(matches);
    more.hidden = limit >= matches;
    byId('none').hidden = matches > 0;
    // Never put a visitor's search text in the address, history, storage or requests.
    const state = new URLSearchParams(terms.map(([k, el]) => ['rr-' + k, el.value]));
    const target = document.getElementById(location.hash.slice(1));
    for (const link of language) link.hash = target?.matches('.rr-item:not([hidden])') ? target.id : state.toString();
  }
  function update() {
    limit = pageSize;
    if (/^#(?:doc-|rr-)/.test(location.hash)) {
      try { history.replaceState(history.state, '', location.pathname + location.search); } catch {}
    }
    apply();
  }
  function follow() {
    const at = cards.findIndex(({el}) => el.id === location.hash.slice(1));
    if (at >= 0) {
      clear();
      limit = Math.ceil((at + 1) / pageSize) * pageSize;
      apply();
      const card = cards[at].el;
      requestAnimationFrame(() => {
        card.scrollIntoView({block:'start'});
        card.focus({preventScroll:true});
      });
    } else {
      if (location.hash.startsWith('#rr-')) {
        clear();
        const params = new URLSearchParams(location.hash.slice(1));
        for (const [k, sel] of filters) sel.value = params.get('rr-' + k) || '';
      }
      apply();
    }
  }
  query.addEventListener('input', update);
  for (const [, sel] of filters) sel.addEventListener('change', update);
  byId('reset').addEventListener('click', () => { clear(); update(); query.focus(); });
  more.addEventListener('click', () => {
    const old = limit;
    limit += pageSize;
    apply();
    cards.filter(({el}) => !el.hidden)[old]?.el.focus();
  });
  window.addEventListener('hashchange', follow);
  window.addEventListener('pageshow', () => apply());
  const dialog = byId('modal');
  if (typeof dialog.showModal === 'function') {
    const image = dialog.querySelector('img');
    room.querySelectorAll('[data-rr-art]').forEach(link => link.addEventListener('click', e => {
      if (e.defaultPrevented || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || e.button !== 0) return;
      e.preventDefault();
      byId('caption').textContent = link.closest('article').querySelector('h2').textContent;
      image.src = link.href;
      dialog.showModal();
    }));
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => image.removeAttribute('src'));
  }
  room.querySelector('.rr-fields').hidden = false;
  follow();
})();
