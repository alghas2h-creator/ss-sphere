/* Managed copy of assets/front.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ar = document.documentElement.lang === 'ar';
  const t = (a,b) => ar ? b : a;
  const n = new Intl.NumberFormat(t('en','ar-SA-u-nu-arab'));
  const format = v => n.format(v);
  const codes = new Set('boq cap cpo eoq fte grn jd pqq roi raci kpi moq ncr npv otif po pr rfi rfp rfq rop sla sow tco uom vfm'.split(' '));
  function normalize(s) {
    return s.normalize('NFKD').toLowerCase()
      .replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu,'')
      .replace(/[ٱأإآ]/g,'ا').replace(/[ىی]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه')
      .replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
      .replace(/\b(?:[a-z]\.\s*){1,3}[a-z]\b\.?/g,s=>s.replace(/[.\s]/g,''))
      .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  function stem(w) {
    if(w.endsWith('s') && codes.has(w.slice(0,-1))) return w.slice(0,-1);
    return w.replace(/^[وبف]?ال(?=[ء-ي]{3})/,'');
  }
  const words = s => normalize(s).split(' ').filter(Boolean).map(stem);
  const strict = k => /^[a-z]{1,2}$|^\d+$/.test(k) || codes.has(k);
  // Only complete tokens can match PR, PO or KPI. Substrings remain useful
  // when searching longer phrases in either language.
  function matches(text,k) {
    return strict(k) ? text.includes(' '+k+' ') : text.includes(k);
  }
  const padded = text => ' '+words(text).join(' ')+' ';
  function prepare(raw) {
    return raw.filter(r => Array.isArray(r) && r.length >= 6 &&
      r.slice(0,3).every(v=>typeof v==='string' && v.trim()) &&
      /^\/(?:[a-z0-9-]+\/)*(?:#[a-z0-9-]+)?$/i.test(r[0]))
      .map(([href,group,label,fields,kind,archive])=>{
        const [title,text,aliases]=fields;
        if(typeof title!=='string'||typeof text!=='string'||!Array.isArray(aliases)||
           !aliases.every(v=>typeof v==='string')||
           (archive&&(!Array.isArray(archive)||archive.length!==3)))throw new Error('Missing fields');
        return {href:'/ss-sphere'+href,group,label,title,text,aliases,kind,archive,description:''};
      });
  }
  function rank(index,parts) {
    if(!parts.length) {
      const quick=['decision/','ai/','audit/','templates/','roadmap/','insights/','hub/','contact/'];
      return quick.map(path=>index.find(r=>r.href===t('/ss-sphere/','/ss-sphere/ar/')+path)).filter(Boolean);
    }
    const phrase=' '+parts.join(' ')+' ', rows=[];
    const needsCalculation=parts.some(k=>/^(?:calculators?|حاسبه|حاسبات)$/.test(k));
    const needsFile=parts.some(k=>/^(?:templates?|downloads?|workbooks?|xlsx|excel|word|docx|وورد|ورد|اكسل|نموذج|نماذج|قالب|قوالب|تحميل|تنزيل)$/.test(k));
    for(const r of index){
      if(!parts.every(k=>matches(r.text,k))) continue;
      const codeHit=parts.some(k=>codes.has(k) && r.aliases.includes(' '+k+' '));
      const term=parts.length===1 && codes.has(parts[0]) && r.href.includes('/dictionary/#') && r.title.includes(phrase);
      const score=(r.title===phrase?230:r.aliases.includes(phrase)?190:term?155:codeHit?135:
        r.title.startsWith(phrase)?60:r.title.includes(phrase)?42:0)
        + parts.reduce((v,k)=>v+(matches(r.title,k)?8:0)+(r.text.includes(' '+k+' ')?4:0),0)
        + (r.href.includes('/library/')?0:2)
        + (r.kind==='tool'?7:0) + (r.href.endsWith('/decision/')?7:0)
        + (r.href.includes('/templates/#') && r.aliases.includes(phrase) ? 16 : 0)
        + (r.href.includes('/dictionary/#') && r.aliases.includes(phrase) ? 16 : 0);
      const requested=(needsCalculation && r.href.includes('/calculators/#')) ||
         (needsFile && r.kind==='template' && /\/(?:workbooks|templates)\/#/.test(r.href));
      rows.push({r,score:score+(requested?64:0)});
    }
    rows.sort((a,b)=>b.score-a.score);
    return rows.map(hit=>hit.r);
  }
  // One insertion, deletion, substitution or adjacent swap. Never alter
  // short codes or expand a typo if the exact query already has matches.
  function oneEdit(a,b){
    if(Math.abs(a.length-b.length)>1 || a===b)return false;
    let i=0;
    while(i<a.length && a[i]===b[i])i++;
    if(a.length!==b.length)
      return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }
  let vocabulary, spelling;
  function correction(index,parts){
    if(!parts.some(k=>k.length>=5&&!strict(k)))return null;
    if(!vocabulary){
      vocabulary=new Map();
      for(const spec of spelling.split(' ')){
        const [key,label=key]=spec.split(':');
        vocabulary.set(key,label);
      }
    }
    for(const [i,term] of parts.entries()){
      if(term.length<5 || strict(term) || vocabulary.has(term) || !/^\p{L}+$/u.test(term))continue;
      for(const [word,label] of vocabulary){
        if(!oneEdit(term,word))continue;
        const amended=parts.slice(); amended[i]=word;
        const rows=rank(index,amended);
        if(rows.length)return {parts:amended,rows,label};
      }
    }
    return null;
  }
  function emphasize(el,label,parts) {
    if(!parts.length){el.textContent=label;return;}
    for(const word of label.split(/([\p{L}\p{M}\p{N}\u0640]+)/u)){
      if(!word)continue;
      const text=padded(word);
      if(parts.some(k=>matches(text,k))){
        const mark=document.createElement('mark');
        mark.textContent=word;el.append(mark);
      } else el.append(word);
    }
  }
  const dialog=$('finder5'), open=$('find-open'),input=$('find5'),results=$('find-list'),status=$('find-status');
  const pageSize=12;
  let index, loading=false;
  function action(label,fn) {
    const b=document.createElement('button');
    b.type='button';b.className='find-action';b.textContent=label;
    b.setAttribute('aria-controls','find-list');b.addEventListener('click',fn);
    return b;
  }
  const destinations=new Map();
  for(const [path,queries] of [
    ['savings/', ['calculate savings','procurement savings calculator','savings calculator','net savings','savings calculation','cost savings','calculate cost savings','حساب الوفورات','حساب التوفير','حساب الوفر','حاسبة الوفورات','حاسبة التوفير','وفورات المشتريات','صافي الوفورات','حساب وفورات المشتريات','احتساب الوفورات']],
    ['compare/', ['compare offers','offer comparison','compare quotes','compare prices','compare bids','delivered cost','compare delivered costs','مقارنة العروض','قارن العروض','مقارنة الأسعار','مقارنة عروض الأسعار','قارن عرضين','مقارنة التكلفة']],
    ['decision/', ['decision memo','offer decision memo','bid decision memo','مذكرة القرار','مذكرة الترسية']],
    ['gcc/', ['Etimad','Etimad tenders','Saudi public tenders','منصة اعتماد','اعتماد','منافسات اعتماد','local content','Saudi local content','المحتوى المحلي','المحتوى المحلي السعودي']],
    ['dashboard/', ['dashboard','procurement dashboard','procurement KPI dashboard',
      'لوحة التحكم','لوحة المشتريات','لوحة الأداء','لوحة المؤشرات','لوحة مؤشرات المشتريات',
      'لوحة تحكم المشتريات','لوحة أداء المشتريات','لوحة مؤشرات أداء المشتريات']],
    ['procurement-journey/', ['procurement journey','procurement process','procurement lifecycle','procurement stages','RACI','RACI matrix','responsibility matrix','SLA','service level agreement','رحلة المشتريات','مراحل المشتريات','دورة المشتريات','إجراءات المشتريات','مصفوفة المسؤوليات','توزيع المسؤوليات','مستوى الخدمة','اتفاقية مستوى الخدمة']],
    ['procurement-maturity/', ['maturity','procurement maturity','maturity assessment','individual assessment','organisation maturity','organization maturity','organizational assessment','organisational assessment','organizational maturity','organisational maturity','تقييم النضج','نضج المشتريات','تقييم نضج المشتريات','تقييم فردي','تقييم مؤسسي','تقييم المؤسسة','نضج المؤسسة','النضج المؤسسي']],
    ['dashboard/#suppliers', ['supplier dashboard','suppliers dashboard','supplier performance dashboard','لوحة الموردين','لوحة المورّدين','لوحة أداء الموردين','مؤشرات الموردين']],
    ['dashboard/#spend', ['spend dashboard','spending dashboard','لوحة الإنفاق','لوحة المصروفات','لوحة تحليل الإنفاق']],
    ['dashboard/#competition', ['competition dashboard','competition','single bidder','لوحة المنافسة','المنافسة','عرض وحيد']],
    ['dashboard/#contracts', ['contract dashboard','contracts dashboard','contract coverage','لوحة العقود','تغطية العقود','التغطية بالعقود']],
    ['dashboard/#value', ['value dashboard','savings dashboard','لوحة القيمة','لوحة الوفورات']],
    ['dashboard/#local', ['local content dashboard','Saudi local content dashboard','لوحة المحتوى المحلي','لوحة المحتوى المحلي السعودي']],
    ['dashboard/#people', ['manpower','workforce','workload','capacity','buyer capacity','workforce dashboard','manpower dashboard','القوى العاملة','عبء العمل','أعباء العمل','الطاقة الاستيعابية','لوحة القوى العاملة','لوحة الكوادر']],
    ['sourcing-studio/', ['sourcing studio','استوديو التوريد','أستوديو المشتريات','ستوديو التوريد']],
    ['sourcing-studio/rfp/', ['RFP','request for proposal','request for proposals','RFP builder',
      'طلب تقديم عروض','طلب تقديم العروض','إعداد طلب عروض','إعداد طلب تقديم عروض']],
    ['excellence/', ['procurement excellence','procurement excellence library','excellence library',
      'مكتبة التميز في المشتريات','مكتبة تميز المشتريات','التميز في المشتريات']],
    ['about/', ['CV','executive CV','executive profile','السيرة الذاتية','الملف التنفيذي']],
    ['portfolio/', ['portfolio','leadership portfolio','ملف الإنجازات','محفظة الإنجازات']]
  ]){
    for(const query of queries)destinations.set(words(query).join(' '),t('/ss-sphere/','/ss-sphere/ar/')+path);
  }
  const localQueries=new Set(['local content','Saudi local content','المحتوى المحلي','المحتوى المحلي السعودي'].map(q=>words(q).join(' ')));
  function render() {
    if(!index)return;
    let parts=words(input.value), rows=rank(index,parts), label='';
    const query=parts.join(' '), destination=destinations.get(query);
    if(destination){
      const priority=[destination];
      if(localQueries.has(query))priority.push(t('/ss-sphere/','/ss-sphere/ar/')+'dashboard/#local');
      const matches=priority.map(href=>index.find(r=>r.href===href)).filter(Boolean);
      rows=[...matches,...rows.filter(r=>!priority.includes(r.href))];
    }
    if(!rows.length && parts.length>0 && parts.length<=8){
      const suggestion=correction(index,parts);
      if(suggestion)({parts,rows,label}=suggestion);
    }
    results.replaceChildren();results.scrollTop=0;
    let count=0;
    function page() {
      const start=count;
      const frag=document.createDocumentFragment();
      let first;
      for(const r of rows.slice(start,start+pageSize)){
        const a=document.createElement('a'),b=document.createElement('bdi'),small=document.createElement('span');
        a.href=r.href;small.dir='auto';small.textContent=r.group;
        emphasize(b,r.label,parts);
        a.append(b,small);frag.append(a);
        if(!first)first=a;
        count++;
      }
      if(count<rows.length) {
        const more=action(t('Show more results','عرض المزيد من النتائج'),()=>{more.remove();page();});
        frag.append(more);
      }
      results.append(frag);
      status.textContent=!parts.length?t('Quick links','روابط سريعة'):rows.length?
        t('Showing '+count+' of '+rows.length+' matches','عرض '+format(count)+' من '+format(rows.length)+' نتيجة'):
        t('No match. Try one keyword, an abbreviation or the other language.','لا توجد نتائج. جرّب كلمة واحدة أو اختصارًا أو اللغة الأخرى.');
      if(label)status.textContent=t('Closest match “'+label+'”. ','أقرب تطابق «'+label+'». ')+status.textContent;
      if(start && first)first.focus();
    }
    page();
  }
  // Android and iOS may keep the layout viewport full-height while showing
  // the keyboard. Fit the dialog to the visible area without restricting zoom.
  const viewport=window.visualViewport;
  function fit() {
    if(!viewport || !dialog.open)return;
    const small=viewport.scale===1 && viewport.height+64<window.innerHeight;
    dialog.classList.toggle('find-fit',small);
    dialog.classList.toggle('find-short',small && viewport.height<380);
    if(small){
      dialog.style.setProperty('--find-top',Math.round(viewport.offsetTop)+'px');
      dialog.style.setProperty('--find-height',Math.floor(viewport.height)+'px');
    }
  }
  // Search and the library consume the very same local index. Validate a matched
  // revision first so cached assets cannot silently mix two releases.
  let pending;
  const revision='8c715d92e1bd8283';
  async function load(){
    if(index)return index;
    if(pending)return pending;
    pending=(async()=>{
      const stop=new AbortController(), timer=lifetime.later(()=>stop.abort(),12000);
      try{
        const res=await fetch(t('/ss-sphere/assets/v/finder-en-2a92c3d6a9e4fd054750.json','/ss-sphere/assets/v/finder-ar-fd718aacfc304a91dd2e.json'),{
          credentials:'same-origin',mode:'same-origin',referrerPolicy:'no-referrer',
          redirect:'error',signal:stop.signal
        });
        if(!res.ok)throw new Error('Missing index');
        const rows=await res.json();
        const stamp=rows?.[0]?.[6];
        if(stamp?.version!==revision || stamp.count!==rows.length || !Array.isArray(rows))
          throw new Error('Catalog revision mismatch');
        if(stamp.language!==t('en','ar')||typeof stamp.spelling!=='string'||!stamp.spelling)
          throw new Error('Catalog language or spelling mismatch');
        spelling=stamp.spelling;
        const data=prepare(rows);
        if(!data.length || data.length!==rows.length)throw new Error('Incomplete index');
        index=data;
        return data;
      }finally{clearTimeout(timer);}
    })();
    try{return await pending;}finally{pending=null;}
  }
  window.SSFinder=Object.freeze({load,words,rank,correction,padded,matches,revision});
  async function show(){
    if(!dialog.open)dialog.showModal();
    fit();input.focus();input.select();
    if(index){render();return;}
    if(loading)return;
    loading=true;results.replaceChildren();
    status.textContent=t('Loading search…','جارٍ تحميل البحث…');
    try{
      await load();render();
    }catch{
      status.textContent=t('Could not verify the latest index. Retry or browse the links below.','تعذّر التحقّق من أحدث فهرس. أعد المحاولة أو تصفّح الروابط أدناه.');
      results.replaceChildren(action(t('Try again','أعد المحاولة'),show));
    }finally{loading=false;}
  }
  if(dialog && open && typeof dialog.showModal==='function'){
    open.setAttribute('aria-haspopup','dialog');
    open.setAttribute('aria-controls','finder5');
    input.setAttribute('enterkeyhint','search');
    const hint=document.createElement('p');
    hint.id='find-hint';hint.className='visually-off';
    hint.textContent=t('Down arrow to browse. Escape clears the search field, then closes the window.',
      'استخدم السهم لأسفل لاستعراض النتائج. يمسح مفتاح الهروب نص البحث، ثم يغلق النافذة.');
    input.after(hint);input.setAttribute('aria-describedby',hint.id);
    input.setAttribute('aria-controls','find-list');
    results.setAttribute('role','region');
    results.setAttribute('aria-label',t('Search results','نتائج البحث'));
    open.addEventListener('click',show);
    $('find-close').addEventListener('click',()=>dialog.close());
    lifetime.listen(viewport,'resize',fit);
    lifetime.listen(viewport,'scroll',fit);
    dialog.addEventListener('click',e=>{
      if(e.target.closest('a'))dialog.close();
      if(e.target===dialog){
        const box=dialog.getBoundingClientRect();
        if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
      }
    });
    input.addEventListener('input',render);
    lifetime.listen(document,'keydown',e=>{
      if((e.metaKey||e.ctrlKey)&&(e.key.toLowerCase()==='k'||e.code==='KeyK')&&!e.altKey&&!e.isComposing){e.preventDefault();show();}
    });
    dialog.addEventListener('keydown',e=>{
      if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
      const current=document.activeElement;
      if(e.key==='Escape' && current===input && input.value){
        e.preventDefault();e.stopPropagation();input.value='';render();return;
      }
      if(current===input&&e.key==='Enter'&&words(input.value).length){
        e.preventDefault();results.querySelector('a')?.click();return;
      }
      if((current!==input&&!results.contains(current))||!['ArrowDown','ArrowUp'].includes(e.key))return;
      const choices=[input,...results.querySelectorAll('a, button')];
      const pos=choices.indexOf(current);
      if(pos===0&&e.key==='ArrowUp')return;
      e.preventDefault();
      choices[Math.min(choices.length-1,pos+(e.key==='ArrowDown'?1:-1))].focus();
    });
  }else if(open)open.hidden=true;
  const q=$('term-q'), cat=$('term-cat');
  if(q){
    const entries=Array.from(document.querySelectorAll('.term5'),row=>[row,
      padded(Array.from(row.querySelectorAll('summary strong, summary bdi, p'),el=>el.textContent).join(' '))]);
    const apply=()=>{
      const tokens=words(q.value);
      let count=0;
      for(const [row,text] of entries){
        row.hidden=Boolean(cat.value&&row.dataset.stage!==cat.value)||tokens.some(x=>!matches(text,x));
        if(!row.hidden)count++;
      }
      $('term-count').textContent=count?t('Terms shown · '+count,'المصطلحات المعروضة · '+format(count)):
        t('No match. Reset the stage or try a shorter term.','لا توجد نتيجة. جرّب اختيار كل المراحل أو استخدم كلمة أقصر.');
    };
    function clean(){q.value='';cat.value='';apply();}
    $('term-reset').addEventListener('click',()=>{
      entries.forEach(([el])=>el.open=false);clean();q.focus();
      history.replaceState(history.state,'',location.pathname);
      document.querySelectorAll('a.language').forEach(a=>a.hash='');
    });
    q.addEventListener('input',apply);cat.addEventListener('change',apply);apply();
    const focusTerm=()=>{
      if(!/^#term-\d+$/.test(location.hash))return;
      const row=$(location.hash.slice(1));if(!row)return;
      clean();row.open=true;row.querySelector('summary').focus({preventScroll:true});row.scrollIntoView({block:'center'});
    };
    // Returning to a filtered term at the current hash won't fire hashchange.
    lifetime.listen(document,'click',e=>{
      const link=e.target.closest('a');
      if(link && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        location.hash && link.href===location.href) focusTerm();
    });
    lifetime.listen(window,'hashchange',focusTerm);focusTerm();
    lifetime.listen(window,'beforeprint',()=>{for(const [el] of entries){el.dataset.was=String(el.open);el.open=true;}});
    lifetime.listen(window,'afterprint',()=>{for(const [el] of entries)el.open=el.dataset.was==='true';});
  }
  function langAnchor(){
    if(['library','contact'].includes(document.body.dataset.page))return;
    if(location.hash&&!/^#[a-z0-9-]+$/i.test(location.hash))return;
    if(location.hash&&!$(location.hash.slice(1)))return;
    document.querySelectorAll('a.language').forEach(a=>a.hash=location.hash);
  }
  langAnchor();lifetime.listen(window,'hashchange',langAnchor);
})();

});
