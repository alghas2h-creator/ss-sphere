if(window.Sphere){
(()=>{
'use strict';
/* Narrow bilingual screening rules. Each match retains a source range.
   No translation, legal conclusion, implied actor or automatic approval. */
const Wording=(()=>{
  'use strict';
  const limit=1200;
  const categories=['duty','party','event','deadline','period','quantity','amount','other','condition'];
  const fold=s=>s.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
  const words=[
    ['duty','optional','is not required to|not required to|need not|غير ملزم|لا يلزم|ليس ملزما|ليست ملزمة'],
    ['duty','negative','may not|might not|should not|cannot|can not|ليس من حق|قد لا|لا يمكن|لا يجب|لا ينبغي|لا يلتزم|لا يتعين|لم|لا|لن|not|never|does not|no obligation to'],
    ['duty','prohibition','must not|shall not|must never|is prohibited from|is forbidden to|لا يجوز|ممنوع|يحظر|يلتزم بعدم|يجب عليه الا|لا يسمح|لا يحق|يمنع|يجب الا|يجب ان لا|يتعين الا'],
    ['duty','mandatory','must|shall|is required to|is obliged to|is obligated to|has to|يتعين|يلتزم|يجب|ملزم|ملزمة|تلتزم|يلزم'],
    ['duty','permission','may|is permitted to|is allowed to|يجوز|يحق|يمكن|يسمح'],
    ['duty','advice','should|ينبغي|يفضل'],
    ['party','supplier','supplier|contractor|seller|vendor|المورد|للمورد|البائع|للبائع|المتعاقد|للمتعاقد|المقاول|للمقاول'],
    ['party','buyer','buyer|purchaser|customer|المشتري|للمشتري|العميل|للعميل|الجهة المشترية'],
    ['event','arrival','arrive|arrives|arrived|arrival|deliver|delivers|delivered|delivery|وصول|الوصول|يصل|تصل|تسليم|التسليم|بالتسليم|يسلم|بتسليم|تسلم الى'],
    ['event','dispatch','send|sent|dispatch|dispatched|ship|ships|shipment|shipped|ارسال|الارسال|ترسل|يرسل|شحن|الشحن|بالشحن|بالارسال|يشحن|تشحن|شحنة|بشحن|بارسال'],
    ['event','receipt','receipt|receive|receives|received|الاستلام|بالاستلام|استلام|يستلم|باستلام'],
    ['event','acceptance','acceptance|accept|approval|approved|اعتماد|الاعتماد|القبول|بالقبول|قبول|الموافقة|موافقة'],
    ['event','pay','pay|paid|payment|يدفع|يسدد|الدفع|بالدفع|دفع|سداد|السداد|بالسداد|بسداد|تسدد'],
    ['condition','unless','unless|except|باستثناء|الا اذا|ما لم|عدا'],
    ['condition','conditional','if|provided that|subject to|conditional on|pending|اذا|في حال|في حالة|بشرط|رهنا|شريطة']
  ];
  const unit=[
    ['quantity','kit','kit|kits|طقم|اطقم|طقما'],
    ['quantity','pack','pack|packs|package|packages|عبوة|عبوات|حزمة|حزم'],
    ['quantity','unit','unit|units|وحدة|وحدات'],
    ['quantity','piece','piece|pieces|قطعة|قطع'],
    ['quantity','box','box|boxes|صندوق|صناديق|صندوقا'],
    ['quantity','kg','kilogram|kilograms|kg|كيلوغرام|كيلوجرام|كجم|كغ'],
    ['quantity','ton','tonne|tonnes|طن|اطنان'],
    ['quantity','litre','litre|litres|liter|liters|لتر|لترا|لترات'],
    ['amount','sar','saudi riyals|saudi riyal|sar|ريال سعودي|ريالا سعوديا|ريالات سعودية|ريال|ريالات|ريالا'],
    ['amount','usd','us dollars|us dollar|usd|دولار امريكي|دولارا امريكيا|دولارات امريكية'],
    ['amount','eur','eur|euros|euro|يورو'],
    ['amount','percent','percent|per cent|بالمئة|بالمائة|في المائة|في المئة'],
    ['period','business','business days|working days|business day|working day|يوم عمل|ايام عمل|يوما عمل|يوم عمل واحد|ايام العمل'],
    ['period','calendar','calendar days|calendar day|يوم تقويمي|ايام تقويمية|يوما تقويميا|يوم ميلادي|ايام ميلادية'],
    ['period','days','days|day|يوم|ايام|يوما'],
    ['period','hours','hours|hour|ساعة|ساعات'],
    ['period','weeks','weeks|week|اسابيع|اسبوع|اسبوعا'],
    ['period','months','months|month|اشهر|شهور|شهرا|شهر'],
    ['period','years','years|year|سنة|سنوات|عام|اعوام|عاما']
  ];
  const moment=[
    ['deadline','by','by day|no later than day|not later than day|by the end of day|بحلول اليوم|في موعد اقصاه اليوم|في موعد لا يتجاوز اليوم|في او قبل اليوم|حتي اليوم'],
    ['deadline','on','on day|في اليوم'],
    ['deadline','before','before day|prior to day|قبل اليوم'],
    ['deadline','after','after day|بعد اليوم'],
    ['deadline','day','day|اليوم']
  ];
  const interval=[
    ['period','within','within|خلال|في غضون'],
    ['period','before','before|prior to|قبل'],
    ['period','after','after|بعد'],
    ['period','max','no more than|not more than|بحد اقصي|بما لا يتجاوز'],
    ['period','min','at least|no fewer than|بحد ادني|ما لا يقل عن']
  ];
  const letters=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
    'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
  const ordinals=['','الاول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر',
    'الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرين'];
  function compile(table){
    const byFirst=new Map();
    for(const [cat,code,options] of table)for(const name of options.split('|')){
      const tokens=fold(name).split(' ');
      if(!byFirst.has(tokens[0]))byFirst.set(tokens[0],[]);
      byFirst.get(tokens[0]).push({cat,code,tokens});
    }
    for(const values of byFirst.values())values.sort((a,b)=>b.tokens.length-a.tokens.length);
    return byFirst;
  }
  const actions=compile(words),units=compile(unit),dates=compile(moment),windows=compile(interval);
  const dual=compile([
    ['period','business','يومي عمل|يومين عمل|يومان عمل'],
    ['period','calendar','يومين تقويميين|يومي تقويم|يومان تقويميان'],
    ['period','days','يومين|يومان'],
    ['period','weeks','اسبوعين|اسبوعان'],
    ['period','hours','ساعتين|ساعتان'],
    ['period','months','شهرين|شهران'],
    ['period','years','سنتين|سنتان|عامين|عامان']
  ]);
  const ordinal=compile(ordinals.slice(1).map((w,i)=>['index',String(i+1),w+'|'+letters[i+1]]));
  const errors=s=>{
    if(typeof s!=='string'||s.length>limit)return 'long';
    if(/[\p{Cf}\u034f\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(s))return 'direction';
    if(!/[\p{L}\p{N}]/u.test(s.replace(/[\p{Default_Ignorable_Code_Point}\u0640]/gu,'')))return 'empty';
    return '';
  };
  function analyze(input){
    const data=new Map(categories.map(k=>[k,[]]));
    const tokens=[];
    const pattern=/[+\-−]?[0-9٠-٩۰-۹]+(?:[.,٫٬/:\-][0-9٠-٩۰-۹]+)*(?:[ \u00a0]?[٪%])?|[\p{L}\p{M}]+/gu;
    for(const m of input.matchAll(pattern)){
      const word=fold(m[0]);
      if(word)tokens.push({start:m.index,end:m.index+m[0].length,word,num:/^[+\-−]?\d/.test(word)});
    }
    const gap=(i,j)=>input.slice(tokens[i].end,tokens[j].start);
    function join(i,j){return i>=0&&i<tokens.length&&j>=0&&j<tokens.length&&/^[\s\-‐‑]*$/u.test(gap(i,j));}
    function match(table,i){
      if(i<0||i>=tokens.length)return null;
      const first=tokens[i].word;
      for(const w of first.startsWith('و')?[first,first.slice(1)]:[first]){
        for(const test of table.get(w)||[]){
          const end=i+test.tokens.length;
          if(end>tokens.length)continue;
          if(!test.tokens.every((t,n)=>n===0||tokens[i+n].word===t&&join(i+n-1,i+n)))continue;
          return {code:test.code,cat:test.cat,end};
        }
      }
      return null;
    }
    function note(category,key,i,end,uncertain=false){
      const start=tokens[i].start,last=tokens[end-1].end;
      data.get(category).push({key,start,end:last,text:input.slice(start,last),uncertain});
      return end;
    }
    const count=s=>s.replace(/\s*٪/g,'%').replace(/\s*%/g,'%').replace(/٫/g,'.').replace(/−/g,'-');
    const complex=v=>/[,٬/:\-+]/.test(v)||/^\d+\.\d{3}%?$/.test(v)||!/^(?:0|[1-9]\d*)(?:\.\d+)?%?$/.test(v);
    // Compare plain decimal notation without rounding. Grouping and dates stay for review.
    const normalized=v=>v.replace(/(\.\d*?)0+(?=%?$)/,'$1').replace(/\.(?=%?$)/,'');
    function atNumber(i){
      const token=tokens[i];
      if(!token?.num)return null;
      const value=count(token.word);
      const uncertain=complex(value);
      return {value:uncertain?value:normalized(value),end:i+1,uncertain};
    }
    for(let i=0;i<tokens.length;){
      const head=match(dates,i);
      if(head&&join(head.end-1,head.end)){
        const num=atNumber(head.end)||match(ordinal,head.end);
        if(num){
          const value=num.value??num.code;
          i=note(head.cat,head.code+'|'+value,i,num.end,num.uncertain||head.code==='day'||!/^\d+$/.test(value)||tokens[num.end]?.word==='والعشرين');
          continue;
        }
      }
      const span=match(windows,i);
      const currency=match(units,i);
      const prefix=span||(currency?.cat==='amount'?currency:null);
      const start=prefix&&join(prefix.end-1,prefix.end)?prefix.end:i;
      const two=match(dual,start);
      if(two&&(!prefix||span)){
        i=note('period',(span?span.code+'|':'')+two.code+'|2',i,two.end,two.code==='days');continue;
      }
      const num=atNumber(start);
      if(num){
        const {value,end,uncertain}=num;
        const tail=join(end-1,end)?match(units,end):null;
        const grouped=(tokens[start-1]?.num&&join(start-1,start))||(tokens[end]?.num&&join(end-1,end));
        if(value.endsWith('%')){i=note('amount','percent|'+value.slice(0,-1),i,end,uncertain||!!prefix||!!grouped);continue;}
        if(prefix?.cat==='amount'){
          i=note('amount',prefix.code+'|'+value,i,end,uncertain||!!grouped||!!(tail&&tail.cat==='amount'));continue;
        }
        if(tail){
          const kind=tail.cat==='period'&&span?span.code+'|':'';
          i=note(tail.cat,kind+tail.code+'|'+value,i,tail.end,uncertain||!!grouped||tail.code==='days'||!!span&&tail.cat!=='period');
          continue;
        }
        i=note('other',value,i,end,true);continue;
      }
      const cue=match(actions,i);
      if(cue){
        // "May 10" and "10 May" are dates, not permission.
        if(tokens[i].word==='may'&&((tokens[i+1]?.num&&join(i,i+1))||(i>0&&tokens[i-1].num&&join(i-1,i)))){i++;continue;}
        i=note(cue.cat,cue.code,i,cue.end,cue.cat==='condition'||cue.code==='negative');
        continue;
      }
      i++;
    }
    return data;
  }
  function compare(a,b){
    const left=errors(a)||(!/[a-z]/i.test(a)&&/\p{L}/u.test(a)?'language':'');
    const right=errors(b)||(!/(?=\p{L})\p{Script=Arabic}/u.test(b)&&/\p{L}/u.test(b)?'language':'');
    if(left||right)return {errors:[left,right],rows:[]};
    const x=analyze(a),y=analyze(b);
    const rows=[];
    for(const key of categories){
      const from=x.get(key),to=y.get(key);
      if(!from.length&&!to.length)continue;
      let result='check';
      if(!from.length||!to.length)result='missing';
      else if(from.length===1&&to.length===1&&!from[0].uncertain&&!to[0].uncertain){
        result=from[0].key===to[0].key?'similar':'different';
      }
      rows.push({key,from,to,result});
    }
    const order=['different','missing','check','similar'];
    rows.sort((a,b)=>order.indexOf(a.result)-order.indexOf(b.result));
    const flags=rows.filter(row=>row.result!=='similar').length;
    return {rows,flags};
  }
  return Object.freeze({limit,compare});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Wording;

;
/* Review the original phrases locally. Only fixed questions may be exported. */
(window.SSLanguage?.init||(start=>start({paired:false})))(lifetime=>{
  'use strict';
  const root=document.querySelector('.sp-wording');
  if(!root)return;
  const ar=document.documentElement.lang==='ar',S=window.Sphere;
  const t=(en,arabic)=>ar?arabic:en;
  const n=value=>value.toString().replace(/\d/g,d=>ar?'٠١٢٣٤٥٦٧٨٩'[d]:d);
  const el=id=>root.querySelector('#wd-'+id);
  const txt=(id,value)=>{el(id).textContent=value;};
  const click=(id,handler)=>el(id).addEventListener('click',handler);
  const focus=target=>{target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});};
  const node=(tag,style,text)=>{
    const e=document.createElement(tag);
    if(style)e.className=style;
    if(text)e.textContent=text;
    return e;
  };
  const fields=['en','ar'];
  const example=()=>fields.every(k=>el(k).value===el(k).defaultValue);
  const blank=()=>fields.every(k=>!el(k).value.trim());
  const errors={
    empty:t('Enter an excerpt to compare.','أدخل النص المطلوب مقارنته.'),
    direction:t('Remove hidden formatting characters. Paste plain text or retype the clause.','احذف محارف التنسيق الخفية. الصق النص دون تنسيق أو أعد كتابة البند.'),
    language:t('Check the language of this excerpt.','تأكّد من لغة النص في هذا الحقل.'),
    long:t('Shorten the excerpt to 1,200 characters or fewer.','اختصر النص إلى ١٬٢٠٠ حرف أو أقل.')
  };
  const categories={
    duty:[t('Obligation or permission','إلزام أم إذن؟'),
      t('Is the action required, optional, recommended or prohibited in each version?',
        'هل الفعل واجب أم اختياري أم مستحب أم محظور في كل نسخة؟')],
    party:[t('Responsible party','الطرف المسؤول'),
      t('Who must act, and who has the right to accept or reject the result?',
        'من عليه التنفيذ، ومن يملك حق قبول النتيجة أو رفضها؟')],
    event:[t('Required action','الفعل المطلوب'),
      t('Which event satisfies the obligation, and what record proves it happened?',
        'ما الفعل الذي يفي بالالتزام؟ وما المستند الذي يثبت حصوله؟')],
    deadline:[t('Deadline','الموعد'),
      t('From which date do we count, and is the event due before, on or no later than the stated day?',
        'من أي تاريخ يبدأ العدّ؟ وهل يلزم التنفيذ قبل اليوم المحدد أم فيه أم في موعد أقصاه ذلك اليوم؟')],
    period:[t('Time period','المدة'),
      t('When does the period start and end? Are these working days or calendar days?',
        'متى تبدأ المدة وتنتهي؟ وهل تُحسب بأيام العمل أم بالأيام التقويمية؟')],
    quantity:[t('Quantity and unit','الكمية والوحدة'),
      t('Do both versions specify the same quantity, unit and pack size for the same item?',
        'هل تتطابق الكمية ووحدة القياس وحجم العبوة للصنف نفسه في النسختين؟')],
    amount:[t('Price or percentage','المبلغ أو النسبة'),
      t('Do the amount, currency, decimal separator, tax treatment and percentage basis agree?',
        'هل يتطابق المبلغ والعملة والفاصل العشري والمعالجة الضريبية وأساس احتساب النسبة؟')],
    other:[t('Other figures','أرقام أخرى'),
      t('What does each remaining figure refer to? Confirm dates, calendars, references and units.',
        'إلى ماذا يشير كل رقم متبقٍ؟ تحقّق من التواريخ والتقويم وأرقام المراجع والوحدات.')],
    condition:[t('Conditions and exceptions','الشروط والاستثناءات'),
      t('Which conditions or exceptions change the obligation or the deadline in either version?',
        'ما الشروط أو الاستثناءات التي تغيّر الالتزام أو موعد تنفيذه في أي من النسختين؟')]
  };
  const states={
    missing:t('Found on one side','رُصد في نص واحد'),
    different:t('Different cues','دلالات مختلفة'),
    check:t('Check in context','راجع السياق'),
    similar:t('Similar cues','دلالات متقاربة')
  };
  const always=[
    t('Does either version omit a qualification, exception, definition or attachment?',
      'هل أغفلت أي نسخة قيدًا أو استثناءً أو تعريفًا أو مرفقًا؟'),
    t('Which approved text governs if the versions differ, and who will record the clarification?',
      'أي نص معتمد يُرجع إليه عند الاختلاف؟ ومن سيوثّق الإيضاح؟')
  ];
  let active=null,questions=[];
  const refresh=()=>{
    txt('title',example()?t('Example clause','بند تجريبي'):t('Your excerpts','النصّان'));
    el('reset').hidden=example();
    el('clear').disabled=blank();
    for(const key of fields){
      const length=el(key).value.length;
      txt('length-'+key,n(length)+t(' / 1,200',' من ١٬٢٠٠'));
      el('length-'+key).classList.toggle('wd-long',length>Wording.limit);
    }
  };
  const clean=()=>{
    active=null;questions=[];
    el('checked').checked=false;
    el('results').hidden=true;
    for(const k of ['summary','result','list','questions','notice'])el(k).replaceChildren();
    for(const k of fields){
      el(k).removeAttribute('aria-invalid');
      txt('error-'+k,'');
    }
    refresh();
  };
  function edit(){
    const had=!!active;
    clean();
    if(had)txt('notice',t('The excerpts changed. Compare again for current results.','تغيّر النص. أعد المقارنة لعرض النتيجة الحالية.'));
  }
  function reset(load){
    if(!blank()&&!example()&&!window.confirm(t('Replace both excerpts? Your edits will be lost.','هل تريد استبدال النصّين؟ ستفقد تعديلاتك.')))return;
    for(const k of fields)el(k).value=load?el(k).defaultValue:'';
    el('context').checked=false;
    clean();
    focus(el('en'));
  }
  function sourcePanel(key,items){
    const panel=node('div','wd-source');
    const label=key==='en'?t('English','الإنجليزية'):t('Arabic','العربية');
    panel.append(node('strong','wd-name',label));
    if(!items.length){
      panel.append(node('p','wd-none',t('No phrase recognized','لم ترصد الأداة عبارة')));
      return panel;
    }
    const list=node('ul');
    list.setAttribute('role','list');
    const value=el(key).value,around=el('context').checked;
    for(const item of items.slice(0,6)){
      const entry=node('li');
      entry.dir=key==='en'?'ltr':'rtl';entry.lang=key;entry.translate=false;
      if(around){
        const left=value.slice(0,item.start).split(/\s+/u);
        if(left.length>6)entry.append('… ');
        entry.append(left.slice(-6).join(' '));
      }
      entry.append(node('mark','',item.text));
      if(around){
        const right=value.slice(item.end).split(/\s+/u);
        entry.append(right.slice(0,6).join(' '));
        if(right.length>6)entry.append(' …');
      }
      list.append(entry);
    }
    panel.append(list);
    if(items.length>6)panel.append(node('p','wd-none',
      t('Showing 6 of '+n(items.length)+'. Review all occurrences in the original.',
        'عرض ٦ من '+n(items.length)+' عبارات. راجع جميع المواضع في النص الأصلي.')));
    return panel;
  }
  function evidence(){
    if(!active)return;
    const section=node('div','wd-comparisons');
    for(const row of active.rows){
      const [title,question]=categories[row.key];
      const article=node('article','wd-row');
      article.dataset.result=row.result;
      article.dataset.key=row.key;
      const h=node('h3','',title);
      const heading=node('div','wd-heading');
      heading.append(h,node('span','wd-status',states[row.result]));
      const sides=node('div','wd-columns');
      sides.append(sourcePanel('en',row.from),sourcePanel('ar',row.to));
      article.append(heading,sides);
      if(row.result!=='similar')article.append(node('p','wd-ask',question));
      section.append(article);
    }
    el('list').replaceChildren(section);
  }
  function review(move){
    clean();
    const data=Wording.compare(el('en').value,el('ar').value);
    if(data.errors){
      let first;
      data.errors.forEach((value,i)=>{
        if(!value)return;
        const k=fields[i];
        first??=el(k);
        txt('error-'+k,errors[value]);
        el(k).setAttribute('aria-invalid','true');
      });
      if(move)focus(first);
      return;
    }
    active=data;
    const total=n(data.rows.length),flag=n(data.flags);
    txt('result',!data.rows.length?t('No common terms recognized','لم نرصد ألفاظًا من القائمة'):
      data.flags?t('Review first · '+flag+' of '+total,'أولويات المراجعة · '+flag+' من '+total):
      t('Similar cues still need review','الدلالات المتقاربة تحتاج إلى مراجعة'));
    txt('summary',!data.rows.length?
      t('The rules found no cues in these excerpts. Read both texts in full. No conclusion is possible.',
        'لم ترصد القواعد أي دلالة في هذين النصّين. اقرأ النسختين كاملتين، فلا يمكن استخلاص نتيجة.'):
      t('The highlighted phrases are the exact matches found by the rules. Check the originals for meaning, omissions and exceptions even when the cues look similar.',
        'العبارات المظللة من النصّين كما وردت. راجع المعنى وأي حذف أو استثناء في الأصلين حتى عند تقارب الدلالات.'));
    el('switch').hidden=!data.rows.length;
    evidence();
    questions=data.rows.filter(row=>row.result!=='similar').map(row=>categories[row.key][1]).concat(always);
    el('questions').replaceChildren(...questions.map(q=>node('li','',q)));
    el('checked').checked=true;
    el('results').hidden=false;
    if(move)focus(el('result'));
  }
  function exportQuestions(copy){
    if(!active)return;
    const text=[el('next').textContent,'',...questions.map((q,i)=>n(i+1)+'. '+q)].join('\r\n');
    if(copy)S.copy(text,el('copy'));
    else S.download('SS-Sphere-wording-'+t('EN','AR')+'.txt','\ufeff'+text+'\r\n');
  }
  for(const k of fields)el(k).addEventListener('input',edit);
  click('check',()=>review(true));click('clear',()=>reset(false));click('reset',()=>reset(true));
  click('back',()=>focus(el(ar?'ar':'en')));
  click('copy',()=>exportQuestions(true));click('save',()=>exportQuestions(false));
  el('context').addEventListener('change',evidence);
  S.activate(root);
  el('fallback').hidden=true;
  if(el('checked').checked)review(false);
  else clean();
  lifetime.listen?.(window,'pageshow',e=>{
    if(e.persisted){if(el('checked').checked)review(false);else clean();}
  });
});

})();

}
