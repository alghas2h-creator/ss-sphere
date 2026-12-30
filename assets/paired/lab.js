/* Managed copy of assets/lab.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
  'use strict';
  // One currency. All final totals and ranked scores use two-decimal precision.
  const round = x => Math.round(x * 100) / 100;
  const valid = (value, kind) => {
    const input = value.trim().replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15))
      .replace(/٫/g, '.').replace(/٬/g, ',');
    // Accept conventional thousands groups only. Never silently drop other characters.
    const decimal = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;
    if (!(kind === 'years' ? /^\d+$/ : decimal).test(input)) return null;
    const v = Number(input.replace(/,/g, ''));
    if (kind === 'years') return v >= 1 && v <= 50 ? v : null;
    if (kind === 'score') return v <= 100 ? v : null;
    return v <= 100000000000 && (kind !== 'positive' || v > 0) ? v : null;
  };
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
  function cost(row, years, rate) {
    const pv=present(exact(row.price).plus(row.start),row.run,exact(row.end).minus(row.salvage),years,rate);
    return Object.fromEntries(Object.entries(pv).map(([key,value])=>[key,value.round()]));
  }
  function scenario(rows, weights) {
    const min = Math.min(...rows.map(r => r.quote));
    const scores = rows.map(r => {
      // Quotes may be large linked totals. They have already been rounded
      // once to the nearest halala. Recover cents without a 4-place rescale.
      const price=new Ratio(BigInt(Math.round(min*100))*100n,BigInt(Math.round(r.quote*100)));
      const parts=[price,r.quality,r.service].map((v,i)=>exact(v).times(weights[i]).over(100));
      return {j:r.j,price:price.round(),parts:parts.map(v=>v.round()),
        total:parts.reduce((sum,v)=>sum.plus(v),exact(0)).round()};
    });
    const top=Math.max(...scores.map(r=>r.total));
    return {weights,scores,top,leaders:scores.filter(r=>r.total===top).map(r=>r.j)};
  }
  function sensitivities(rows, weights) {
    const [base,q,s]=weights;
    const ratio=q+s>0?exact(q).over(exact(q).plus(s)):exact(.5);
    return [Math.max(0,exact(base).minus(10).round()),Math.min(100,exact(base).plus(10).round())]
      .filter(p=>p!==base).map(p=>{
        const rest=exact(100).minus(p), quality=rest.times(ratio).round();
        return scenario(rows,[p,quality,rest.minus(quality).round()]);
      });
  }
  // The analytical equality keeps quality and service in proportion.
  // Use cents for linked costs and avoid subtracting almost equal reciprocals.
  function crossing(rows, weights) {
    if(rows.length!==2 || weights[0]===100)return null;
    const [a,b]=rows;
    const cents=x=>BigInt(Math.round(x*100));
    const ca=cents(a.quote), cb=cents(b.quote);
    const price=new Ratio(100n*(cb-ca), ca>cb?ca:cb);
    const merit=exact(a.quality).minus(b.quality).times(weights[1])
      .plus(exact(a.service).minus(b.service).times(weights[2]))
      .over(exact(weights[1]).plus(weights[2]));
    if(price.n*merit.n>=0n)return null;
    const equal=merit.times(100).over(merit.minus(price));
    if(equal.minus(.01).n<0n||equal.minus(99.99).n>0n)return null;
    return {equal:equal.round(),higher:price.n>0n?a.j:b.j,lower:price.n>0n?b.j:a.j};
  }
  const root = document.getElementById('dl');
  if (!root) return;
  const $ = key => document.getElementById('dl-'+key);
  const ar = document.documentElement.lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const nf = new Intl.NumberFormat(ar ? 'ar-SA-u-nu-arab' : 'en-US', {maximumFractionDigits:2});
  const cash = new Intl.NumberFormat(ar ? 'ar-SA-u-nu-arab' : 'en-US', {minimumFractionDigits:2,maximumFractionDigits:2});
  const n = x => nf.format(x);
  const money = x => cash.format(x);
  const names = Array.from($('cost').querySelectorAll('legend'), el => el.textContent);
  const share = x => n(x)+t('%','٪');
  const join = indices => indices.map(i=>names[i]).join(t(' and ',' و'));
  const labels = {
    approved:t('Pass','مستوفٍ'), failed:t('Fail','غير مستوفٍ'),
    cash:t('SAR','ريال'), score:t('Total score','الدرجة الكلية'),
    upfront:t('Paid today','المدفوع اليوم'), recurring:t('Operating costs · present value','القيمة الحالية للتشغيل'),
    end:t('Disposal less resale · present value','القيمة الحالية للتخلص بعد خصم إعادة البيع'),
    final:t('Life-cycle cost · present value','القيمة الحالية لتكلفة دورة الحياة'),
    price:t('Price points','نقاط السعر'), quality:t('Quality points','نقاط الجودة'),
    service:t('Service points','نقاط الخدمة'), delta:t('Above lowest total','الزيادة عن أقل تكلفة'),
    name:t('Supplier','المورّد'),gate:t('Mandatory requirements','المتطلبات الإلزامية'),
    annual:t('Discount rate (%)','معدل الخصم (٪)'),years:t('Years','السنوات'),
    wp:t('Price weight (%)','وزن السعر (٪)'),wq:t('Quality weight (%)','وزن الجودة (٪)'),
    ws:t('Service weight (%)','وزن الخدمة (٪)'),
    excluded:t('Excluded from scoring','خارج التقييم'),
    base:t('Base case','الأوزان الأساسية'), test:t('Sensitivity test','اختبار الحساسية'),
    basis:t('Price basis','أساس السعر'), manual:t('Entered prices','الأسعار المُدخلة'),
    pending:t('Pending','معلّق'), top:t('Highest score','أعلى درجة')
  };
  const rootNotice=t('Illustrative model · verify inputs and applicable evaluation rules before use.','نموذج توضيحي. تحقّق من المدخلات وقواعد التقييم السارية قبل الاستخدام.');
  const gateLabel = j => ({pass:labels.approved,fail:labels.failed,open:labels.pending})[$('gate'+j).value];
  const count = () => Number($('count').value);
  const indices = () => Array.from({length:count()},(_,j)=>j);
  const synced = () => $('sync').checked;
  const costKeys = ['price','start','run','end','salvage'];
  const scoreKeys = ['quote','quality','service'];
  const labelFor = key => $(key).closest('.dl-field').querySelector('label').textContent;
  const forms = ['cost','score'];
  const downloads = {cost:null,score:null};
  const messages = {
    money:t('Use 0 to 100 billion, with up to two decimal places.','أدخل قيمة من صفر إلى ١٠٠ مليار، بمنزلتين عشريتين على الأكثر.'),
    positive:t('Use a positive price up to 100 billion, with up to two decimal places.','أدخل سعرًا موجبًا حتى ١٠٠ مليار، بمنزلتين عشريتين على الأكثر.'),
    score:t('Use 0 to 100, with up to two decimal places.','أدخل قيمة من صفر إلى ١٠٠، بمنزلتين عشريتين على الأكثر.'),
    years:t('Use a whole number from 1 to 50.','أدخل عددًا صحيحًا من ١ إلى ٥٠.')
  };
  function note(field, message) {
    const error = $(field.id.slice(3)+'-error');
    field.setAttribute('aria-invalid', String(Boolean(message)));
    error.hidden = !message;
    error.textContent = message;
  }
  function read(key) {
    const field=$(key);
    const v=valid(field.value,field.dataset.kind);
    note(field, v===null ? messages[field.dataset.kind] : '');
    return v;
  }
  const el = (tag, text, c) => {
    const e = document.createElement(tag);
    if (text!==null) e.textContent = text;
    if (c) e.className = c;
    return e;
  };
  const updateText = (node, s) => { if (node.textContent!==s) node.textContent = s; };
  const issues={cost:null,score:null};
  function reveal(target) {
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  }
  function display(key, text, csv, cards=[], issue=null) {
    issues[key]=issue;
    $(key+'-fix').hidden=!issue;
    downloads[key] = csv;
    $(key+'-csv').disabled=!csv;
    const status=$(key+'-status');
    status.classList.toggle('dl-problem',!csv);
    updateText(status,text);
    $(key+'-results').replaceChildren(...cards);
  }
  function card(j, headline, rows, value, max, emphasis) {
    const node = el('div',null,'dl-out'+(emphasis?' dl-best':''));
    node.append(el('strong', names[j]),el('bdi',headline,'dl-total'));
    if (value!==null && max>0) {
      const bar = el('progress',null);
      bar.max=max;
      bar.value=value;
      bar.setAttribute('aria-hidden','true');
      bar.setAttribute('aria-label',names[j]+' '+headline);
      node.append(bar);
    }
    if(rows.length) {
      const list=el('dl',null);
      for(const [a,b] of rows) {
        const dd=el('dd',null);
        dd.append(el('bdi',b));
        list.append(el('dt',a),dd);
      }
      node.append(list);
    }
    return node;
  }
  function readCosts() {
    const years=read('years'), rate=read('rate');
    const rows=indices().map(j=>Object.fromEntries(costKeys.map(k=>[k,read(k+j)])));
    const invalid = years===null || rate===null || rows.some(r=>Object.values(r).includes(null));
    if(invalid) {
      display('cost',t('Correct the marked cost inputs to compare offers.','صحّح حقول التكلفة المحدّدة للمقارنة بين العروض.'),null,[], $('cost').querySelector('input[aria-invalid=true]:enabled'));
      return null;
    }
    const totals=rows.map(r=>cost(r,years,rate));
    const low=Math.min(...totals.map(v=>v.total)), high=Math.max(...totals.map(v=>v.total));
    const tied=indices().filter(j=>totals[j].total===low);
    let text=t('Lowest present cost for this scope','أقل تكلفة حالية لهذا النطاق')+' · '+join(tied)+' · '+money(low)+' '+labels.cash;
    for(const j of tied){
      if($('gate'+j).value!=='pass')text+=' · '+names[j]+' · '+labels.gate+' · '+gateLabel(j);
    }
    if(low<0)text+=t('. Check whether resale proceeds can exceed total costs.','. تحقّق من إمكانية تجاوز متحصّلات البيع إجمالي التكاليف.');
    const blocks=totals.map((v,j)=>card(j, money(v.total)+' '+labels.cash,[
      [labels.gate,gateLabel(j)], [labels.upfront,money(v.initial)], [labels.recurring,money(v.running)],
      [labels.end,money(v.final)], [labels.delta,money((Math.round(v.total*100)-Math.round(low*100))/100)]],
      low>=0 ? v.total : null, high, v.total===low&&$('gate'+j).value==='pass' ));
    const csv=[[t('Present cost before mandatory checks','القيمة الحالية قبل فحص المتطلبات الإلزامية'),labels.cash],[labels.years,years],[labels.annual,rate],
      [labels.name,labels.gate,...costKeys.map(k=>labelFor(k+'0')),labels.upfront,labels.recurring,labels.end,labels.final,labels.delta],
      ...rows.map((r,j)=>[names[j],gateLabel(j),...costKeys.map(k=>r[k]),totals[j].initial,totals[j].running,
        totals[j].final,totals[j].total,(Math.round(totals[j].total*100)-Math.round(low*100))/100])];
    display('cost',text,csv,blocks);
    return totals;
  }
  function readScores(totals) {
    const weights=['wp','wq','ws'].map(read);
    const sum=round(weights.reduce((a,b)=>a+b,0));
    const validWeights=!weights.includes(null);
    const totalLabel=validWeights
      ? t('Weight total','مجموع الأوزان')+' · '+share(sum)+' / '+share(100)
      : t('Enter a value from 0 to 100 for each weight.','أدخل لكل وزن قيمة بين صفر و١٠٠.');
    updateText($('weight-total'),totalLabel);
    $('weight-total').classList.toggle('dl-unbalanced',!validWeights||sum!==100);
    const remaining=round(100-weights[0]-weights[1]);
    const canBalance=weights[0]!==null && weights[1]!==null && remaining>=0 && remaining!==weights[2];
    $('balance').hidden=!canBalance;
    if(canBalance) updateText($('balance'),t('Set service weight to ','اضبط وزن الخدمة على ')+share(remaining));
    const active=[];
    let pending=false,bad=false;
    for(const j of indices()) {
      const gate=$('gate'+j).value;
      if(gate==='open') pending=true;
      const row={j};
      for(const key of scoreKeys) {
        const input=$(key+j);
        const linked=key==='quote'&&synced();
        input.disabled=gate!=='pass'||linked;
        if(linked){
          input.value=totals ? money(totals[j].total) : '';
          row[key]=totals ? totals[j].total : null;
          note(input,'');
        } else if (gate==='pass') {
          row[key]=read(key+j);
          if(row[key]===null)bad=true;
        } else note(input,'');
      }
      if(gate==='pass') active.push(row);
    }
    const diff=active.some(r=>r.quote!==valid($('price'+r.j).value,'money'));
    $('copy').hidden=synced();
    $('copy').disabled=indices().some(j=>valid($('price'+j).value,'positive')===null);
    const basis=synced() ? labels.final : labels.manual;
    const basisTip=synced()?t('Linked totals update as you edit costs. Uncheck to restore manual prices.','تتغيّر الإجماليات المرتبطة عند تعديل التكاليف. ألغِ التحديد لاستعادة الأسعار اليدوية.'):
      diff?t('Some evaluated prices differ from the purchase prices above. Check your adjustments or copy the latest purchase prices.','تختلف بعض أسعار التقييم عن أسعار الشراء أعلاه. تحقّق من التعديلات أو انسخ أحدث أسعار الشراء.'):
      t('Prices are entered separately. Changes in the first tool do not carry over automatically.','تُدخَل الأسعار بصورة مستقلة. لا تنتقل تعديلات الأداة الأولى تلقائيًا.');
    updateText($('notice'),basisTip);
    const stop=(text,target)=>display('score',text,null,[],target);
    if(!validWeights || bad) return stop(t('Correct the marked scores, prices or weights.','صحّح الدرجات أو الأسعار أو الأوزان المحدّدة.'),$('score').querySelector('input[aria-invalid=true]:enabled'));
    if(sum!==100) return stop(t('Weights must add to 100%. Current total is ','يجب أن يبلغ مجموع الأوزان ١٠٠٪. المجموع الحالي ')+share(sum)+'.',$('wp'));
    if(pending) {
      const j=indices().find(i=>$('gate'+i).value==='open');
      return stop(names[j]+t(' · Scoring is paused until all mandatory evidence is reviewed.',' · يتوقّف التقييم حتى تكتمل مراجعة أدلة المتطلبات الإلزامية.'),$('gate'+j));
    }
    if(active.length<2) return stop(t('At least two suppliers must pass for a comparison.','تتطلّب المقارنة استيفاء مورّدين على الأقل للمتطلبات.'),$('gate'+indices().find(i=>$('gate'+i).value!=='pass')));
    if(synced() && (!totals || active.some(r=>r.quote<=0))) {
      const row=active.find(r=>r.quote<=0);
      return stop(t('Check the cost model. Each eligible supplier needs a positive total for price scoring.','راجع نموذج التكلفة. يجب أن تكون تكلفة كل مورّد مستوفٍ موجبة لحساب درجة السعر.'),issues.cost || $('price'+row.j));
    }
    const base=scenario(active,weights), tests=sensitivities(active,weights);
    const changes=tests.some(x=>x.leaders.join()!==base.leaders.join());
    const headline=basis+' · '+labels.top+' · '+join(base.leaders)+' · '+money(base.top)+' / '+n(100)+' · '+
      (changes ? t('The lead changes when the price weight shifts.','تتغيّر الصدارة عند تعديل وزن السعر.') :
        t('The lead holds at the tested weights.','تبقى الصدارة كما هي عند الأوزان المختبَرة.'));
    const blocks=indices().map(j=>{
      const v=base.scores.find(a=>a.j===j);
      if(!v)return card(j,labels.excluded,[[labels.gate,labels.failed]],null,100,false);
      return card(j, money(v.total)+' / '+n(100),[
        [labels.price,money(v.parts[0])],[labels.quality,money(v.parts[1])],[labels.service,money(v.parts[2])]],
        v.total,100,base.leaders.includes(j));
    });
    const sensitivity=el('div',null,'dl-scenarios');
    sensitivity.append(el('strong',labels.test));
    for(const test of tests) {
      const text=t('Price weight ','وزن السعر ')+share(test.weights[0])+' · '+test.scores.map(v=>
        names[v.j]+' '+money(v.total)).join(' / ')+' · '+labels.top+' '+join(test.leaders);
      sensitivity.append(el('p',text));
    }
    const threshold=crossing(active,weights);
    let insight='';
    if(threshold){
      const high=names[threshold.higher],low=names[threshold.lower],rate=share(threshold.equal);
      insight=t('At about '+rate+' price weight the two scores cross. Below that point '+low+' leads. Above it '+high+' leads. This estimate holds the other weights in proportion and ignores rounding.',
        'تتساوى الدرجتان تقريبًا عندما يبلغ وزن السعر '+rate+'. دون هذه النسبة يتصدّر '+low+'، وفوقها يتصدّر '+high+'. يفترض التقدير ثبات النسبة بين الوزنَين الآخرين ولا يراعي التقريب.');
      sensitivity.append(el('p',insight,'dl-threshold'));
    }
    blocks.push(sensitivity);
    const csv=[[labels.score,100],[labels.basis,synced()?labels.final:labels.manual],
      [labels.name,labels.gate,...scoreKeys.map(k=>labelFor(k+'0')),labels.price,labels.quality,labels.service,labels.score],
      ...indices().map(j=>{
        const row=active.find(a=>a.j===j), v=base.scores.find(a=>a.j===j);
        return v?[names[j],labels.approved,row.quote,row.quality,row.service,...v.parts,v.total]:[names[j],labels.failed];
      }),[],['',labels.wp,labels.wq,labels.ws, ...active.map(r=>names[r.j]),labels.top],
      ...[base,...tests].map((s,j)=>[j?labels.test:labels.base,...s.weights,...s.scores.map(r=>r.total),join(s.leaders)])];
    if(insight)csv.push([insight]);
    display('score',headline,csv,blocks);
  }
  const checkboxes=Array.from(root.querySelectorAll('.dl-checks input'));
  function check() {
    const checked=checkboxes.filter(c=>c.checked).length;
    updateText($('progress'),t('Verified items','البنود التي تم التحقّق منها')+' · '+n(checked)+' / '+n(checkboxes.length));
  }
  const manual=[0,1,2].map(j=>$('quote'+j).value);
  let wasLinked=false;
  if(lifetime)lifetime.manual=()=>synced()?Object.fromEntries(manual.map((v,i)=>['dl-quote'+i,v])):{};

  function clearEvidence() {
    if (!checkboxes.some(c=>c.checked)) return;
    checkboxes.forEach(c=>c.checked=false);
    $('recheck').hidden=false;
    check();
  }
  function refresh(ev) {
    if (ev && !checkboxes.includes(ev.target)) clearEvidence();
    if (ev && checkboxes.includes(ev.target)) $('recheck').hidden=true;
    root.querySelectorAll('[data-supplier]').forEach(node=>{
      node.hidden=node.disabled=Number(node.dataset.supplier)>=count();
    });
    if(synced()!==wasLinked){
      for(let j=0;j<3;j++){
        const v=$('quote'+j);
        if(synced())manual[j]=v.value;
        else v.value=manual[j];
      }
      wasLinked=synced();
    }
    readScores(readCosts());
    check();
  }
  function save(key,sheet) {
    if(!downloads[key])return;
    // CSV includes normalized numbers and fixed labels only.
    const rows=[['Strategic Sourcing Sphere','https://ss-sphere.com/'],[rootNotice],...downloads[key]];
    if(sheet)return sheet('SS-Sphere-'+key+'-'+(ar?'ar':'en')+'.csv',rows);
    const csv=rows.map(row=>row.map(v=>typeof v==='number'?String(v):'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    const a=el('a',null);
    a.href=url;
    a.download='SS-Sphere-'+key+'-'+(ar?'ar':'en')+'.csv';
    root.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  $('balance').addEventListener('click',()=>{
    const a=valid($('wp').value,'score'),b=valid($('wq').value,'score');
    if(a===null || b===null || round(a+b)>100) return;
    $('ws').value=n(round(100-a-b));
    clearEvidence(); refresh(); reveal($('ws'));
  });
  for(const key of forms) {
    $(key+'-fix').addEventListener('click',()=>{ if(issues[key]) reveal(issues[key]); });
    $(key).addEventListener('submit',e=>{
      e.preventDefault(); refresh();
      reveal(issues[key] || $('view-'+key));
    });
    $(key).addEventListener('reset',e=>{
      const changed=checkboxes.some(c=>c.checked) || (key==='score' && synced()) ||
        Array.from($(key).querySelectorAll('input[type=text]')).some(v=>v.value!==v.defaultValue) ||
        Array.from($(key).querySelectorAll('select')).some(v=>!v.selectedOptions[0].defaultSelected);
      if(changed && !window.confirm(t('Restore the example for this tool and clear the checklist?','هل تريد استعادة مثال هذه الأداة ومسح اختيارات قائمة التحقّق؟'))) {
        e.preventDefault();
        return;
      }
      clearEvidence(); if(key==='score')wasLinked=false;
      lifetime.later(refresh,0);
    });
    $(key+'-csv').addEventListener('click',()=>save(key));
    window.SphereBooks?.attach($(key+'-csv'),sheet=>save(key,sheet));
  }
  $('copy').addEventListener('click',()=>{
    if(synced())return;
    if(!window.confirm(t('Replace the manually entered prices with the current purchase prices?','هل تريد استبدال الأسعار المُدخلة يدويًا بأسعار الشراء الحالية؟')))return;
    clearEvidence();
    for(const j of indices())$('quote'+j).value=$('price'+j).value;
    refresh();
  });
  root.addEventListener('input',refresh);
  root.addEventListener('change',refresh);
  $('uncheck').addEventListener('click',()=>{checkboxes.forEach(c=>c.checked=false);check();});
  document.querySelectorAll('a.language').forEach(a=>a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0||e.defaultPrevented)return;
    const changed = synced() || checkboxes.some(b=>b.checked) ||
      Array.from(root.querySelectorAll('input[type=text]')).some(v=>v.value!==v.defaultValue) ||
      Array.from(root.querySelectorAll('select')).some(v=>!v.selectedOptions[0].defaultSelected);
    if(changed&&!window.confirm(t('Switching language will clear your edits. Continue?','سيؤدي تغيير اللغة إلى مسح التعديلات. هل تريد المتابعة؟')))e.preventDefault();
  }));
  lifetime.listen(window,'pageshow',()=>refresh());
  refresh();
  document.querySelectorAll('main [data-wait]').forEach(el=>{
    el.disabled=false;
    el.removeAttribute('data-wait');
  });
  root.querySelectorAll('form[inert]').forEach(form=>form.removeAttribute('inert'));
  root.querySelector('.dl-static').remove();
})();

});
