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
  const section = document.querySelector('[data-sv13]');
  if (!section) return;
  const ar = document.documentElement.lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const numbers = new Intl.NumberFormat(t('en-US','ar-SA-u-nu-arab'), {maximumFractionDigits: 2});
  const n = value => numbers.format(value);
  const switchers = document.querySelectorAll('a.language');
  const linked = id => switchers.forEach(link => { link.hash = id; });
  function save(id, push = false) {
    linked(id);
    const hash = id ? '#' + id : '';
    if (location.hash === hash) return;
    try {
      history[push ? 'pushState' : 'replaceState'](history.state, '', location.pathname + location.search + hash);
    } catch { /* Simulations also work inside a restricted preview. */ }
  }
  const hash = () => location.hash.slice(1);
  function model(panel) {
    const input = panel.querySelector('input');
    const [minus, plus] = panel.querySelectorAll('[data-nudge]');
    const {unit} = panel.dataset;
    const [base, maximum, a, b] = ['base','max','a','b'].map(key => Number(panel.dataset[key]));
    const metric = (x, change = false) => {
      if (unit === 'sar') return t('SAR ' + n(x), n(x) + ' ريال');
      if (unit === 'pct') return n(x) + (change ? t(x === 1 ? ' percentage point' : ' percentage points',' نقطة مئوية') : t('%','٪'));
      if (unit === 'kg') return n(x) + t(' kg',' كغ');
      return n(x) + t(x === 1 ? ' hour' : ' hours',' ساعة');
    };
    function update() {
      const x = input.valueAsNumber;
      const result = a + b * x;
      const delta = result - base;
      minus.setAttribute('aria-disabled', String(x <= Number(input.min)));
      plus.setAttribute('aria-disabled', String(x >= Number(input.max)));
      panel.querySelector('[data-v-amount]').textContent = n(x);
      panel.querySelector('[data-v-after]').textContent = metric(result);
      panel.querySelector('.sv13-after rect').setAttribute('width', String(result * 100 / maximum));
      const impact = delta === 0 ? t('No change','لا تغيير') : delta > 0 ? t('Increase','زيادة') : t('Decrease','انخفاض');
      const status = panel.querySelector('[role="status"]');
      const effect = delta * Number(status.dataset.prefer);
      status.dataset.effect = effect > 0 ? 'improved' : effect < 0 ? 'adverse' : 'equal';
      status.querySelector('div span').textContent = impact;
      status.querySelector(':scope > span').textContent = effect > 0 ? status.dataset.better :
        effect < 0 ? status.dataset.worse : t('Matches the baseline','مطابق للقيمة الأصلية');
      status.querySelector('bdi').textContent = delta === 0 ? '' : metric(Math.abs(delta), true);
      const fixed = a ? n(a) + (b > 0 ? ' + ' : ' − ') : '';
      panel.querySelector('.sv13-calc bdi').textContent = fixed + n(Math.abs(b)) + ' × ' + n(x) + ' = ' + n(result);
    }
    input.disabled = false;
    input.addEventListener('input', update);
    [minus,plus].forEach(button => button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      input.valueAsNumber += Number(button.dataset.nudge);
      update();
    }));
    panel.querySelector('.sv13-reset').addEventListener('click', () => {
      input.value = input.defaultValue;
      update();
    });
    update();
    window.addEventListener('pageshow', update);
  }
  function value() {
    const links = [...section.querySelectorAll('.sv13-nav a')];
    const panels = [...section.querySelectorAll('.sv13-case')];
    const choice = section.querySelector('#sv13-choice');
    const fitTopic=fitChoice(choice);
    panels.forEach(model);
    // While the full no-script list collapses, a browser can remember the
    // old offset of a later worked example. Resolve against the visible panel.
    let pendingFrame=0, touched=false;
    function cancelJump(){
      if(pendingFrame)cancelAnimationFrame(pendingFrame);
      pendingFrame=0;
    }
    function manual(){
      touched=true;
      cancelJump();
    }
    for(const event of ['pointerdown','wheel','keydown','touchstart']){
      window.addEventListener(event,manual,{capture:true,passive:true});
    }
    function alignCase(){
      cancelJump();
      const selected=panels.find(el=>el.id===hash());
      if(!selected||selected.hidden)return;
      pendingFrame=requestAnimationFrame(()=>{
        pendingFrame=0;
        if(!selected.hidden && hash()===selected.id){
          selected.scrollIntoView({block:'start',behavior:'instant'});
        }
      });
    }
    window.addEventListener('load',()=>{if(!touched)alignCase();},{once:true});


    function show(id, initiated = false) {
      const active = panels.find(panel => panel.id === id) || panels[0];
      panels.forEach(panel => { panel.hidden = panel !== active; });
      links.forEach(link => {
        if (link.hash.slice(1) === active.id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      linked(active.id);
      choice.value = active.id;
      fitTopic();
      if(initiated)cancelJump();else alignCase();
      if (initiated) {
        save(active.id, true);
        if (initiated === 'link') {
          active.querySelector('h2').focus({preventScroll:true});
          section.querySelector('.sv13-frame').scrollIntoView({block:'start'});
        }
      }
    }
    links.forEach(link => link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(link.hash.slice(1), 'link');
    }));
    choice.addEventListener('change', () => show(choice.value, 'choice'));
    window.addEventListener('hashchange', () => {
      if (!hash() || panels.some(panel => panel.id === hash())) show(hash());
    });
    show(hash());
  }
  function industries() {
    const all = [...section.querySelectorAll('.sv13-guide')];
    const buttons = [...section.querySelectorAll('[data-filter]')];
    const bulk = section.querySelector('.sv13-bulk');
    const visible = () => all.filter(guide => !guide.hidden);
    function update() {
      const guides = visible();
      const expanded = guides.every(guide => guide.open);
      bulk.textContent = expanded ? t('Collapse all','طيّ الكل') : t('Expand all','عرض الكل');
      section.querySelector('[role="status"]').textContent = t('Showing ' + n(guides.length) + ' of ' + n(all.length), 'نعرض ' + n(guides.length) + ' من ' + n(all.length));
    }
    function filter(group, focusId) {
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === group)));
      all.forEach(guide => { guide.hidden = group !== 'all' && guide.dataset.set !== group; });
      const first = visible().find(guide => guide.id === focusId) || visible()[0];
      all.forEach(guide => { guide.open = guide === first; });
      update();
    }
    function follow() {
      const id = hash();
      if (all.some(guide => guide.id === id)) {
        filter('all', id);
        linked(id);
      }
    }
    buttons.forEach(button => button.addEventListener('click', () => {
      filter(button.dataset.filter);
      save('');
    }));
    bulk.addEventListener('click', () => {
      const expanded = visible().every(guide => guide.open);
      visible().forEach(guide => { guide.open = !expanded; });
      save('');
      update();
    });
    all.forEach(guide => {
      guide.addEventListener('toggle', update);
      guide.querySelector('summary').addEventListener('click', () => {
        save(guide.open ? '' : guide.id);
      });
    });
    window.addEventListener('hashchange', follow);
    follow();
    update();
  }
  if (section.dataset.sv13 === 'value') value();
  else industries();
  section.classList.add('sv13-ready');
})();

})();
