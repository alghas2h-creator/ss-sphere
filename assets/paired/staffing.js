/* Managed copy of assets/staffing.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
  'use strict';
  const $ = key => document.getElementById('sp-' + key);
  const form = $('form');
  if (!form) return;
  const ar = document.documentElement.lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const locale = ar ? 'ar-SA-u-nu-arab' : 'en';
  const display = new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const num = n => display.format(n);
  // Keep a nonzero requirement visible when two-decimal formatting conceals it.
  const amount = n => n > 0 && num(n) === num(0)
    ? t('Under ', 'أقل من ') + num(.01) : num(n);
  function showFte(scenario) {
    const {fte, delivery} = scenario;
    if (delivery > 1 && num(fte) === num(delivery - 1)) {
      return t('Just over ', 'أكثر قليلًا من ') + num(delivery - 1);
    }
    return amount(fte);
  }
  const pct = new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:2});
  const percent = n => pct.format(n / 100);
  const fields = Array.from(form.querySelectorAll('input'));
  const tasks = Array.from(form.querySelectorAll('[data-task]'), r => r.dataset.task);
  const keyOf = f => f.id.slice(3);
  const title = f => f.labels[0].textContent.trim();
  const hint = k => $('note-'+k)?.textContent || '';
  let firstError, exportRows, pending;
  function parse(field) {
    const s = field.value.trim().replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0)&15))
      .replace(/٫/g,'.').replace(/٬/g,',').replace(/−/g,'-');
    if (!/^-?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|\.\d{1,2})$/.test(s) ||
        (field.dataset.places === '0' && s.includes('.'))) return NaN;
    const n = Number(s.replace(/,/g,''));
    return n >= Number(field.dataset.low) && n <= Number(field.dataset.high) ? n : NaN;
  }
  // Decimal inputs have at most two places. Exact fixed-point ratios prevent
  // a floating point tail at an integer boundary from adding a whole position.
  function model(values, size) {
    const cent = n => BigInt(Math.round(n*100));
    const ceil = (a,b) => Number((a+b-1n)/b);
    const demand = Array.from({length:size},(_,i)=>BigInt(values['v'+i])*cent(values['h'+i]));
    const sum = demand.reduce((a,b)=>a+b,0n);
    const gross = BigInt(values.days-values.off)*cent(values.day);
    const attended = gross*(10000n-cent(values.overhead));
    const supply = attended*(10000n-cent(values.reserve));
    const scenario = rate => {
      const scaled = sum*(10000n+cent(rate))*10000n;
      const delivery = ceil(scaled,supply);
      const managers = values.span ? Math.ceil(delivery/values.span) : 0;
      return {hours:Number(scaled)/1e10, fte:Number(scaled)/Number(supply), delivery, managers, total:delivery+managers};
    };
    return {
      demand:demand.map(x=>Number(x)/100),
      gross:Number(gross)/100, internal:Number(gross)/100-Number(attended)/1e6,
      reserved:Number(attended)/1e6-Number(supply)/1e10, capacity:Number(supply)/1e10,
      base:scenario(0), changed:scenario(values.growth)
    };
  }
  function compute() {
    const v={}, issues={};
    fields.forEach(f=>{
      const k=keyOf(f), lo=num(Number(f.dataset.low)), hi=num(Number(f.dataset.high));
      v[k]=parse(f);
      if (!Number.isFinite(v[k])) issues[k]=f.dataset.places==='0' ?
        t('Enter a whole number from '+lo+' to '+hi+'.','أدخل عددًا صحيحًا من '+lo+' إلى '+hi+'.') :
        t('Enter '+lo+' to '+hi+' with up to two decimal places.','أدخل قيمة من '+lo+' إلى '+hi+' بمنزلتين عشريتين كحد أقصى.');
    });
    if (v.off>=v.days) issues.off=t('Leave at least one working day.','يجب أن يتبقى يوم عمل واحد على الأقل.');
    tasks.forEach((name,i)=>{
      if (v['v'+i]>0 && v['h'+i]===0) issues['h'+i]=t('Add time or set the count to zero.','حدّد الوقت أو اجعل العدد صفرًا.');
    });
    firstError=fields.find(f=>issues[keyOf(f)]);
    fields.forEach(f=>{
      const k=keyOf(f), el=$('err-'+k), error=issues[k]||'';
      el.hidden=!error; el.textContent=error;
      f.setAttribute('aria-invalid',String(Boolean(error)));
    });
    const bad=Boolean(firstError);
    ['good','export','print','count'].forEach(k=>{$(k).hidden=bad;});
    $('fix').hidden=$('problem').hidden=!bad;
    $('preview').hidden=bad;
    $('preview-issue').hidden=!bad;
    $('preview-action').textContent=bad?t('Fix first error','صحّح أول خطأ'):t('Details','التفاصيل');
    exportRows=null;
    if (bad) {
      tasks.forEach((_,i)=>{$('share'+i).textContent=''; $('bar'+i).value=0;});
      $('problem').textContent=title(firstError)+' · '+issues[keyOf(firstError)];
      return $('problem').textContent;
    }
    const m=model(v,tasks.length), b=m.base, c=m.changed;
    const delta=b.delivery-v.current;
    const gap=delta>0 ? t('Additional delivery positions needed: ','عدد وظائف التنفيذ الإضافية المطلوبة: ')+num(delta) :
      delta<0 ? t('Current delivery staff above this estimate: ','عدد موظفي التنفيذ فوق الاحتياج المقدّر: ')+num(-delta) :
      t('Delivery staffing matches the estimate.','عدد موظفي التنفيذ يطابق التقدير.');
    tasks.forEach((_,i)=>{
      const share=b.hours?100*m.demand[i]/b.hours:0;
      $('bar'+i).value=share;
      $('share'+i).textContent=num(m.demand[i])+t(' h · ',' س · ')+percent(share);
    });
    for (const k of ['total','delivery','managers','hours']) $(k).textContent=num(b[k]);
    $('fte').textContent=showFte(b);
    $('capacity').textContent=amount(m.capacity);
    $('gap').textContent=gap;
    const direction=v.growth<0?t('Decrease','انخفاض'):v.growth>0?t('Increase','زيادة'):t('Unchanged','دون تغيير');
    $('preview-total').textContent=num(b.total);
    $('preview-vs').textContent=v.growth===0?'':' · '+direction+' '+percent(Math.abs(v.growth))+(ar?' ← ':' → ')+num(c.total);
    $('what').textContent=direction+' '+percent(Math.abs(v.growth))+' · '+amount(c.hours)+t(' hours',' ساعة');
    $('split').textContent=t('Positions','الوظائف')+' '+num(c.total)+' · '+t('Delivery staff','التنفيذ')+' '+num(c.delivery)+' · '+t('Managers','الإدارة')+' '+num(c.managers);
    const rows=[
      ['Strategic Sourcing Sphere',t('Procurement staffing calculator','حاسبة احتياج المشتريات من الموظفين'),'ss-sphere.com'],
      [t('Activity','النشاط'),t('Annual count','العدد السنوي'),t('Hours per task','الساعات لكل مهمة'),t('Annual hours','الساعات السنوية'),t('Share (%)','النسبة (٪)')],
      ...tasks.map((task,i)=>[task,v['v'+i],v['h'+i],m.demand[i],b.hours?100*m.demand[i]/b.hours:0]),
      [],[t('Assumptions','الافتراضات'),t('Input','القيمة'),t('Definition','التعريف')],
      ...fields.filter(f=>hint(keyOf(f))).map(f=>[title(f),v[keyOf(f)],hint(keyOf(f))]),
      [],[t('Annual hours per person','الساعات السنوية للفرد')],
      [t('After absences','بعد خصم الغياب'),m.gross],[t('Internal activities','أنشطة داخلية'),m.internal],
      [t('Reserved','احتياطي'),m.reserved],[t('Planned capacity','الطاقة المتاحة'),m.capacity],
      [],[t('Estimate','التقدير'),t('Annual hours','الساعات السنوية'),t('Delivery FTE','مكافئ الدوام الكامل للتنفيذ'),t('Delivery staff','التنفيذ'),t('Managers','الإدارة'),t('Total positions','إجمالي الوظائف')],
      ...[b,c].map((x,i)=>[i?t('Changed workload','عبء العمل المعدّل'):t('Base','الأساس'),x.hours,x.fte,x.delivery,x.managers,x.total]),
      [gap],[t('Planning estimate only. Verify skill mix, seasonal peaks and coverage.','تقدير للتخطيط فقط. تحقّق من التخصّصات وذروة الطلب والتغطية.')]
    ];
    exportRows=rows;
    return t('Full-time positions','وظائف بدوام كامل')+' '+num(b.total)+' · '+gap;
  }
  function update() {
    const s=compute();
    clearTimeout(pending);
    pending=lifetime.later(()=>{$('live').textContent=s;},400);
  }
  form.addEventListener('input',update);
  $('clear-counts').addEventListener('click',()=>{
    const counts=tasks.map((_,i)=>$('v'+i));
    if(counts.some(f=>f.value!==f.defaultValue) &&
      !window.confirm(t('Set all annual counts to zero? Work times and capacity settings will stay the same.','هل تريد تصفير الأعداد السنوية؟ ستبقى أوقات المهام وافتراضات الطاقة كما هي.')))return;
    counts.forEach(f=>f.value=num(0));
    update();
    counts[0].focus();
  });
  form.addEventListener('reset',event=>{
    if(fields.some(f=>f.value!==f.defaultValue) &&
       !window.confirm(t('Replace all staffing inputs with the example?','هل تريد استبدال جميع مدخلات التخطيط بأرقام المثال؟'))){
      event.preventDefault();
      return;
    }
    lifetime.later(update,0);
  });
  form.addEventListener('submit',event=>{
    event.preventDefault(); update();
    const target=firstError||$('result');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:firstError?'center':'start'});
  });
  $('fix').addEventListener('click',()=>firstError?.focus());
  $('print').addEventListener('click',()=>{update();if(!firstError)window.print();});
  function exportStaffing(sheet){
    update();
    if(!exportRows)return;
    // All text is static or composed from numeric values. No raw input is exported.
    const cell=x=>typeof x==='number'?String(Number(x.toFixed(10))):'"'+String(x).replace(/"/g,'""')+'"';
    if(sheet)return sheet('SS-Sphere-Staffing-'+(ar?'AR':'EN')+'.csv',exportRows.map(r=>r.map(x=>typeof x==='number'?Number(x.toFixed(10)):x)));
    const csv=exportRows.map(r=>r.map(cell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='SS-Sphere-Staffing-'+(ar?'AR':'EN')+'.csv';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  $('export').addEventListener('click',()=>exportStaffing());
  window.SphereBooks?.attach($('export'),exportStaffing);
  document.querySelectorAll('a.language').forEach(link=>link.addEventListener('click',e=>{
    if(!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&fields.some(f=>f.value!==f.defaultValue)&&
       !window.confirm(t('Switching languages will clear your inputs. Continue?','سيؤدي تغيير اللغة إلى مسح مدخلاتك. هل تريد المتابعة؟')))e.preventDefault();
  }));
  lifetime.listen(window,'pageshow',update);
  // An already focused field gets no new focus event when the view changes.
  // Follow it only if it was in view. A reader can scroll away deliberately.
  let editor;
  function keepEditor(event) {
    if (!editor || document.activeElement !== editor.field) return;
    const field = editor.field;
    const box = field.getBoundingClientRect();
    if (!box.height) return;
    const viewport = window.visualViewport;
    const plain = !viewport || Math.abs(viewport.scale - 1) < .01;
    const bottom = plain && viewport ? viewport.offsetTop + viewport.height : innerHeight;
    const width = document.documentElement.clientWidth;
    const changed = editor.width !== width || editor.height !== innerHeight ||
      Math.abs(editor.size - box.height) > 1 || Math.abs(editor.bottom - bottom) > 1;
    // A scroll can precede a resize. Let the resize handle it, and ignore
    // rounding differences in the field's height while the reader scrolls.
    if (event?.type === 'scroll' && changed) return;
    const header = document.querySelector('body > header');
    const summary = form.querySelector('.sp-glance');
    const style = getComputedStyle(summary);
    const top = Math.max(0, plain && viewport ? viewport.offsetTop : 0,
      header?.getBoundingClientRect().bottom || 0,
      style.position === 'sticky' ? (parseFloat(style.top) || 0) + summary.offsetHeight : 0);
    let visible = box.bottom > top && box.top < bottom;
    if (plain && changed && editor.visible && bottom > top &&
        (box.top < top + 4 || box.bottom > bottom - 4)) {
      const centre = top + Math.max(0, (bottom - top - box.height) / 2);
      window.scrollBy({top:Math.round(box.top - centre), behavior:'instant'});
      visible = true;
    }
    editor = {field, width, height:innerHeight, size:box.height, bottom, visible};
  }
  lifetime.listen(form, 'focusin', event => {
    if (!fields.includes(event.target)) return;
    editor = {field:event.target};
    keepEditor();
  });
  lifetime.listen(form, 'focusout', () => { editor = null; });
  lifetime.listen(window, 'scroll', keepEditor, {passive:true});
  lifetime.listen(window, 'resize', keepEditor);
  if (window.visualViewport) lifetime.listen(window.visualViewport, 'resize', keepEditor);
  if (window.ResizeObserver) lifetime.observe(ResizeObserver, keepEditor).observe(form);
  compute(); form.hidden=false;
  document.getElementById('staffing-direct').remove();
})();

});
