(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ar = document.documentElement.lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const lang = ar ? 'ar-SA-u-nu-arab' : 'en';
  const translateLinks = document.querySelectorAll('a.language');
  const menu = document.querySelector('.menu'), nav = $('nav');
  const media = window.matchMedia('(max-width:66em)');
  function toggle(open, focus=false) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('show', open);
    if(!open) nav.querySelectorAll('details[open]').forEach(d=>d.open=false);
    if (focus) (open ? nav.querySelector('summary, a') : menu).focus();
  }
  // A user can enlarge text without triggering the viewport breakpoint.
  // Switch to the same disclosure navigation before labels start wrapping.
  const row=menu.closest('.navrow');
  let mobile, layoutFrame;
  function queueLayout() {
    if (!layoutFrame) layoutFrame=requestAnimationFrame(() => {
      layoutFrame=0;
      if (row.isConnected) place();
    });
  }
  function place() {
    const rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
    const fit=!media.matches && row.clientWidth<56*rem;
    const compact=fit || media.matches;
    row.classList.toggle('fit13',fit);
    row.classList.toggle('tight13',compact && rem>17 && innerWidth<35*rem);
    if(compact===mobile)return;
    mobile=compact;
    const inNav=nav.contains(document.activeElement);
    const onToggle=document.activeElement===menu;
    if (compact) menu.parentElement.after(nav);
    else menu.parentElement.before(nav);
    toggle(false);
    if(inNav || onToggle)(compact ? menu : nav.querySelector('summary, a')).focus({preventScroll:true});
  }
  place();
  media.addEventListener('change',place);
  if(window.ResizeObserver) new ResizeObserver(queueLayout).observe(row);
  else window.addEventListener('resize',place);
  document.documentElement.classList.add('nav-ready');
  menu.addEventListener('click',()=>toggle(!nav.classList.contains('show'),true));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && nav.classList.contains('show') && !nav.querySelector('details[open]')) toggle(false,true);
  });
  function outside(e) {
    if(nav.classList.contains('show') && !nav.contains(e.target) && !menu.contains(e.target)) toggle(false);
  }
  document.addEventListener('focusin',outside);
  document.addEventListener('click',outside);
  document.querySelectorAll('[data-print]').forEach(button=>button.addEventListener('click',()=>window.print()));
  // Only same-tab language changes can discard the current page's edits.
  function guardLanguageSwitch(hasEdits, warning){
    translateLinks.forEach(link=>link.addEventListener('click',e=>{
      if(e.defaultPrevented || e.button!==0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey ||
         (link.target && link.target!=='_self'))return;
      if(hasEdits() && !window.confirm(warning))e.preventDefault();
    }));
  }

  // Desk filters are local. Carry only a validated public issue year across
  // languages. Leave book and individual story anchors untouched.
  const journalYear=$('year7');
  if(journalYear && $('issues7')){
    document.addEventListener('DOMContentLoaded',()=>{
      const fragment=/^#year-(\d{4})$/;
      function syncYear(){
        const year=journalYear.value;
        const hash=/^\d{4}$/.test(year)?'#year-'+year:'';
        if((hash || fragment.test(location.hash)) && location.hash!==hash){
          try{history.replaceState(history.state,'',location.pathname+location.search+hash);}catch{}
        }
        translateLinks.forEach(a=>{
          if(hash || fragment.test(a.hash))a.hash=hash;
        });
      }
      function applyYear(){
        const y=fragment.exec(location.hash)?.[1];
        if(y){
          journalYear.value=Array.from(journalYear.options).some(o=>o.value===y)?y:'';
          journalYear.dispatchEvent(new Event('change',{bubbles:true}));
        }else syncYear();
      }
      journalYear.addEventListener('change',syncYear);
      $('reset7')?.addEventListener('click',syncYear);
      window.addEventListener('hashchange',applyYear);
      applyYear();
    });
  }

  const calc=$('calc');
  if(calc){
    const result=$('res'), ratio=$('ratio'), fields=['n','k','m'].map($);
    const edited=()=>fields.some(f=>f.value!==f.defaultValue);
    const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:2});
    const count=new Intl.NumberFormat(lang);
    const n=v=>count.format(v);
    function wholeNumber(field){
      const digits=field.value.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0) & 15)).replace(/٬/g,',');
      if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(digits))return NaN;
      const value=Number(digits.replace(/,/g,''));
      return value<=1000000000 ? value : NaN;
    }
    function worksheetLinks(){
      const hash=location.hash==='#worksheet' || edited() ? '#worksheet' : '';
      translateLinks.forEach(link=>{link.hash=hash;});
    }
    function calculate(){
      worksheetLinks();
      const [total,closed,reopened]=fields.map(wholeNumber);
      const range=t('Enter a whole number from 0 to 1,000,000,000.','أدخل عددًا صحيحًا من ٠ إلى ١٬٠٠٠٬٠٠٠٬٠٠٠.');
      const errors=['', '', ''];
      if(!Number.isFinite(total) || total===0)
        errors[0]=t('Enter a whole number of orders due from 1 to 1,000,000,000.','أدخل عددًا صحيحًا للطلبات المستحقة من ١ إلى ١٬٠٠٠٬٠٠٠٬٠٠٠.');
      if(Number.isNaN(closed))errors[1]=range;
      else if(total>0 && closed>total)
        errors[1]=t('On-time closures cannot exceed orders due.','لا يمكن أن تتجاوز الطلبات المغلقة في موعدها عدد الطلبات المستحقة.');
      if(Number.isNaN(reopened))errors[2]=range;
      else if(reopened>closed)
        errors[2]=t('Reopened orders cannot exceed those closed on time.','لا يمكن أن يتجاوز عدد الطلبات المعاد فتحها عدد الطلبات المغلقة في موعدها.');
      fields.forEach((f,i)=>{
        f.setAttribute('aria-invalid',String(Boolean(errors[i])));
        f.setCustomValidity(errors[i]);
      });
      const error=errors.find(Boolean);
      result.classList.toggle('fail',Boolean(error));
      if(ratio)ratio.hidden=Boolean(error);
      if(error){result.textContent=error;return;}
      const fraction=(closed-reopened)/total;
      if(ratio)ratio.value=fraction*100;
      const rate=document.createElement('bdi');
      const points=Math.round((closed-reopened)*10000/total);
      rate.dir='ltr';
      rate.textContent=(points===0 && closed>reopened)?'<'+percent.format(.0001)
        :(points===10000 && closed-reopened<total)?'>'+percent.format(.9999)
        :percent.format(points/10000);
      result.replaceChildren(rate,t(n(closed-reopened)+' of '+n(total)+' closed on time and stayed closed for 30 days.',n(closed-reopened)+' من '+n(total)+' أُغلقت في موعدها ولم يُعَد فتحها خلال ٣٠ يومًا.'));
    }
    fields.forEach(f=>{
      f.setAttribute('aria-describedby','res');
      f.autocomplete='off';
    });
    calc.noValidate=true;
    calc.addEventListener('input',calculate);
    calc.addEventListener('submit',e=>{
      e.preventDefault();
      calculate();
      fields.find(f=>!f.validity.valid)?.focus();
    });
    calc.addEventListener('reset',()=>setTimeout(calculate,0));
    window.addEventListener('hashchange',worksheetLinks);
    window.addEventListener('pageshow',calculate);
    guardLanguageSwitch(edited,t(
      'Switching languages will reset your numbers to the example. Switch languages?',
      'سيعيد تغيير اللغة أرقام المثال الأصلي ويمحو تعديلاتك. هل تريد تغيير اللغة؟'
    ));
    calculate();
  }
  const form=$('inquiry');
  if(form){
    const qs=new URLSearchParams(location.search), topic=$('subject'), message=$('message'), feedback=$('feedback');
    const submit=form.querySelector('button[type=submit]');
    const requested=qs.get('topic') || '';
    const topicValue=requested==='collaboration'?'partnerships':requested==='advisory'?'consulting':requested;
    const title=qs.get('book');
    if([...topic.options].some(o=>o.value===topicValue))topic.value=topicValue;
    const bookNames={
      '4':t('Procurement Unveiled','المشتريات من المفاهيم الأساسية إلى الاستراتيجيات المتقدمة'),
      '5':t('Fundamentals of Contract Drafting','المبادئ الأساسية لصياغة العقود'),
      '6':t('AlGhamdi’s Laws','قوانين الغامدي'),
      '8':t('Contracts, Procurement and Supply Chain Dictionary','قاموس العقود والمشتريات وسلاسل الإمداد'),
      '9':t('Saudi Local Content Playbook','دليل المحتوى المحلي في السعودية'),
      '10':t('Procurement Concepts','مفاهيم المشتريات'),
      '11':t('Guide to Saudi Laws and Regulations in English','دليل الأنظمة واللوائح السعودية بالإنجليزية'),
      '12':t('Guide to Saudi Laws and Regulations in Arabic','دليل الأنظمة واللوائح السعودية بالعربية'),
      '13':t('Building Connections','بناء جسور التعاون')
    };
    const hasBook=Object.hasOwn(bookNames,title);
    const bookPrompt=hasBook ? t('I would like to ask about ','أودّ الاستفسار عن إصدار ')+bookNames[title]+'. ' : '';
    let autoMessage='';
    const details=[$('fullname'),$('email'),$('org')];
    guardLanguageSwitch(
      ()=>details.some(f=>f.value.trim()) || (message.value!==autoMessage && Boolean(message.value.trim())),
      t('Switching languages will discard your unsent form entries. Switch languages?',
        'سيؤدي تغيير اللغة إلى حذف ما أدخلته في النموذج قبل إرساله. هل تريد تغيير اللغة؟')
    );
    const tips={
      consulting:t("Tell me what you buy, when you must decide and which assumption worries you. Leave out supplier names and bids.","اذكر نوع المشتريات وموعد القرار والافتراض الذي يثير قلقك، دون ذكر أسماء المورّدين أو تفاصيل عروضهم."),
      training:t("Share the audience, group size, language, time available and one task people should be able to perform afterward.","اذكر الفئة المستهدفة وعدد المشاركين واللغة والوقت المتاح ومهمة واحدة تريد أن يتقنها الفريق بعد الورشة."),
      recruitment:t("Describe the team, the work that is falling behind and the role under consideration. Omit candidate names and résumés.","صف فريقك والأعمال المتأخرة والدور الذي تفكّر فيه. تجنّب إرسال أسماء المرشحين أو سيرهم الذاتية."),
      speaking:t("Send the event date, location or online format, audience, language and speaking time.","اذكر موعد الفعالية ومكانها أو منصّتها والفئة المستهدفة واللغة والمدة المخصّصة للمشاركة."),
      volunteering:t("Tell me your study or career stage, whether you are asking for a group and one skill you want to practice.","اذكر مرحلتك الدراسية أو المهنية، وهل تطلب الإرشاد لنفسك أم لمجموعة، ومهارة تودّ التدرّب عليها."),
      philanthropy:t("Describe the program, the purchase and its deadline. Leave out beneficiary, donor and supplier details.","صف البرنامج والمشتريات المطلوبة وموعد التسليم، دون ذكر بيانات المستفيدين أو المتبرّعين أو المورّدين."),
      entrepreneurship:t("Share the product category, launch date, approximate demand and biggest supply constraint. Use rounded figures.","اذكر فئة المنتج وموعد الإطلاق وحجم الطلب التقريبي وأهم عائق أمام التوريد."),
      partnerships:t("Share the research question, intended audience, proposed contribution and preferred output. Describe available data without sending records.","اذكر سؤال البحث والجمهور والمساهمة المقترحة والمخرج المطلوب. صف البيانات المتاحة دون إرسال السجلات."),
      publications:t('Include the title and the edition or format you need.','اذكر العنوان والإصدار أو الصيغة المطلوبة.'),
      collaboration:t('Tell me about your research or what you hope to achieve together.','عرّفني ببحثك أو الهدف من التعاون.'),
      privacy:t('Describe your request or the page that was difficult to use. Leave out identity documents and sensitive information.','صِف طلبك أو الصفحة التي صَعُب استخدامها. تجنّب وثائق الهوية والبيانات الحساسة.'),
      other:t('Please describe the question and include any important dates.','اذكر سؤالك وأي تواريخ مهمة.')
    };
    const initial=$('brief').textContent;
    function setTopic(){
      // Replace only the exact prompt that we supplied. Preserve visitor edits.
      if(message.value===autoMessage){
        autoMessage=topic.value==='publications' ? bookPrompt : '';
        message.value=autoMessage;
        if(message.getAttribute('aria-invalid')==='true')validate(message);
      }
      $('brief').textContent=tips[topic.value] || initial;
      translateLinks.forEach(a=>{
        const u=new URL(a.href);u.search='';
        if(topic.value)u.searchParams.set('topic',topic.value);
        if(topic.value==='publications' && hasBook)u.searchParams.set('book',title);
        a.href=u.href;
      });
    }
    const required=Array.from(form.querySelectorAll('[required]'));
    const errors={
      fullname:t('Enter your name.','أدخل اسمك.'),
      email:t('Enter a valid email address.','أدخل عنوان بريد إلكتروني صحيحًا.'),
      subject:t('Choose a topic.','اختر موضوعًا.'),
      message:t('Enter your message.','اكتب رسالتك.')
    };
    function validate(f) {
      const valid=!!f.value.trim() && f.validity.valid;
      const id='err-'+f.id, old=$(id);
      const hints=(f.getAttribute('aria-describedby')||'').split(' ').filter(h=>h && h!==id);
      f.setAttribute('aria-invalid',String(!valid));
      if(valid)old?.remove();
      else {
        if(!old){
          const note=document.createElement('span');note.className='error-note';note.id=id;
          note.textContent=errors[f.id];f.after(note);
        }
        hints.push(id);
      }
      f.setAttribute('aria-describedby',hints.join(' '));
      return valid;
    }
    setTopic();
    topic.addEventListener('change',setTopic);
    const sample=$('draft6');
    const draftBody=$('draft-body'), mailLink=$('open-draft'), status=$('copy-status');
    const warning=document.createElement('span');
    warning.id='draft-warning';warning.setAttribute('role','status');
    message.after(warning);
    message.setAttribute('aria-describedby',((message.getAttribute('aria-describedby')||'')+' '+warning.id).trim());
    function preview(){
      const draft=sphereDraft(Object.fromEntries(new FormData(form)),topic.selectedOptions[0].textContent,form.dataset.mail,ar);
      const long=draft.href.length>1900;
      const hint=long?t('After reviewing, copy your message and paste it into the email draft. Only the address and subject will open automatically.','بعد المراجعة، انسخ رسالتك وألصقها في مسودة البريد. سيظهر عنوان المستلم والموضوع فقط تلقائيًا.'):'';
      if(warning.textContent!==hint)warning.textContent=hint;
      return {draft,long};
    }
    document.addEventListener('DOMContentLoaded',preview);
    function resetDraft(){
      preview();
      sample.hidden=true;feedback.textContent='';draftBody.textContent='';status.textContent='';
      mailLink.href='mailto:'+form.dataset.mail;
    }
    $('edit-draft').addEventListener('click',()=>{resetDraft();message.focus();});
    $('copy-draft').addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText(draftBody.textContent);
        status.textContent=t('Copied. Paste the message in your email app and send it to the address shown.','نُسخت الرسالة. ألصقها في تطبيق البريد وأرسلها إلى العنوان الموضّح.');
      } catch{
        const range=document.createRange();range.selectNodeContents(draftBody);
        const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
        status.textContent=t('Select Copy from your device menu.','اختر «نسخ» من قائمة جهازك.');
      }
    });
    form.noValidate=true;
    form.addEventListener('input',e=>{
      if(e.target.getAttribute('aria-invalid')==='true') validate(e.target);
      resetDraft();
    });
    topic.addEventListener('change',resetDraft);
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const bad=required.filter(f=>!validate(f));
      if(bad.length){bad[0].focus();return;}
      const {draft,long}=preview();
      draftBody.textContent=draft.subject+'\n\n'+draft.text;
      mailLink.href=long ? draft.href.split('&body=')[0] : draft.href;
      $('mail-tip').textContent=long ? t('This message is long. Copy it first, then paste it into the addressed draft.','الرسالة طويلة. انسخها أولًا ثم ألصقها في مسودة البريد الموجّهة إليّ.') : t('If the email app does not open, copy your message and use the address above.','إذا لم يفتح تطبيق البريد، انسخ رسالتك واستخدم العنوان أعلاه.');
      $('copy-draft').parentNode.insertBefore(long?$('copy-draft'):mailLink,long?mailLink:$('copy-draft'));
      status.textContent='';sample.hidden=false;
      feedback.textContent=long ? t('Copy your message first. Only the address and subject fit in the email link. Paste your text before sending.','انسخ رسالتك أولًا. رابط البريد يتّسع للعنوان والموضوع فقط. ألصق النص في المسودة قبل إرسالها.') : t('One step left. Send from your email app to complete the inquiry.','بقيت خطوة واحدة. أرسل الرسالة من تطبيق البريد لإتمام الطلب.');
      feedback.focus();feedback.scrollIntoView({block:'start'});
    });
    $('preview-inquiry').disabled=false;
  }
  document.documentElement.classList.add('ready');
})();

