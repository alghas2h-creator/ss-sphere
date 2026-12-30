/* Managed copy of assets/calc13.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
/* SS Sphere calculations. Numeric outputs are rounded only for display, except
   comparative totals, which are evaluated to the nearest halala. */
(() => {
  'use strict';
  const limits = {
    cash: [0, 1e10, 2], positive: [0.01, 1e10, 2],
    pct: [0, 100, 2], loss: [0, 99.99, 2], score: [0, 100, 2],
    count: [1, 1e8, 0], nonneg: [0, 1e8, 0], years: [1, 50, 0], days: [0, 365, 0],
    stage: [0, 4, 0], index: [0.001, 1e6, 3], hours: [0, 1e7, 3], effort: [0.01, 1e7, 2]
  };
  function parse(raw, kind) {
    if (!Object.hasOwn(limits,kind)) return null;
    const [min,max,places] = limits[kind];
    const s = String(raw).trim().replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15))
      .replace(/٫/g,'.').replace(/٬/g,',');
    if (s.length > 32 || !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s)) return null;
    if ((s.split('.')[1] || '').length > places) return null;
    const v = Number(s.replace(/,/g,''));
    return Number.isFinite(v) && v >= min && v <= max ? v : null;
  }

  // The input validators above accept up to four decimal places. Convert once,
  // before arithmetic. Carry exact ratios through the calculation, then round
  // absolute midpoints up, including credits. No arbitrary epsilon or early rounding.
  class Ratio {
    constructor(n,d=1n) {
      if (!d) throw new RangeError('A ratio needs a nonzero denominator');
      this.n=d<0n?-n:n; this.d=d<0n?-d:d;
    }
    plus(value) {
      const y=exact(value);
      return this.d===y.d ? new Ratio(this.n+y.n,this.d) :
        new Ratio(this.n*y.d+y.n*this.d,this.d*y.d);
    }
    minus(value) { const y=exact(value); return this.plus(new Ratio(-y.n,y.d)); }
    times(value) { const y=exact(value); return new Ratio(this.n*y.n,this.d*y.d); }
    over(value) { const y=exact(value); return new Ratio(this.n*y.d,this.d*y.n); }
    abs() { return new Ratio(this.n<0n?-this.n:this.n,this.d); }
    ceil() { return Number(this.n/this.d+(this.n%this.d>0n?1n:0n)); }
    round(places=2) {
      const scale=10n**BigInt(places);
      const magnitude=((this.n<0n?-this.n:this.n)*scale+this.d/2n)/this.d;
      return Number(this.n<0n?-magnitude:magnitude)/Number(scale);
    }
    valueOf() {
      // Rounding and comparisons at commercial boundaries use integer math.
      // For display approximations the denominator can be large after 50 years.
      if(this.d>10n**260n) return this.round(8);
      return Number(this.n)/Number(this.d);
    }
  }
  function exact(value) {
    if(value instanceof Ratio)return value;
    if(Number.isSafeInteger(value))return new Ratio(BigInt(value));
    const n=Math.round(value*10000);
    if(!Number.isSafeInteger(n))throw new RangeError('Check the scale of the input');
    return new Ratio(BigInt(n),10000n);
  }
  function present(initial,annual,terminal,years,rate) {
    // Basis points. The geometric sum for a uniform end-of-year annuity
    // shares its denominator with the disposal flow. Zero rate is explicit.
    const b=10000n, r=BigInt(Math.round(rate*100)), t=BigInt(years);
    const a=(b+r)**t, k=b**t;
    const annuity=r===0n?exact(years):new Ratio((a-k)*b,a*r);
    const running=annuity.times(annual);
    const final=new Ratio(k,a).times(terminal);
    return {initial:exact(initial),running,final,total:exact(initial).plus(running).plus(final)};
  }
  function lotSize(demand,fee,carry) {
    // The square root identifies neighbors only. Compare their exact costs.
    const expense=exact(demand).times(fee);
    const q=Math.sqrt(Number(expense.times(2).over(carry)));
    const lo=Math.max(1,Math.floor(q)),hi=Math.max(1,Math.ceil(q));
    const annual=n=>expense.over(n).plus(exact(carry).times(n).over(2));
    const best=annual(lo).minus(annual(hi)).n<=0n?lo:hi;
    return {best,q,annual:annual(best)};
  }
  const cents = n => Math.round(n * 100);
  const MAX = 1e13;
  function calculate(id, values, ar=false) {
    const T = (en,arabic) => ar ? arabic : en;
    const rows = [];
    let note = '';
    const put = (en,arabic,v,unit='money',digits=2) => {
      const row={label:T(en,arabic),v:Number(v),unit,digits};
      if(v instanceof Ratio)row.display=v.round(digits);
      rows.push(row);
    };
    const error = (fields,en,arabic) => ({fields,message:T(en,arabic)});
    const gap = (a,b,costs,labels) => {
      const delta = cents(a)-cents(b);
      put('Cost difference','فرق التكلفة',Math.abs(delta)/100);
      put(...costs[0],a);
      put(...costs[1],b);
      note = delta === 0 ? T('The totals are equal.','التكلفتان متساويتان.') : T(...labels[delta<0?0:1]);
    };
    if (Object.values(values).some(v => typeof v!=='number' || !Number.isFinite(v) || v<0))
      return error([],'Check every input.','تحقّق من جميع القيم.');
    switch(id) {
      case 'bids': {
        const {n,trips,a,af,b,bf}=values;
        if(trips>n) return error(['trips'],'Shipments cannot exceed the number of units.','لا يمكن أن يتجاوز عدد الشحنات عدد الوحدات.');
        const totalA=(cents(a)*n+cents(af)*trips)/100, totalB=(cents(b)*n+cents(bf)*trips)/100;
        gap(totalA,totalB,[['Offer A','العرض أ'],['Offer B','العرض ب']],
          [['Offer A costs less.','العرض أ أقل تكلفة.'],['Offer B costs less.','العرض ب أقل تكلفة.']]);
        break;
      }
      case 'tco': {
        const {buy,run,rate,years,end,sale}=values;
        const {total,running,final}=present(buy,run,exact(end).minus(sale),years,rate);
        put('Present cost','التكلفة الحالية',total);
        put('Present operating cost','القيمة الحالية للتشغيل',running);
        put('Present net disposal cost','القيمة الحالية لصافي التخلص',final);
        put('Total before discounting','الإجمالي قبل الخصم',exact(run).times(years).plus(buy).plus(end).minus(sale));
        if(total<0)note=T('Resale exceeds all other costs in present terms. Check the residual value.','تتجاوز القيمة الحالية للبيع مجموع التكاليف الأخرى. راجع القيمة المتبقية.');
        break;
      }
      case 'scoring': {
        const {q,wq,p,wp,s,ws}=values;
        if(cents(wq)+cents(wp)+cents(ws)!==10000) return error(['wq','wp','ws'],'Adjust the three weights to total 100%.','عدّل الأوزان الثلاثة ليكون مجموعها ١٠٠٪.');
        put('Score out of 100','النتيجة من ١٠٠',exact(q).times(wq).plus(exact(p).times(wp)).plus(exact(s).times(ws)).over(100),'points');
        put('Quality contribution','مساهمة الجودة',exact(q).times(wq).over(100),'points');
        put('Price contribution','مساهمة السعر',exact(p).times(wp).over(100),'points');
        put('Service contribution','مساهمة الخدمة',exact(s).times(ws).over(100),'points');
        break;
      }
      case 'savings': {
        const {n,old,ask,paid,fees}=values;
        const realized=exact(old).minus(paid).times(n);
        put('Net savings against prior price','صافي الوفر مقارنة بالسعر السابق',realized.minus(fees));
        put('Before implementation cost','قبل تكلفة التنفيذ',realized);
        put('Separate avoided increase','الزيادة المتجنّبة بصورة مستقلة',Math.max(0,cents(ask)-Math.max(cents(old),cents(paid)))*n/100);
        if(ask<old)note=T('The proposal is below the old price. No increase is attributed to avoidance.','السعر المقترح أقل من السابق، فلا توجد زيادة متجنّبة.');
        break;
      }
      case 'roi': {
        const {initial,benefit,cost,years}=values;
        const annual=exact(benefit).minus(cost),net=annual.times(years).minus(initial);
        put('Return on initial investment','العائد على الاستثمار الأولي',net.times(100).over(initial),'pct');
        put('Net benefit over the period','صافي المنفعة للفترة',net);
        put('Annual benefit after running cost','المنفعة السنوية بعد مصروف التشغيل',annual);
        if(annual>0) put('Estimated payback','مدة الاسترداد المقدّرة',exact(initial).over(annual),'years',3);
        if(net<0) note=T('The investment does not pay back within this period.','لا يُسترد الاستثمار خلال هذه الفترة.');
        break;
      }
      case 'should-cost': {
        const {material,loss,hours,wage,overhead,markup}=values;
        const gross=exact(material).times(100).over(exact(100).minus(loss));
        const labor=exact(hours).times(wage).times(exact(100).plus(overhead)).over(100);
        const direct=gross.plus(labor);
        put('Indicative unit price','سعر الوحدة التقديري',direct.times(exact(100).plus(markup)).over(100));
        put('Material including scrap','المواد شاملة الهدر',gross);
        put('Labor plus overhead','العمل والتكاليف غير المباشرة',labor);
        put('Markup amount','مبلغ الربح المضاف',direct.times(markup).over(100));
        break;
      }
      case 'make-buy': {
        const {n,make,fixed,opp,buy,switch:transition}=values;
        const internal=(cents(make)*n+cents(fixed)+cents(opp))/100;
        const external=(cents(buy)*n+cents(transition))/100;
        gap(internal,external,[['Make','التصنيع'],['Buy','الشراء']],
          [['Making costs less.','التصنيع أقل تكلفة.'],['Buying costs less.','الشراء أقل تكلفة.']]);
        break;
      }
      case 'eoq': {
        const {d,fee,carry}=values;
        const {q,best,annual}=lotSize(d,fee,carry);
        put('Units per order','وحدات لكل طلبية',best,'units',0);
        put('Theoretical EOQ','الكمية الاقتصادية النظرية',q,'units');
        put('Average orders per year','متوسط الطلبيات سنويًا',exact(d).over(best),'orders',4);
        put('Annual ordering and holding cost','تكلفة الطلب والاحتفاظ سنويًا',annual);
        if(best>d) note=T('This lot exceeds one year of demand. Check storage and planning horizon.','تتجاوز الطلبية احتياج السنة. راجع التخزين وأفق التخطيط.');
        break;
      }
      case 'carrying': {
        const {qty,price,cap,space,obsol}=values;
        const rate=exact(cap).plus(space).plus(obsol),stock=exact(qty).times(price);
        put('Annual carrying cost','تكلفة الاحتفاظ السنوية',stock.times(rate).over(100));
        put('Average inventory value','متوسط قيمة المخزون',stock);
        put('Total annual rate','إجمالي النسبة السنوية',rate,'pct');
        put('Annual cost per unit','التكلفة السنوية للوحدة',exact(price).times(rate).over(100));
        break;
      }
      case 'terms': {
        const {spend,before,after,rate,fee}=values;
        const cash=exact(spend).times(after-before).over(365);
        put('Working capital released','السيولة المتاحة من رأس المال العامل',cash);
        put('Change in days','تغيّر الأجل بالأيام',after-before,'days',0);
        put('Annual financing effect','أثر التمويل السنوي',cash.times(rate).over(100));
        put('Net annual benefit','صافي المنفعة السنوية',cash.times(rate).over(100).minus(fee));
        break;
      }
      case 'escalation': {
        const {base,share,start,end}=values;
        const relative=exact(end).over(start).minus(1);
        put('Adjusted payment','الدفعة المعدّلة',relative.times(share).over(100).plus(1).times(base));
        put('Index movement','تغيّر المؤشر',relative.times(100),'pct',4);
        put('Applied movement','التغيّر المطبّق',relative.times(share),'pct',4);
        put('Adjustment amount','قيمة التعديل',relative.times(share).times(base).over(100));
        break;
      }
      case 'maturity': {
        const keys=['plan','govern','market','award','manage','data'];
        const levels=keys.map(k=>values[k]);
        const total=levels.reduce((a,b)=>a+b,0), weakest=Math.min(...levels);
        put('Readiness','الجاهزية',total/24*100,'pct');
        put('Evidence points out of 24','نقاط الأدلة من ٢٤',total,'points',0);
        put('Lowest rating out of 4','أدنى تقييم من ٤',weakest,'points',0);
        const domains=[['Demand planning','تخطيط الطلب'],['Approval controls','ضوابط الاعتماد'],['Market analysis','تحليل السوق'],['Award documentation','توثيق الترسية'],['Contract follow-up','متابعة العقود'],['Data quality','جودة البيانات']];
        note=weakest===4?T('All areas are at the top of this scale. Validate the evidence independently.','جميع المجالات عند أعلى درجة. راجع الأدلة مراجعة مستقلة.'):
          T('Review first · ','راجع أولًا · ')+domains.filter((d,i)=>levels[i]===weakest).map(d=>T(...d)).join(T(', ','، '));
        break;
      }
      case 'risk': {
        const {p,loss,r,res,cost}=values;
        const before=exact(p).times(loss).over(100),after=exact(r).times(res).over(100);
        const reduction=before.minus(after).minus(cost);
        put('Net reduction in annual exposure','صافي انخفاض التعرض السنوي',reduction);
        put('Expected annual loss before','الخسارة السنوية المتوقعة قبل الإجراء',before);
        put('Expected annual loss after','الخسارة السنوية المتوقعة بعد الإجراء',after);
        put('Residual loss plus control cost','الخسارة المتوقعة المتبقية وتكلفة الإجراء',after.plus(cost));
        if(reduction.round()<0)note=T('Expected cost increases. Check whether the control is still required.','ترتفع التكلفة المتوقعة. تحقّق من مدى إلزامية الإجراء.');
        break;
      }
      case 'productivity': {
        const {a,ah,b,bh}=values;
        put('Change in output per hour','تغيّر الإنتاجية بالساعة',exact(b).times(ah).over(a).over(bh).minus(1).times(100),'pct');
        put('Previous transactions per hour','المعاملات في الساعة سابقًا',exact(a).over(ah),'rate',4);
        put('Current transactions per hour','المعاملات في الساعة حاليًا',exact(b).over(bh),'rate',4);
        put('Hours released at current volume','الساعات المتاحة عند الحجم الحالي',exact(b).times(ah).over(a).minus(bh),'hours');
        note=T('Hours released compare the time needed at the previous rate with actual hours now. Negative means extra hours.','الساعات المتاحة هي الوقت اللازم بالمعدل السابق مطروحًا منه الوقت الفعلي الحالي. القيمة السالبة تعني ساعات إضافية.');
        break;
      }
      case 'local-content': {
        const {total,local,unknown,target}=values;
        if(cents(local)+cents(unknown)>cents(total))return error(['local','unknown'],'Documented and pending amounts together exceed total spending.','يتجاوز مجموع المبلغ الموثّق والمعلّق إجمالي الإنفاق.');
        const gapToTarget=exact(total).times(target).over(100).minus(local);
        put('Documented share of spending','النسبة الموثقة من الإنفاق',exact(local).times(100).over(total),'pct');
        put('Gap to your target at fixed spend','الفجوة إلى هدفك مع ثبات الإنفاق',gapToTarget>0?gapToTarget:0);
        put('Share awaiting evidence','نسبة الإنفاق قيد التوثيق',exact(unknown).times(100).over(total),'pct');
        note=T('Planning only. Verify the classification and supporting evidence with the applicable authority.','للتخطيط فقط. تحقّق من التصنيف والأدلة وفق متطلبات الجهة المعنية.');
        break;
      }
      default: return error([],'Choose a calculator.','اختر حاسبة.');
    }
    if(rows.some(r=>!Number.isFinite(r.v)||Math.abs(r.v)>MAX))return error([],
      'Check the inputs. This example cannot display values above 10 trillion accurately.',
      'راجع المدخلات. لا يعرض هذا المثال قيمًا تتجاوز عشرة تريليونات بدقة.');
    return {rows,note};
  }
  if(typeof module!=='undefined' && module.exports){module.exports={parse,calculate,limits};return;}
  const root=document.querySelector('.c13');
  if(!root) return;
  const select=root.querySelector('#c13-select');
  const cases=Array.from(root.querySelectorAll('.c13-case'));
  const ar=document.documentElement.lang==='ar';
  const t=(en,arabic)=>ar?arabic:en;
  const formats=new Map();
  function nf(digits) {
    if(!formats.has(digits))formats.set(digits,new Intl.NumberFormat(ar?'ar-SA-u-nu-arab':'en-US',{maximumFractionDigits:digits}));
    return formats.get(digits);
  }
  const number=(v,digits=2)=>nf(digits).format(Math.abs(v)<0.5*Math.pow(10,-digits)?0:v);
  const units={money:t('SAR','ريال'),pct:t('%','٪'),years:t('years','سنة'),units:t('units','وحدة'),days:t('days','يوم'),orders:t('orders','طلبية'),rate:t('per hour','في الساعة'),hours:t('hours','ساعة'),points:t('points','نقطة')};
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
  const formatted=r=>(r.unit==='pct'?percentNumber(r.v,r.display??r.v,n=>number(n,r.digits),r.digits):number(r.display??r.v,r.digits))+(units[r.unit]?' '+units[r.unit]:'');
  const make=(tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;return el;};
  function validate(el) {
    const [min,max,places]=limits[el.dataset.kind];
    const v=parse(el.value,el.dataset.kind);
    const text=places ? t('Use up to '+places+' decimal places.',places===2?'أدخل رقمًا بمنزلتين عشريتين على الأكثر.':'أدخل رقمًا بثلاث منازل عشرية على الأكثر.') : t('Use a whole number.','أدخل عددًا صحيحًا.');
    const range=number(min,3)+' – '+number(max,3);
    const msg=v===null?text+' '+range:'';
    const error=document.getElementById(el.id+'-error');
    error.hidden=!msg;
    error.textContent=msg;
    if(msg)el.setAttribute('aria-invalid','true');
    else el.removeAttribute('aria-invalid');
    return v;
  }
  function update(section) {
    const result=section.querySelector('.c13-numbers');
    const download=section.querySelector('[data-export]');
    const inputs=Array.from(section.querySelectorAll('.c13-field input'));
    const values=Object.fromEntries(inputs.map(el=>[el.dataset.key,validate(el)]));
    const model=calculate(section.id,values,ar);
    section.querySelector('.c13-status').textContent='';
    download.disabled=!!model.message;
    if(model.message) {
      result.replaceChildren(make('p',model.message));
      for(const key of model.fields) {
        const el=inputs.find(input=>input.dataset.key===key);
        el.setAttribute('aria-invalid','true');
        const error=document.getElementById(el.id+'-error');
        error.textContent=model.message;
        error.hidden=false;
      }
      return null;
    }
    const list=document.createElement('dl');
    for(const r of model.rows) {
      const row=document.createElement('div');
      const src=make('dd','');
      const value=make('bdi',formatted(r));
      value.dir=ar?'rtl':'ltr';
      src.append(value);
      row.append(make('dt',r.label),src);
      list.append(row);
    }
    result.replaceChildren(list);
    if(model.note)result.append(make('p',model.note));
    return {inputs,model};
  }
  function exportMemo(section,active) {
    const {inputs,model}=active;
    const find=sel=>section.querySelector(sel).textContent.trim();
    const lines=[
      'Strategic Sourcing Sphere',t('Decision memo','مذكرة قرار')+' | '+find('h2'),
      find('.c13-question'),'',
      t('Calculation for review. No award or compliance decision.','حساب للمراجعة دون قرار ترسية أو حكم بالامتثال.'),
      t('Amounts in Saudi riyals. Figures are rounded for display.','المبالغ بالريال السعودي. القيم مقربة للعرض.'),
      '',t('Findings','النتائج'),...model.rows.map(r=>r.label+' · '+formatted(r)),model.note,
      '',t('Assumptions','الافتراضات'),find('.c13-guide'),...inputs.map(el=>el.labels[0].textContent+' · '+number(parse(el.value,el.dataset.kind),3)),
      '',t('Method and limits','المنهجية والحدود'),find('.c13-formula'),find('.c13-limit'),
      '',t('Confirm before proceeding','ما يلزم التحقق منه قبل المتابعة'),
      t('Evidence and date · ____________________','الدليل والتاريخ · ____________________'),
      t('What could reverse the result? ____________________','ما الذي قد يغيّر النتيجة؟ ____________________'),
      t('Decision and rationale · ____________________','القرار ومبرراته · ____________________'),
      t('Owner and next review · ____________________','المسؤول والمراجعة التالية · ____________________'),
      '',t('Further reading','للقراءة'),...Array.from(section.querySelectorAll('.c13-refs a[rel]'),a=>a.textContent+' · '+a.href)
    ];
    const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;
    a.download='SS-Sphere-'+section.id+'-'+(ar?'ar':'en')+'.txt';
    root.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    section.querySelector('.c13-status').textContent=t('Memo prepared. Check your downloads.','أُعدّت المذكرة. راجع التنزيلات.');
  }
  const picker=root.querySelector('.c13-picker');
  function anchorAtPicker(active){
    if(!active || !picker.offsetHeight)return;
    const delta=active.getBoundingClientRect().top-picker.getBoundingClientRect().top;
    active.style.scrollMarginBlockStart=Math.max(0,delta)+'px';
  }
  if(window.ResizeObserver){
    lifetime.observe(ResizeObserver,()=>anchorAtPicker(cases.find(section=>!section.hidden))).observe(picker);
  }
  function show(id) {
    const active=cases.find(section=>section.id===id)||cases[0];
    select.value=active.id;
    for(const section of cases)section.hidden=section!==active;
  anchorAtPicker(active);
    update(active);
    document.querySelectorAll('a.language').forEach(a=>a.hash=active.id);
    return active;
  }
  for(const section of cases) {
    const inputs=Array.from(section.querySelectorAll('input'));
    let pending;
    section.querySelector('.c13-actions').hidden=false;
    section.querySelector('.c13-result').hidden=false;
    // A blur can add or remove an inline error between pointerdown and click.
    // Keep the layout steady through the browser's click. Let the browser decide whether a
    // click happened, including cancellation, scrolling or releasing elsewhere.
    const actions=section.querySelector('.c13-actions');
    let held=null, deferred=false, settling=0;
    const run=()=>{
      clearTimeout(pending);
      if(settling){clearTimeout(settling);settling=0;held=null;}
      deferred=false;
      return update(section);
    };
    const refresh=()=>{
      if(held===null)run();
      else deferred=true;
    };
    function resume(){
      held=null;
      settling=0;
      if(deferred)run();
    }
    function release(event){
      if(event.pointerId!==undefined && event.pointerId!==held)return;
      window.removeEventListener('pointerup',release,true);
      window.removeEventListener('pointercancel',release,true);
      window.removeEventListener('blur',release);
      // On touch screens the input can lose focus AFTER pointerup, just
      // before click. A real activation runs immediately. A cancelled gesture
      // or release outside still needs to refresh the edits.
      if(event.type==='pointerup'){
        settling=lifetime.later(resume,event.pointerType==='touch'?420:100);
      }else resume();
    }
    actions.addEventListener('pointerdown',event=>{
      if(!event.isPrimary || event.button!==0 || !event.target.closest('button:enabled'))return;
      clearTimeout(settling);
      settling=0;
      held=event.pointerId;
      lifetime.listen(window,'pointerup',release,true);
      lifetime.listen(window,'pointercancel',release,true);
      lifetime.listen(window,'blur',release);
    });
    function restoreExample(){
      if(inputs.some(n=>n.value!==n.defaultValue) && !window.confirm(t(
        'Replace your inputs in this calculator with the example? Your other calculators will keep their figures.',
        'هل تريد استبدال مدخلات هذه الحاسبة بأرقام المثال؟ ستبقى بيانات الحاسبات الأخرى كما هي.'
      )))return;
      for(const input of inputs)input.value=input.defaultValue;
      run();
      inputs[0].focus();
    }
    const check=()=>{
      if(run())section.querySelector('.c13-result h3').focus();
      else (section.querySelector('[aria-invalid="true"]')||section.querySelector('.c13-result h3')).focus();
    };
    section.addEventListener('input',()=>{
      clearTimeout(pending);
      section.querySelector('[data-export]').disabled=true;
      section.querySelector('.c13-status').textContent='';
      pending=lifetime.later(refresh,180);
    });
    section.addEventListener('change',refresh);
    section.addEventListener('keydown',e=>{
      if(e.target.tagName==='INPUT' && e.key==='Enter' && !e.isComposing){e.preventDefault();check();}
    });
    section.querySelector('[data-go]').addEventListener('click',check);
    section.querySelector('[data-reset]').addEventListener('click',restoreExample);
    section.querySelector('[data-export]').addEventListener('click',()=>{
      const selected=run();
      if(!selected)return;
      try{exportMemo(section,selected);}catch{
        section.querySelector('.c13-status').textContent=t('Download unavailable. Print this page instead.','تعذّر التنزيل. يمكنك طباعة الصفحة.');
      }
    });
  }
  root.querySelector('.c13-picker').hidden=false;
  function visit(){
    const section=show(location.hash.slice(1));
    if(location.hash==='#'+section.id){
      requestAnimationFrame(()=>root.querySelector('.c13-picker').scrollIntoView({block:'start'}));
    }
  }
  select.addEventListener('change',()=>{
    const active=show(select.value);
    try{history.replaceState(history.state,'','#'+active.id);}catch{location.hash=active.id;}
  });
  // Mirror the existing worksheet guard, including ordinary modifier-key behavior.
  for(const link of document.querySelectorAll('a.language')) {
    link.addEventListener('click',event=>{
      if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey ||
         event.shiftKey || event.altKey || (link.target && link.target!=='_self'))return;
      const dirty=Array.from(root.querySelectorAll('input')).some(el=>el.value!==el.defaultValue);
      if(dirty && !window.confirm(t('Switching language resets all calculator inputs. Continue?',
          'سيؤدي تغيير اللغة إلى إعادة جميع الحاسبات إلى قيم المثال. هل تريد المتابعة؟')))event.preventDefault();
    });
  }
  lifetime.listen(window,'hashchange',visit);
  visit();
  root.querySelectorAll('.c13-case input[readonly]').forEach(el=>{el.readOnly=false;});
  root.querySelector('.c13-static').remove();
})();

});
