(() => {
  'use strict';
  const root = document.getElementById('learning13');
  if (!root) return;
  const get = s => root.querySelector(s);
  const all = s => Array.from(root.querySelectorAll(s));
  const ar = document.documentElement.lang.startsWith('ar');
  const t = (en, arabic) => ar ? arabic : en;
  const numerals = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US');
  const number = n => numerals.format(n);
  const translations = document.querySelectorAll('a.language');

  function focus(el, align = 'nearest') {
    el.focus({preventScroll:true});
    el.scrollIntoView({block:align, behavior:'instant'});
  }
  // Only predefined fragments describing the exercise are shared between languages.
  function translateAt(id) {
    translations.forEach(a => { a.hash = id; });
  }

  const steps = all('.lpanels article');
  const nav = all('.lprocess nav a');
  const control = get('.lswitch');
  const back = get('[data-move="-1"]');
  const next = get('[data-move="1"]');
  let current = 0;
  function select(i, directed = true) {
    if (!steps[i]) return;
    current = i;
    steps.forEach((step, index) => {
      step.hidden = index !== i;
      if (index === i) nav[index].setAttribute('aria-current','step');
      else nav[index].removeAttribute('aria-current');
    });
    back.disabled = i === 0;
    next.disabled = i === steps.length - 1;
    control.querySelector('span').textContent = number(i+1) + ' / ' + number(steps.length);
    control.hidden = false;
    if (directed) {
      if (location.hash !== '#' + steps[i].id) {
        history.replaceState(history.state,'','#' + steps[i].id);
      }
      translateAt(steps[i].id);
      focus(steps[i], 'start');
    }
  }
  nav.forEach((link,i) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    select(i);
  }));
  back.addEventListener('click', () => select(current - 1));
  next.addEventListener('click', () => select(current + 1));

  const opening = get('#lround1');
  const reply = get('#lround2');
  const revised = get('#lrevision');
  const final = get('#lfinal');
  const outcome = get('#loutcome');
  const again = get('[data-again]');
  const change = get('[data-revise]');
  revised.tabIndex = -1;
  // Prices in SAR. Only an authorized one-off purchase can pass this test.
  const quantity = 1200;
  const backup = quantity * 52;
  const splitTotal = rush => quantity * 48 + rush * 6 + (quantity - rush) * 2;
  const urgentKits = get('#lurgent');
  function operand(n) {
    const value = document.createElement('bdi');
    value.dir = 'ltr';
    value.textContent = number(n);
    return value;
  }
  function updateSplit() {
    const rush = urgentKits.valueAsNumber;
    const cost = splitTotal(rush);
    const gap = number(Math.abs(cost - backup));
    get('#lqty').textContent = number(rush);
    get('#llater').textContent = t(number(quantity - rush) + ' by day 20',number(quantity - rush) + ' بحلول اليوم العشرين');
    get('.lanswer .lmath').replaceChildren(operand(60000), ' + ', operand(4), ' × ', operand(rush), ' = ', operand(cost));
    get('.lanswer p').textContent = cost === backup ?
      t('Both offers cost SAR 62,400. Compare nonprice factors under your evaluation plan.',
        'يتساوى العرضان عند ٦٢٬٤٠٠ ريال. قارن العوامل غير السعرية وفق خطة التقييم.') :
      cost < backup ?
        t('The first supplier costs SAR ' + gap + ' less.', 'عرض المورّد الأول أقل بمبلغ ' + gap + ' ريال.') :
        t('The backup costs SAR ' + gap + ' less.', 'عرض المورّد البديل أقل بمبلغ ' + gap + ' ريال.');
  }
  urgentKits.addEventListener('input',updateSplit);
  all('[data-qty]').forEach(b => b.addEventListener('click', () => {
    urgentKits.value = b.dataset.qty;
    updateSplit();
  }));
  updateSplit();
  get('#lfreight').hidden = false;
  let request = '';
  function play(offer = '', changed = false, choice = '', directed = true) {
    request = offer;
    opening.hidden = !!offer;
    reply.hidden = !offer;
    all('[data-counter]').forEach(el => { el.hidden = el.dataset.counter !== offer; });
    revised.hidden = !changed;
    final.hidden = !!choice;
    outcome.hidden = !choice;
    change.hidden = offer !== 'split' || changed;
    if (choice) {
      const urgent = changed ? 700 : 300;
      const split = splitTotal(urgent);
      const cost = offer === 'price' ? quantity * 47 + 7200 : split;
      const preferred = offer !== 'term' && cost < backup ? 'primary' : 'backup';
      const diff = number(Math.abs(cost - backup));
      const rationale = {
        price: t('The freight charge outweighs the discount. The backup costs SAR ' + diff + ' less. Ask whether all kits really need express delivery.',
          'تجاوزت تكلفة الشحن أثر الخصم. عرض المورّد البديل أقل بمبلغ ' + diff + ' ريال. هل يلزم شحن كل الأطقم شحنًا عاجلًا؟'),
        split: changed ?
          t('The backup now costs SAR ' + diff + ' less. The offers match at 600 urgent kits. Confirm quantities again before approval.',
            'عرض المورّد البديل الآن أقل بمبلغ ' + diff + ' ريال. يتساوى العرضان عند ٦٠٠ طقم عاجل. أكّد الكميات مرة أخرى قبل الاعتماد.') :
          t('The first supplier costs SAR ' + diff + ' less and meets both dates. Confirm both delivery slots and check that receiving a second shipment adds no internal cost.',
            'عرض المورّد الأول أقل بمبلغ ' + diff + ' ريال ويلبّي الموعدين. أكّد موعدَي التسليم وتحقّق من عدم وجود تكاليف داخلية إضافية لاستلام الدفعة الثانية.'),
        term: t('The rate requires a three-year commitment. Only one order is approved. Use the backup for this comparison and seek separate approval before exploring a longer term.',
          'يشترط السعر التزامًا لثلاث سنوات، والمصرّح به طلب واحد فقط. اختر المورّد البديل في هذه المقارنة واطلب موافقة مستقلة قبل بحث التزام أطول.')
      };
      outcome.querySelector('h3').textContent = choice === preferred ?
        t('Your choice meets the brief','اختيارك يلبّي المتطلبات') :
        t('Reconsider this offer','أعِد النظر في العرض');
      outcome.querySelector('p').textContent = rationale[offer];
    }
    const id = ['negotiation',offer,changed ? 'revised' : '',choice].filter(Boolean).join('-');
    if (offer || directed) translateAt(id);
    if (directed) {
      if (location.hash !== '#negotiation') history.replaceState(history.state,'','#negotiation');
      focus(choice ? get('#loutcome h3') : changed ? revised : offer ? get('#lround2 h3') : get('#lround1 h3'));
    }
  }
  all('[data-offer]').forEach(b => b.addEventListener('click', () => play(b.dataset.offer)));
  all('[data-choose]').forEach(b => b.addEventListener('click', () => play(request,!revised.hidden,b.dataset.choose)));
  again.addEventListener('click', () => play());
  change.addEventListener('click', () => play('split',true));

  all('[data-copy]').forEach(b => {
    b.hidden = false;
    b.addEventListener('click', async () => {
      const prompt = b.closest('.lfoldbody').querySelector('.lprompt');
      const status = b.nextElementSibling;
      status.textContent = '';
      try {
        await navigator.clipboard.writeText(prompt.textContent);
        status.textContent = t('Prompt copied.', 'نُسخ الأمر.');
      } catch {
        focus(prompt);
        const range = document.createRange();
        range.selectNodeContents(prompt);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = t('Use Copy on the selected text.', 'استخدم أمر النسخ للنص المحدد.');
      }
    });
  });

  function route() {
    const hash = location.hash.slice(1);
    const stage = steps.findIndex(el => el.id === hash);
    if (stage !== -1) select(stage);
    const target = document.getElementById(hash);
    if (target && root.contains(target)) translateAt(hash);
    const exercise = /^negotiation-(price|split|term)(-revised)?(?:-(primary|backup))?$/.exec(hash);
    if (exercise && (!exercise[2] || exercise[1] === 'split')) {
      play(exercise[1], !!exercise[2], exercise[3] || '');
      reply.scrollIntoView({block:'center',behavior:'instant'});
    }
  }
  select(0,false);
  play('', false, '', false);
  route();
  window.addEventListener('hashchange', route);
})();
