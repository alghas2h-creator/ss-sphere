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
if(window.Sphere){
(()=>{
'use strict';
/* Exact integer pack ordering and a continuous-review stock trigger.
   All monetary values and average daily usage are stored in hundredths. */
const Quantities=(()=>{
  'use strict';
  const scale={
    need:'positive',sizeA:'positive',priceA:'money',feeA:'money',
    sizeB:'positive',priceB:'money',feeB:'money',
    daily:'usage',days:'whole',buffer:'whole',stock:'whole',due:'whole',backlog:'whole'
  };
  function parse(raw,type){
    if(typeof raw!=='string'||raw.length>22||/[^\d٠-٩۰-۹,.٬٫ ]/u.test(raw))return null;
    const s=raw.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٬/g,',').replace(/٫/g,'.');
    const m=/^(\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(s);
    const decimal=type==='money'||type==='usage';
    if(!m||(!decimal&&m[2]))return null;
    const factor=decimal?100n:1n;
    const n=BigInt(m[1].replace(/,/g,''))*factor+BigInt((m[2]||'').padEnd(2,'0'));
    if(!n&&(type==='positive'||type==='usage'))return null;
    return n>1000000n*factor?null:n;
  }
  const ceil=(n,d)=>(n+d-1n)/d;
  const fields={packs:['need','sizeA','priceA','feeA','sizeB','priceB','feeB'],
                reorder:['daily','days','buffer','stock','due','backlog']};
  function check(mode,input){
    const errors=[], v={};
    if(mode!=='packs'&&mode!=='reorder')throw new RangeError('Choose a quantity model');
    for(const key of fields[mode]){
      v[key]=parse(input?.[key],scale[key]);
      if(v[key]===null)errors.push({key,code:scale[key]});
    }
    if(errors.length)return {errors};
    if(mode==='reorder'){
      const {daily,days,buffer,stock,due,backlog}=v;
      const demand=daily*days;
      const threshold=ceil(demand,100n)+buffer;
      const position=stock+due-backlog;
      return {errors,v,demand,threshold,position,margin:position-threshold,review:position<=threshold};
    }
    const pack=side=>{
      const size=v['size'+side], count=ceil(v.need,size), units=count*size;
      return {count,units,extra:units-v.need,total:count*v['price'+side]+v['fee'+side]};
    };
    const A=pack('A'), B=pack('B'), delta=A.total-B.total;
    return {errors,v,A,B,gap:delta<0n?-delta:delta,lower:delta===0n?'tie':delta<0n?'A':'B'};
  }
  return Object.freeze({check,fields,scale});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Quantities;

;
/* Pair a static worked example with a live, in-memory calculation. */
function initQuantities(root,printOnly){
  const q=Quantities, ar=document.documentElement.lang==='ar';
  const t=(en,arabic)=>ar?arabic:en;
  const el=key=>root.querySelector('#qt-'+key);
  const put=(key,value)=>{el(key).textContent=value;};
  const label=key=>root.querySelector('label[for="qt-'+key+'"]').textContent;
  const locale=ar?'ar-SA-u-nu-arab':'en-US';
  const df=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const cash=v=>t('SAR ','')+df.format(Number(v)/100)+t('',' ر.س.');
  const amount=v=>String(v/100n)+'.'+String(v%100n).padStart(2,'0');
  const display=(key,value,unit='',positive=false)=>{
    const n=document.createElement('bdi');
    n.dir='ltr';
    n.textContent=(value<0?'−':positive&&value>0?'+':'')+df.format(Math.abs(Number(value)));
    el(key).replaceChildren(n,unit);
  };
  const error={
    whole:t('Use a whole number from 0 to 1,000,000.','أدخل عددًا صحيحًا من صفر إلى مليون.'),
    positive:t('Use a whole number from 1 to 1,000,000.','أدخل عددًا صحيحًا من ١ إلى مليون.'),
    money:t('Use SAR 0–1,000,000 with up to two decimals.','أدخل من صفر إلى مليون ريال بمنزلتين عشريتين كحد أقصى.'),
    usage:t('Use 0.01 to 1,000,000 units with up to two decimals.','أدخل من ٠٫٠١ إلى مليون وحدة بمنزلتين عشريتين كحد أقصى.')
  };
  for(const mode of ['packs','reorder']){
    const keys=q.fields[mode], button=el(mode+'-csv');
    const rows=el(mode+'-rows');
    const sample=t('Worked example','مثال محلول'), edited=t('Your figures','أرقامك');
    function update(){
      const values=Object.fromEntries(keys.map(key=>[key,el(key).value]));
      const r=q.check(mode,values);
      const example=keys.every(key=>values[key]===el(key).defaultValue);
      const fail=r.errors.length>0;
      el(mode+'-print').disabled=button.disabled=fail;
      rows.hidden=fail;
      for(const key of keys){
        const invalid=r.errors.find(e=>e.key===key);
        el(key).setAttribute('aria-invalid',String(!!invalid));
        put(key+'-err',invalid?error[invalid.code]:'');
      }
      put(mode+'-type',example?sample:edited);
      if(fail){
        const first=r.errors[0];
        put(mode+'-result',label(first.key)+' — '+error[first.code]);
        for(const n of rows.querySelectorAll('dd'))n.textContent='—';
        return null;
      }
      const report=[
        [t('Quantity check','حساب الكميات'),t('Value','القيمة')],
        [root.querySelector('#'+mode+' summary').textContent,example?sample:edited],
        ...keys.map(key=>[label(key),['money','usage'].includes(q.scale[key])?amount(r.v[key]):String(r.v[key])])
      ];
      const output=(name,value,unit='',positive=false)=>{
        const money=!!unit, scaled=money||name==='demand';
        display(name,scaled?Number(value)/100:value,unit,positive);
        const part=el(name).closest('.qt-receipt');
        const header=(part?part.querySelector('h3').textContent+' · ':'')+el(name).previousElementSibling.textContent;
        report.push([header+(money?t(' (SAR)',' (ريال)'):''),scaled?amount(value):Number(value)]);
      };
      let result;
      if(mode==='packs'){
        const unit=t(' SAR',' ريال');
        for(const side of ['A','B']){
          for(const field of ['count','units','extra','total']){
            output(field+side,r[side][field],field==='total'?unit:'');
          }
        }
        report.push([t('Difference (SAR)','الفرق (ريال)'),amount(r.gap)]);
        result=r.lower==='tie'?t('The two totals are equal','إجمالي العرضين متساوٍ'):
          t(r.lower+' costs '+cash(r.gap)+' less','تكلفة العرض '+r.lower+' أقل بمقدار '+cash(r.gap));
      }else{
        for(const field of ['demand','threshold','position','margin'])output(field,r[field],'',field==='margin');
        report.push([t('Position method','طريقة حساب الرصيد'),el('method').textContent]);
        result=r.review?t('Review replenishment now','راجع الحاجة إلى التوريد الآن'):
          t('Above the reorder point','الرصيد أعلى من نقطة إعادة الطلب');
      }
      put(mode+'-result',result);
      report.push([t('Result','النتيجة'),result],[t('Basis','الأساس'),el(mode+'-basis').textContent]);
      return report;
    }
    for(const key of keys)el(key).addEventListener('input',update);
    el(mode+'-print').addEventListener('click',()=>{if(update())printOnly(mode);});
    window.Sphere.pair(button,write=>{
      const data=update();
      if(data)write('SS-Sphere-'+mode+t('-EN','-AR')+'.csv',data);
    });
    el(mode+'-reset').addEventListener('click',()=>{
      if(keys.some(k=>el(k).value)&&keys.some(k=>el(k).value!==el(k).defaultValue)){
        const question=mode==='packs'
          ?t('Replace your pack prices and quantities with the example?',
             'هل تريد استبدال أسعار العبوات والكميات التي أدخلتها بقيم المثال؟')
          :t('Replace your reorder inputs with the example?',
             'هل تريد استبدال مدخلات إعادة الطلب بقيم المثال؟');
        if(!window.confirm(question))return;
      }
      for(const key of keys)el(key).value=el(key).defaultValue;
      update();
      el(keys[0]).focus();
    });
    update();
  }
}

;
// This callback runs again after a language switch. Share only this page's
// drafts across those calls. No URL, browser storage or export holds the map.
(() => {
const drafts=new Map();
(window.SSLanguage?.init || (start => start({paired:false})))(lifetime => {
  'use strict';
  const root = document.querySelector('.sp-desk');
  if (!root) return;
  window.Sphere.activate(root);
  const ar = document.documentElement.lang === 'ar', t = (en, arabic) => ar ? arabic : en;
  const el = id => root.querySelector('#dk-' + id);
  function printOnly(key){
    // Leave the screen intact. Print only the requested check until preview closes.
    root.dataset.dkPrint=key;
    try {window.print();} catch (e) {endPrint();throw e;}
  }
  function endPrint(){delete root.dataset.dkPrint;}
  for(const event of ['afterprint','pagehide'])lifetime.listen?.(window,event,endPrint);
  root.addEventListener('input',endPrint);
  root.addEventListener('pointerdown',endPrint);
  root.addEventListener('keydown',endPrint);
  const fmt = n => n.toLocaleString(ar ? 'ar-SA-u-nu-arab' : 'en-US', {maximumFractionDigits:2});
  // Use integer halalas for the ratio and for deciding exact 0% and 100%.
  // The raw numeric ratio also feeds the chart and CSV, never the display string.
  const ratio=(part,total)=>{
    const n=BigInt(Math.round(part*100)), d=BigInt(Math.round(total*100));
    const points=Number((n*10000n+d/2n)/d);
    const bound=points===0&&n>0?'<':points===10000&&n<d?'>':'';
    const label=fmt(bound==='<' ? 0.01 : bound==='>' ? 99.99 : points/100)+t('%','٪');
    const value=Number(n*100n)/Number(d);
    const sign=bound||(n*10000n===d*BigInt(points)?'=':'≈');
    return {value,short:bound+label,expression:sign+' '+label};
  };
  const saveTable = (write,name,rows) => write('SS-Sphere-' + name + t('-EN','-AR') + '.csv', rows);
  function number(raw, count=false) {
    const s = raw.trim().replace(/[٠-٩۰-۹]/g,n => String(n.charCodeAt(0)&15))
      .replace(/٫/g,'.').replace(/٬/g,',');
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)) return null;
    const value = Number(s.replace(/,/g,''));
    return value <= 1e11 && (!count || Number.isInteger(value)) ? value : null;
  }
  const picker=el('picker'), a=el('a'), b=el('b');
  const fitMetric=fitChoice(picker);
  function setMetric(keepValues=false) {
    fitMetric();
    const item=picker.options[picker.selectedIndex], data=item.dataset;
    el('name').textContent=item.textContent;
    el('tip').textContent=data.tip;
    el('al').textContent=data.a;
    el('bl').textContent=data.b;
    a.inputMode=b.inputMode=picker.selectedIndex===0?'decimal':'numeric';
    if (!keepValues) {
      [a.value,b.value]=drafts.get(picker.value)||[data.n,data.d];
    }
    recordMetric();
  }
  function metric() {
    const count=picker.selectedIndex!==0;
    const first=number(a.value, count), total=number(b.value, count);
    const invalidA=first===null || (total>0 && first>total);
    const invalidB=total===null || total===0;
    a.setAttribute('aria-invalid',String(invalidA));
    b.setAttribute('aria-invalid',String(invalidB));
    const valid=!invalidA&&!invalidB, rate=valid?ratio(first,total):null;
    const value=rate?.value??0;
    const error=count ?
      t('Use whole counts from 0 to 100 billion. The total must be positive and at least as large as the first count.', 'أدخل أعدادًا صحيحة من صفر إلى ١٠٠ مليار. يجب أن يكون الإجمالي موجبًا وألا يقل عن العدد الأول.') :
      t('Enter amounts from 0 to 100 billion with up to two decimals. The total must be positive and cover the first amount.', 'أدخل مبالغ من صفر إلى ١٠٠ مليار بمنزلتين عشريتين كحد أقصى. يجب أن يكون الإجمالي موجبًا وألا يقل عن المبلغ الأول.');
    el('metricprint').disabled=el('metriccsv').disabled=!valid;
    el('inline').textContent=el('percent').textContent=valid?rate.short:'…';
    el('arc').setAttribute('stroke-dasharray', value + ' 100');
    el('arc').setAttribute('opacity',value===0?'0':'1');
    el('message').dir=valid?'ltr':'auto';
    el('message').textContent=valid ? fmt(first)+' ÷ '+fmt(total)+' × 100 '+rate.expression : error;
    return valid ? [[t('Indicator','المؤشر'), el('al').textContent, el('bl').textContent,t('Result (%)','النتيجة (%)'),t('Check','التحقق')],[el('name').textContent, first,total,value,el('tip').textContent]] : null;
  }
  const recordMetric=()=>{
    const sample=picker.selectedOptions[0].dataset;
    if(a.value===sample.n&&b.value===sample.d) drafts.delete(picker.value);
    else drafts.set(picker.value,[a.value,b.value]);
    metric();
  };
  const chooseMetric=()=>setMetric();
  picker.addEventListener('change', chooseMetric);
  [a,b].forEach(input=>input.addEventListener('input', recordMetric));
  el('reset').addEventListener('click',()=>{
    const sample=picker.selectedOptions[0].dataset;
    if((a.value||b.value)&&(a.value!==sample.n||b.value!==sample.d)&&
       !window.confirm(t('Restore the example for this indicator? Other indicators will keep their inputs.',
                         'هل تريد استعادة مثال هذا المؤشر؟ ستبقى مدخلات المؤشرات الأخرى كما هي.')))return;
    drafts.delete(picker.value);
    setMetric();
  });
  window.Sphere.pair(el('metriccsv'),write=>{const rows=metric();if(rows)saveTable(write,'KPI',rows);});
  el('metricprint').addEventListener('click',()=>{if(metric())printOnly('kpi');});
  if(!lifetime.paired && location.hash==='#otif')picker.value='2';
  lifetime.listen?.(window,'hashchange',()=>{
    if(location.hash==='#otif'&&picker.value!=='2'){
      picker.value='2';
      setMetric();
    }
  });
  setMetric(lifetime.paired);
  initQuantities(root,printOnly);

  const amounts=el('amounts');
  const supplier=i=>t('Supplier ','المورّد ')+fmt(i);
  const make=(tag, label)=>{
    const node=document.createElement(tag);
    if(label!==undefined)node.textContent=label;
    return node;
  };
  function shares() {
    const array=amounts.value.split(/\r?\n/).filter(line=>line.trim()).map((line,i)=>({row:i+1,amount:number(line)}));
    let message='';
    const bad=array.find(o=>o.amount===null);
    if(array.length>100) message=t('Use up to 100 suppliers.','أدخل ١٠٠ مورّد كحد أقصى.');
    else if(bad)message=supplier(bad.row)+t(' needs a nonnegative amount up to 100 billion with up to two decimal places.',' يحتاج إلى مبلغ من صفر إلى ١٠٠ مليار بمنزلتين عشريتين كحد أقصى.');
    else if(!array.some(o=>o.amount>0))message=t('Enter at least one positive amount.','أدخل مبلغًا موجبًا واحدًا على الأقل.');
    el('shareprint').disabled=el('sharecsv').disabled=!!message;
    el('rank-note').hidden=!!message||array.length<=5;
    amounts.setAttribute('aria-invalid', String(!!message));
    el('err').textContent=message;
    el('total').replaceChildren();
    el('ranks').replaceChildren();
    if(message)return null;
    // Sum in halalas, keeping the maximum of 10^15 below the safe integer limit.
    array.sort((a,b)=>b.amount-a.amount);
    const total=array.reduce((sum,o)=>sum+Math.round(o.amount*100),0)/100;
    const top=ratio(array[0].amount,total);
    const summary=make('strong',t('Largest share ','أكبر حصة '));
    const label=make('bdi',top.short);
    label.dir='ltr';
    summary.append(label);
    el('total').append(summary,make('p',t('Total of SAR ','إجمالي الإنفاق ')+fmt(total)+t(' · Supplier count ',' ريال · عدد المورّدين ')+fmt(array.length)));
    function renderBar(label,rate){
      const wrap=make('div'), line=make('div');
      const figure=make('bdi',rate.short);
      figure.dir='ltr';
      line.append(make('span',label),figure);
      const bar=make('progress');
      bar.setAttribute('aria-hidden','true');
      bar.max=100;
      bar.value=rate.value;
      wrap.append(line,bar);
      el('ranks').append(wrap);
    }
    const rows=[[t('Supplier','المورّد'),t('Spend (SAR)','الإنفاق (ريال)'),t('Share (%)','الحصة (%)')]];
    array.forEach((o,i)=>{
      const rate=ratio(o.amount,total);
      if(i<5) renderBar(supplier(o.row),rate);
      rows.push([supplier(o.row),o.amount,rate.value]);
    });
    if(array.length>5)renderBar(t('Others combined','بقية المورّدين معًا'),ratio(array.slice(5).reduce((sum,o)=>sum+Math.round(o.amount*100),0)/100,total));
    return rows;
  }
  amounts.addEventListener('input', shares);
  el('share-reset').addEventListener('click',()=>{
    if(amounts.value.trim()&&amounts.value!==amounts.defaultValue&&
       !window.confirm(t('Replace the supplier amounts you entered with the example?',
                         'هل تريد استبدال مبالغ المورّدين التي أدخلتها بمبالغ المثال؟')))return;
    amounts.value=amounts.defaultValue;
    shares();
  });
  window.Sphere.pair(el('sharecsv'),write=>{const rows=shares();if(rows)saveTable(write,'Shares',rows);});
  el('shareprint').addEventListener('click',()=>{if(shares())printOnly('calculate');});
  shares();

  const checks=[...root.querySelectorAll('.dk-check')];
  function review() {
    let verified=0, missing=0;
    const rows=[[t('Check','الفحص'),t('Test','الاختبار'),t('Status','الحالة'),t('Evidence reference','مرجع الدليل')]];
    checks.forEach(row=>{
      const status=row.querySelector('select');
      const ref=row.querySelector('input');
      const code=/[^\s\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\u0640]/u.test(ref.value)?ref.value.trim():'';
      const needsReference=status.value==='3'&&!code;
      if(needsReference)missing++;
      ref.setAttribute('aria-invalid',String(needsReference));
      if(code&&status.value==='3')verified++;
      // Both writers protect text independently. Retain the original reference.
      rows.push([row.querySelector('h3').textContent,row.querySelector('p').textContent,status.options[status.selectedIndex].textContent,code]);
    });
    el('progress').textContent=t('Verified with evidence ','فحوص موثّقة بالدليل ')+fmt(verified)+t(' of ',' من ')+fmt(checks.length);
    el('verify').textContent=missing ? t('Add a reference for each verified check before downloading.','أضف مرجعًا لكل فحص تم التحقّق منه قبل التنزيل.') :
      verified===checks.length ? t('Send your evidence to the authorized reviewer.','اعرض الأدلة على المراجع المخوّل.') : t('Resolve gaps with the provider and retest before any recommendation.','عالج الفجوات مع المزوّد وأعد الاختبار قبل تقديم أي توصية.');
    el('pilotcsv').disabled=missing>0;
    return missing ? null : rows;
  }
  root.querySelectorAll('.dk-check select,.dk-check input').forEach(input=>{
    input.addEventListener(input.tagName==='SELECT'?'change':'input',review);
  });
  window.Sphere.pair(el('pilotcsv'),write=>{const rows=review();if(rows)saveTable(write,'AI-Review',rows);});
  review();
  // Keep the restored pair together. Replacing either value with an example
  // here could change an indicator's denominator after Back.
  lifetime.listen?.(window,'pageshow',()=>{
    setMetric(true);
    shares();
    review();
  });
  window.Sphere.pair(el('sourcecsv'),write=>{
    const rows=[[t('Agency or topic','الجهة أو الموضوع'),t('Reference','المرجع'),t('Link','الرابط'),t('Publication date','تاريخ النشر'),t('Where to look','موضع المراجعة'),t('Checked on','تاريخ التحقق'),t('Applicable version','النسخة المنطبقة'),t('Project reference','مرجع المشروع'),t('Reviewer','المراجع'),t('Action','الإجراء')]];
    root.querySelectorAll('#saudi article a').forEach(link=>rows.push([link.closest('article').querySelector('h3').textContent,link.textContent,link.href,link.dataset.publication||'',link.dataset.cite||'','','','','','']));
    saveTable(write,'Saudi-Sources',rows);
  });
});
})();

})();

}

})();