(() => {
 const ar = document.documentElement.lang === 'ar', page = document.body.dataset.page;
 if(!['careers','lab','staffing','templates','toolkit'].includes(page)) return;
 const nav = document.querySelectorAll('a.language');
 function preserve(){
   const key=location.hash.slice(1);
   if(key && !document.getElementById(key))return;
   nav.forEach(a=>a.hash=key);
 }
 window.addEventListener('hashchange',preserve);preserve();
 if(page==='careers'){
   const fields = document.querySelectorAll('#compare input');
   nav.forEach(a=>a.addEventListener('click',e=>{
     if(!e.ctrlKey && !e.metaKey && [...fields].some(el=>el.value!==el.defaultValue) &&
      !confirm(ar?'ستُمسح أرقام المقارنة عند تغيير اللغة. هل تريد المتابعة؟':'Switching languages will clear your salary inputs. Continue?')) e.preventDefault();
   }));
 }
 const btns=[...document.querySelectorAll('[data-phase]')], panels=[...document.querySelectorAll('[data-stage]')];
 if(!panels.length)return;
 function select(key){
   btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.phase===key)));
   let shown=0;
   panels.forEach(a=>{a.hidden=key!==''&&a.dataset.stage!==key;if(!a.hidden)shown++});
   const n=x=>x.toLocaleString(ar?'ar-SA-u-nu-arab':'en');
   document.getElementById('tpl-count').textContent=ar?
     'عدد النماذج المعروضة '+n(shown)+' من '+n(panels.length)+'، وكل نموذج متاح بالعربية والإنجليزية.':
     'Showing '+n(shown)+' of '+n(panels.length)+' templates. Each is available in English and Arabic.';
 }
 btns.forEach(b=>b.addEventListener('click',()=>{
   if(location.hash) {history.replaceState(null,'',location.pathname);preserve()}
   select(b.dataset.phase);
 }));
 select('');
 window.addEventListener('hashchange',()=>{select('');document.getElementById(location.hash.slice(1))?.scrollIntoView()});
})();

(()=>{
  const example=document.querySelector('main details.sf-case');
  if(!example)return;
  let wasOpen=null;
  addEventListener('beforeprint',()=>{
    if(wasOpen===null)wasOpen=example.open;
    example.open=true;
  });
  addEventListener('afterprint',()=>{
    if(wasOpen!==null)example.open=wasOpen;
    wasOpen=null;
  });
})();
