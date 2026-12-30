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
/* Managed copy of assets/careers.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
  'use strict';
  const get = id => document.getElementById('cr-' + id);
  if (!get('controls')) return;
  const ar = document.documentElement.lang === 'ar';
  const t = (e, a) => ar ? a : e;
  const fmt = new Intl.NumberFormat(ar ? 'ar-SA-u-nu-arab' : 'en-US',{maximumFractionDigits:2});
  const num = x => fmt.format(x);
  const level = get('level'), sector = get('industry'), search = get('search');
  const jobs = [...document.querySelectorAll('details.cr-role')];
  const clean = s => s.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
  const aliases = {
    'job-cpo':'cpo رئيس المشتريات',
    'job-buyer':'purchasing officer مشتري مسؤول مشتريات',
    'job-graduate':'graduate entry new grad متدرب خريج حديث التخرج',
    'job-supplier':'srm supplier relationship إدارة علاقات الموردين',
    'job-governance':'compliance امتثال',
    'job-category':'category management مدير الفئة',
    'job-contracts':'contract management إدارة العقود',
    'job-director':'procurement director'
  };
  const title = job => clean([job.querySelector('summary span').textContent,job.dataset.alias,aliases[job.id]||''].join(' '));
  const names = jobs.map(title);

  function filter() {
    const q=clean(search.value).split(' ').map(w=>w.length>4?w.replace(/^ال/,''):w);
    let count=0;
    jobs.forEach((job,i) => {
      job.hidden = (level.value!=='' && job.dataset.level!==level.value) || !q.every(w=>names[i].includes(w));
      if(!job.hidden) count++;
    });
    get('count').textContent = count
      ? t('Roles shown · '+num(count)+' of '+num(jobs.length),'الأدوار المعروضة · '+num(count)+' من '+num(jobs.length))
      : t('No matches. Try a shorter title or reset the filters.','لم نجد نتائج. جرّب مسمّى أقصر أو امسح الاختيارات.');
    if (count===1) jobs.find(job=>!job.hidden).open = true;
  }
  function industryTip(){
    const item=sector.selectedOptions[0];
    const note = item.textContent + ' · ' + item.dataset.tip;
    get('tip').textContent=note;
    jobs.forEach(job=>job.querySelector('.cr-industry-print').textContent=note);
  }
  function reset(){
    level.value='';sector.value='0';search.value='';
    industryTip();filter();
    jobs.forEach((job,i)=>job.open=i===0);
    search.focus();
  }
  function revealHash(){
    const match=jobs.find(job=>'#'+job.id===location.hash);
    if(!match)return;
    if(match.hidden) {level.value='';search.value='';filter();}
    match.open=true;
    match.scrollIntoView({block:'start',behavior:'instant'});
  }
  search.addEventListener('input',filter);
  level.addEventListener('change',filter);
  sector.addEventListener('change',industryTip);
  get('reset').addEventListener('click',reset);
  jobs.forEach(job=>{
    const btn=job.querySelector('.cr-print');
    btn.hidden=false;
    btn.addEventListener('click',()=>{
      job.classList.add('cr-selected');
      document.documentElement.classList.add('cr-printing');
      try{window.print();}finally{
        document.documentElement.classList.remove('cr-printing');
        job.classList.remove('cr-selected');
      }
    });
  });
  get('controls').hidden=false;
  lifetime.listen(window,'hashchange',revealHash);
  lifetime.listen(document,'click',e=>{
    const link=e.target.closest('a');
    if(!link||link.origin!==location.origin||link.pathname!==location.pathname)return;
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
    const job=jobs.find(j=>'#'+j.id===link.hash);
    if(!job)return;
    if(job.hidden) {level.value='';search.value='';filter();}
    job.open=true;
    job.querySelector('summary').focus({preventScroll:true});
  });

  // Keep true endpoints distinct from rounded near misses. Accept a localized
  // formatter and return the number only, leaving the unit to the caller.
  function percentNumber(raw, shown, format, places=2) {
    const step=10**(-places);
    if(raw>0 && shown===0)return '<'+format(step);
    if(raw<0 && shown===0)return '<'+format(0);
    if(raw<100 && shown===100)return '>'+format(100-step);
    if(raw>100 && shown===100)return '>'+format(100);
    return format(shown);
  }
  const ref=get('reference'), low=get('low'), high=get('high'), offer=get('offer'), result=get('result');
  const fields=[low, high, offer];
  const readValue = s => {
    const v=s.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٫/g,'.').replace(/٬/g,',');
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(v))return NaN;
    const raw=Number(v.replace(/,/g,''));
    return raw<=1000000000?Math.round(raw*100):NaN;
  };
  function write(message,bad){
    result.classList.toggle('cr-error', !!bad);
    result.textContent=message;
    if(bad) bad.setAttribute('aria-invalid','true');
  }
  function update(){
    fields.forEach(field=>field.removeAttribute('aria-invalid'));
    const values=fields.map(f=>readValue(f.value));
    const invalid=fields.find((f,i)=>f.value.trim()!==''&&(!Number.isFinite(values[i]) || (f===offer&&values[i]===0)));
    if(invalid) return write(t('Use nonnegative amounts up to SAR 1 billion, with at most two decimals. The offer must be positive.','أدخل مبالغ من صفر إلى مليار ريال، بمنزلتين عشريتين كحد أقصى. يجب أن تكون قيمة العرض أكبر من صفر.'),invalid);
    const [a,b,x]=values;
    if(b<=a)return write(t('The upper bound must be higher than the lower bound.','يجب أن يتجاوز الحد الأعلى الحد الأدنى.'),high);
    if(!values.every(Number.isFinite))return write(t('Enter a range and an offer to see the comparison.','أدخل حدّي النطاق والراتب المعروض لإجراء المقارنة.'));
    const distance=x<a?a-x:x>b?x-b:0;
    const value=num(distance/100);
    const status=x<a?t('Below the lower bound by SAR '+value,'أقل من الحد الأدنى بمقدار '+value+' ريال')
      :x>b?t('Above the upper bound by SAR '+value,'أعلى من الحد الأعلى بمقدار '+value+' ريال')
      :t('Within the range','ضمن النطاق');
    const raw=100*(x-a)/(b-a);
    const rounded=Math.sign(x-a)*Math.round(10000*Math.abs(x-a)/(b-a))/100;
    const position=percentNumber(raw,rounded,num);
    const annual=num(12*x/100);
    const report=t(status+' · Range position '+position+'% · Fixed annual pay SAR '+annual,
      status+' · الموقع في النطاق '+position+'٪ · الراتب السنوي الثابت '+annual+' ريال');
    write(report);
    if(position.startsWith('>')||position.startsWith('<')){
      const mark=document.createElement('bdi');
      mark.dir='ltr';
      const value=position+t('%','٪'), at=report.indexOf(value);
      mark.textContent=value;
      result.replaceChildren(report.slice(0,at),mark,report.slice(at+value.length));
    }
  }
  // The editable band is kept only in this tab. Looking at a published
  // benchmark must never overwrite the visitor’s typed range.
  let custom=['',''];
  if(lifetime)lifetime.manual=()=>ref.value?{'cr-low':custom[0],'cr-high':custom[1]}:{};

  function storeRange(){
    if(!low.readOnly) custom=[low.value,high.value];
  }
  const fitSalary=fitChoice(ref);
  function setRange(){
    fitSalary();
    storeRange();
    get('pay-source').hidden=!ref.value;
    const opt=ref.selectedOptions[0];
    for (const field of [low,high]){
      field.readOnly=!!ref.value;
      if(field.readOnly)field.value=num(Number(opt.dataset[field===low?'low':'high']));
      else field.value=custom[field===low?0:1];
    }
    update();
  }
  ref.addEventListener('change',setRange);
  document.querySelectorAll('.cr-ref-select').forEach(button=>{
    button.hidden=false;
    button.addEventListener('click',()=>{
      ref.value=button.dataset.pay;
      setRange();
      const compare=document.getElementById('compare');
      compare.focus({preventScroll:true});
      compare.scrollIntoView({block:'start'});
    });
  });
  fields.forEach(field=>field.addEventListener('input',update));
  get('clear').addEventListener('click',()=>{
    ref.value='';offer.value='';low.value='';high.value='';custom=['',''];setRange();low.focus();
  });
  function init(){
    industryTip();filter();revealHash();
    if(ref.value)setRange();
    else {low.readOnly=false;high.readOnly=false;get('pay-source').hidden=true;update();}
  }
  document.getElementById('compare').hidden=false;
  get('compare-link').hidden=false;
  init();
  lifetime.listen(window,'pageshow',init);
})();


});

})();
