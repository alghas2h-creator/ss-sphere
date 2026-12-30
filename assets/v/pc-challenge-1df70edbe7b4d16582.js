(() => {
  'use strict';
  const host = document.getElementById('pc');
  if (!host) return;
  const ar = document.documentElement.lang === 'ar';
  const msg = (en, arabic) => ar ? arabic : en;
  const num = n => n.toLocaleString(ar ? 'ar-SA-u-nu-arab' : 'en-US');
  const steps = Array.from(host.querySelectorAll('.pc-card'));
  const finish = host.querySelector('.pc-end');
  const focus = (element) => {
    element.focus({preventScroll:true});
    const pad = Math.min(innerHeight * .17, 108);
    const {top, bottom} = element.getBoundingClientRect();
    if (top < pad || bottom > innerHeight - 48) {
      window.scrollBy({top:top - pad, behavior:'instant'});
    }
  };
  const picks = new Array(steps.length);
  const q = host.querySelector('#pc-qty');
  const out = host.querySelector('#pc-result');
  function costs() {
    const input = q.value.trim().replace(/[٠-٩]/g,x=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace(/[۰-۹]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(x)));
    if (!/^[0-9]{1,4}$/.test(input) || +input < 1 || +input > 1000) {
      q.setAttribute('aria-invalid','true');
      out.textContent = msg('Enter a whole number from 1 to 1,000.', 'أدخل عددًا صحيحًا من ١ إلى ١٬٠٠٠.');
      return;
    }
    q.removeAttribute('aria-invalid');
    const n = +input;
    const packs = [Math.ceil(n/12), Math.ceil(n/10)];
    const sums = [packs[0]*120, packs[1]*110];
    const diff = Math.abs(sums[0]-sums[1]);
    const names = ar ? ['أ','ب'] : ['A','B'];
    const results = document.createDocumentFragment();
    sums.forEach((total,i)=>{
      const row = document.createElement('div');
      row.className='pc-bar';
      const line = document.createElement('bdi');
      line.dir='ltr';
      line.textContent=num(packs[i])+' × '+num(i ? 110 : 120)+' = '+num(total);
      row.append(names[i]+' · ',line,msg(' SAR',' ريال'));
      const bar = document.createElement('span');
      bar.className='pc-track'+(i?' pc-other':'');
      bar.setAttribute('aria-hidden','true');
      const fill = document.createElement('i');
      fill.style.transform='scaleX('+(total/Math.max(...sums))+')';
      bar.append(fill);
      row.append(bar);
      results.append(row);
    });
    const who = names[Number(sums[0]>sums[1])];
    const verdict = document.createElement('strong');
    verdict.textContent = diff ? msg(who+' costs SAR '+num(diff)+' less.', 'العرض '+who+' أوفر بمقدار '+num(diff)+' ريال.') : msg('Same total cost.', 'التكلفة الإجمالية متساوية.');
    results.append(verdict);
    out.replaceChildren(results);
  }
  q.value=ar?'٥٠':'50';
  q.addEventListener('input',costs);
  function show(i) {
    steps.forEach((item,k)=>{item.hidden = i !== k});
    finish.hidden = i !== steps.length;
    if (!finish.hidden) {
      const score = picks.filter(Boolean).length;
      finish.querySelector('h2').textContent = msg('You got '+score+' of 3. What would you put in the memo?', 'أجبت بشكل صحيح عن '+num(score)+' من ٣. ماذا تكتب في مذكرة الترسية؟');
      focus(finish.querySelector('h2'));
    } else {
      focus(steps[i].querySelector('.pc-facts'));
    }
  }
  steps.forEach((item,k)=>{
    const proof = item.querySelector('details');
    const title = item.querySelector('.pc-feedback');
    const opts = Array.from(item.querySelectorAll('button.pc-opt'));
    const correct = Number(item.dataset.answer);
    opts.forEach((opt,i)=>opt.addEventListener('click',()=>{
      if (picks[k] !== undefined) return;
      picks[k] = i === correct;
      opts.forEach((b,j)=>{
        b.disabled=true;
        if (j===correct || j===i) {
          b.classList.add(j===correct?'pc-right':'pc-wrong');
          const icon=document.createElement('span');
          icon.className='pc-option-mark';
          icon.textContent = j===correct ? '✓':'×';
          icon.setAttribute('aria-hidden','true');
          b.append(icon);
        }
      });
      title.textContent= msg(picks[k]?'Correct. ':'Take another look. ',picks[k]?'إجابة صحيحة. ':'راجع اختيارك. ')+opts[correct].querySelector('.pc-label').textContent;
      proof.hidden=false;
      proof.open=true;
      if(k===0) costs();
      focus(title);
      if(proof.getBoundingClientRect().bottom>innerHeight-20) title.scrollIntoView({block:'start',behavior:'instant'});
    }));
    item.querySelector('[data-next]').addEventListener('click',()=>show(k+1));
    proof.hidden=true;
    proof.open=false;
    proof.querySelector('summary').hidden=true;
    item.hidden=k!==0;
  });
  host.querySelector('[data-reset]').addEventListener('click',()=>{
    picks.fill(undefined);
    for (const item of steps) {
      item.querySelectorAll('.pc-option-mark').forEach(m=>m.remove());
      item.querySelectorAll('.pc-opt').forEach(b=>{b.disabled=false;b.classList.remove('pc-right','pc-wrong')});
      item.querySelector('details').open=false;
      item.querySelector('details').hidden=true;
    }
    q.value=ar?'٥٠':'50';
    note.textContent='';
    show(0);
  });
  const share = host.querySelector('[data-copy]');
  const note = host.querySelector('#pc-copied');
  share.addEventListener('click', async()=>{
    const link = document.querySelector('link[rel="canonical"]').href;
    try {
      await navigator.clipboard.writeText(link);
      note.textContent=msg('Link copied. Your answers stay private.', 'نُسخ الرابط دون إجاباتك.');
    } catch (_) {
      note.textContent=link;
    }
  });
  finish.hidden=true;
  host.classList.add('pc-on');
})();