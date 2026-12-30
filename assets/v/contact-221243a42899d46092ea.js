/* The two document versions are ordinary crawlable URLs. On same-tab language
 * activation only, request the other public page and rebind its local behavior.
 * Visitor values move directly between form controls, never through a URL,
 * browser store, document string, network payload or history state object. */
(() => {
  'use strict';
  const route = document.body.dataset.page;
  if (!/^(assessment|lab|staffing|calculators|contact|careers|cases|renewal-memo|decision|workbench)$/.test(route)) return;
  const modules = [];
  const fields = 'main input,main textarea,main select';
  const head = 'meta[name="description"],meta[property],meta[name^="twitter:"],link[rel="canonical"],link[rel="alternate"],script[type="application/ld+json"]';
  let pending;
  function makeScope(paired) {
    const aborter = new AbortController(), signal = aborter.signal;
    return {
      paired,
      listen(target,type,listener,opts) {
        if (!target) return;
        if (paired && type === 'DOMContentLoaded') {
          listener(new Event(type));
          return;
        }
        target.addEventListener(type,listener,{...(typeof opts==='boolean'?{capture:opts}:opts),signal});
      },
      observe(Observer,...args) {
        const watcher = new Observer(...args);
        signal.addEventListener('abort',()=>watcher.disconnect(),{once:true});
        return watcher;
      },
      later(callback,delay,...args) {
        return setTimeout(()=>{if(!signal.aborted) callback(...args);},delay);
      },
      close(){aborter.abort();}
    };
  }
  let active = makeScope(false);
  window.SSLanguage = Object.freeze({init(setup){ modules.push(setup); setup(active); }});

  function moveValues(oldPage,newPage) {
    const from = Array.from(oldPage.querySelectorAll(fields));
    const to = Array.from(newPage.querySelectorAll(fields));
    const hidden = active.manual?.() || {};
    if (from.length !== to.length) throw new Error('Control mismatch');
    from.forEach((source,i)=>{
      const target = source.id ? newPage.getElementById(source.id) : to[i];
      if (!target || source.id!==target.id || source.type!==target.type || source.nodeName!==target.nodeName)
        throw new Error('Control mismatch');
      if (source.type==='checkbox' || source.type==='radio') target.checked=source.checked;
      else if (source.nodeName==='SELECT') {
        target.value=source.value;
        if (source.value!==target.value) throw new Error('Option unavailable');
      } else if (Object.hasOwn(hidden,source.id)) target.value=hidden[source.id];
      else if (source.value!==source.defaultValue || source.type==='textarea') target.value=source.value;
    });
    const disclosures=[...oldPage.querySelectorAll('main details')];
    newPage.querySelectorAll('main details').forEach((d,i)=>{
      const orig=d.id?oldPage.getElementById(d.id):disclosures[i];
      if (orig) d.open=orig.open;
    });
  }

  async function change(link) {
    const language=document.documentElement.lang==='ar'?'en':'ar';
    const path=(language==='ar'?'/ss-sphere/ar/':'/ss-sphere/')+route+'/';
    const request=new AbortController();
    pending=request;
    const deadline=setTimeout(()=>request.abort(),12000);
    link.setAttribute('aria-busy','true');
    try {
      // Never fetch the original link's search string or any input-derived URL.
      const response=await fetch(path,{mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:request.signal});
      if (!response.ok) throw new Error('Language page unavailable');
      const page=new DOMParser().parseFromString(await response.text(),'text/html');
      if (request.signal.aborted || !link.isConnected) return;
      if (page.documentElement.lang!==language || page.body.dataset.page!==route ||
          !page.querySelector('main') || !page.querySelector('a.language') ||
          page.querySelector('base,body iframe,body object,body embed')) throw new Error('Unexpected page');
      page.body.querySelectorAll('script').forEach(node=>node.remove());
      const fragment=(link.hash||'').slice(1);
      const hash=/^[a-z][a-z0-9-]*$/.test(fragment) && page.getElementById(fragment)?'#'+fragment:'';
      const result = document.getElementById('feedback')?.dataset.state;
      const publication = active.getPublication?.();
      const widget=route==='decision'?'decision':route==='workbench'?'tools':null;
      const app=widget&&(widget==='decision'?window.SSDecision:window.SSTools);
      const host=widget&&document.getElementById(widget);
      if(widget){
        if(!host || !page.getElementById(widget) || typeof app?.setLanguage!=='function')
          throw new Error('Language component unavailable');
      }else moveValues(document,page);
      const oldY=window.scrollY;
      const anchor=[...document.querySelectorAll('main [id]')].find(el=>{
        const box=el.getBoundingClientRect();
        return box.top>=48 && box.top<innerHeight && box.height>0 && page.getElementById(el.id);
      });
      const anchorTop=anchor?.getBoundingClientRect().top;
      // Only public route and section markers can enter browser history.
      history.replaceState(null,'',path+hash);
      active.close();
      active=makeScope(true);
      active.publication=publication;
      document.documentElement.lang=language;
      document.documentElement.dir=language==='ar'?'rtl':'ltr';
      document.title=page.title;
      document.head.querySelectorAll(head).forEach(el=>el.remove());
      document.head.append(...page.head.querySelectorAll(head));
      if(widget) page.getElementById(widget).replaceWith(host);
      document.body.replaceWith(page.body);
      if(widget)app.setLanguage(language);
      modules.forEach(init=>init(active));
      if(result) active.showInquiryStatus?.(result);
      const focusTarget=link.id==='ssd-lang'?document.getElementById('ssd-lang'):document.querySelector('a.language:not([hidden])');
      if(focusTarget) focusTarget.focus({preventScroll:true});
      requestAnimationFrame(()=>{
        const current=anchor&&document.getElementById(anchor.id);
        const y=oldY<50?0:current&&current.getClientRects().length?window.scrollY+current.getBoundingClientRect().top-anchorTop:oldY;
        window.scrollTo({top:y,behavior:'instant'});
      });
    } catch (err) {
      if (!link.isConnected) throw err;
      let msg=document.getElementById('lang-retry');
      if(!msg){
        msg=document.createElement('span'); msg.id='lang-retry'; msg.setAttribute('role','alert');
        link.after(msg);
      }
      msg.textContent = document.documentElement.lang==='ar'
        ?'تعذّر تغيير اللغة. احتفظنا بمدخلاتك. حاول مرة أخرى.'
        :'Could not switch languages. Your entries are still here. Try again.';
    } finally {
      clearTimeout(deadline);
      link.removeAttribute('aria-busy');
      if (request===pending) pending=null;
    }
  }
  window.addEventListener('pagehide',()=>pending?.abort());
  document.addEventListener('click',e=>{
    const link=e.target.closest('a.language,#ssd-lang');
    if(!link || e.defaultPrevented || e.button!==0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey ||
       (link.target && link.target!=='_self') || (link.id!=='ssd-lang'&&link.origin!==location.origin)) return;
    if(!/^https?:$/.test(location.protocol))return;
    e.preventDefault(); e.stopPropagation();
    if(!pending && !document.querySelector('#inquiry[aria-busy=true]')) change(link);
  },true);
})();

;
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

;
/* Managed copy of assets/site.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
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
  lifetime.listen(media,'change',place);
  if(window.ResizeObserver) lifetime.observe(ResizeObserver,queueLayout).observe(row);
  else lifetime.listen(window,'resize',place);
  document.documentElement.classList.add('nav-ready');
  menu.addEventListener('click',()=>toggle(!nav.classList.contains('show'),true));
  lifetime.listen(document,'keydown',e=>{
    if(e.key==='Escape' && nav.classList.contains('show') && !nav.querySelector('details[open]')) toggle(false,true);
  });
  function outside(e) {
    if(nav.classList.contains('show') && !nav.contains(e.target) && !menu.contains(e.target)) toggle(false);
  }
  lifetime.listen(document,'focusin',outside);
  lifetime.listen(document,'click',outside);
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
    lifetime.listen(document,'DOMContentLoaded',()=>{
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
      lifetime.listen(window,'hashchange',applyYear);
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
    calc.addEventListener('reset',()=>lifetime.later(calculate,0));
    lifetime.listen(window,'hashchange',worksheetLinks);
    lifetime.listen(window,'pageshow',calculate);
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
    const requested=lifetime?.paired ? topic.value : qs.get('topic') || '';
    const topicValue=requested==='collaboration'?'partnerships':requested==='advisory'?'consulting':requested;
    const title=lifetime.publication?.id ?? qs.get('book');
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
    let autoMessage=lifetime.publication?.automatic===false ? null : '';
    if(lifetime.publication?.automatic)message.value='';
    lifetime.getPublication=()=>hasBook ? {id:title, automatic:message.value===autoMessage} : null;
    const details=[$('fullname'),$('email'),$('org')];
    guardLanguageSwitch(
      ()=>details.some(f=>f.value.trim()) || (message.value!==autoMessage && Boolean(message.value.trim())),
      t('Switching languages will discard your unsent form entries. Switch languages?',
        'سيؤدي تغيير اللغة إلى حذف ما أدخلته في النموذج قبل إرساله. هل تريد تغيير اللغة؟')
    );
    const tips={
      consulting:t("Tell me what you buy, when you must decide and which assumption worries you. Leave out supplier names and bids.","اذكر نوع المشتريات وموعد القرار والافتراض الذي يثير قلقك، دون ذكر أسماء المورّدين أو تفاصيل عروضهم."),
      training:t("Share the audience, group size, language, time available and one task people should be able to perform afterward.","اذكر الفئة المستهدفة وعدد المشاركين واللغة والوقت المتاح ومهمة واحدة تريد أن يتقنها الفريق بعد الورشة."),
      leadership:t("For a CPO or other leadership role, you can share the mandate, reporting line and location. Leave out confidential details and candidate documents.","يمكنك توضيح نطاق المسؤولية والارتباط التنظيمي ومقر العمل، دون ذكر معلومات سرية أو إرفاق مستندات تخص المرشحين."),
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
      const valid=/[^\s\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\u0640]/u.test(f.value) && f.validity.valid && (f.type !== 'email' || f.value.split('@').pop().includes('.'));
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
    // Runs inside the paired contact page's form initializer (see contact.py).
    const label = submit.textContent;
    const counter = $('message-count');
    const summary = $('inquiry-errors');
    const direct = document.querySelector('.contact aside a[href^="mailto:"]');
    const count = () => {
      // Use the same units the browser uses for maxlength, even for emoji.
      const remaining = message.maxLength - message.value.length;
      const value = remaining.toLocaleString(lang);
      counter.dataset.remaining = String(remaining);
      counter.toggleAttribute('data-low', remaining <= 100);
      counter.textContent = t(value + (remaining === 1 ? ' character left' : ' characters left'),
                              'الأحرف المتبقية ' + value);
    };
    const showErrors = invalid => {
      const links = invalid.map(field => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = '#' + field.id;
        link.textContent = errors[field.id];
        link.addEventListener('click', event => {
          event.preventDefault();
          field.focus();
          field.scrollIntoView({block: 'center'});
        });
        item.append(link);
        return item;
      });
      summary.querySelector('ul').replaceChildren(...links);
      summary.hidden = !links.length;
    };
    count();
    topic.addEventListener('change', count);
    lifetime.listen(window, 'pageshow', () => { setTopic(); count(); });
    const states = {
      sending: t('Sending…', 'جارٍ الإرسال…'),
      success: t('Thank you. Your inquiry was submitted. No further action is needed.',
                 'شكرًا لك. تم إرسال استفسارك ولا يلزمك أي إجراء آخر.'),
      error: t('We couldn’t confirm delivery. Your message may still arrive. Sending it again could create a duplicate. Your text is still here if you need a copy.',
               'تعذّر تأكيد الإرسال. قد تصل رسالتك لاحقًا، وقد يؤدي إرسالها من جديد إلى وصول نسختين. أبقينا النص هنا لتتمكّن من نسخه.')
    };
    const copyMessage = () => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-inquiry';
      button.textContent = t('Copy message text', 'نسخ نص الرسالة');
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(message.value);
          button.textContent = t('Message text copied', 'نُسخ نص الرسالة');
        } catch {
          button.textContent = t('Use Copy on your device', 'اختر «نسخ» من قائمة الجهاز');
          message.focus();
          message.select();
        }
      });
      return button;
    };
    const show = state => {
      feedback.dataset.state = state;
      feedback.classList.toggle('fail', state === 'error');
      feedback.textContent = states[state] || '';
      if (state === 'sending') {
        feedback.textContent = t('Please keep this page open. Confirmation can take a minute or two.',
                                 'يُرجى إبقاء الصفحة مفتوحة. قد يستغرق تأكيد الإرسال دقيقة أو دقيقتين.');
        feedback.scrollIntoView({block:'nearest'});
      }
      if (state === 'error' && direct) {
        // Never put the visitor's message, email or topic in a mailto URL.
        const link = direct.cloneNode(true);
        link.dir = 'ltr';
        feedback.append(document.createElement('br'), t('Direct email ', 'البريد المباشر '), link);
        if (message.value.trim()) feedback.append(copyMessage());
      }
      submit.textContent = state === 'sending' ? states.sending : label;
    };
    lifetime.showInquiryStatus = show;
    form.noValidate = true;
    form.addEventListener('input', event => {
      if (event.target === message) count();
      if (event.target.getAttribute('aria-invalid') === 'true') {
        validate(event.target);
        showErrors(required.filter(field => field.getAttribute('aria-invalid') === 'true'));
      }
      if (!submit.disabled) show('');
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      // A language fetch replaces the form. Do not start a delivery mid-switch.
      if (submit.disabled || document.querySelector('a.language[aria-busy=true]')) return;
      const invalid = required.filter(field => !validate(field));
      showErrors(invalid);
      if (invalid.length) { invalid[0].focus(); return; }
      if ($('website').value) { show('error'); feedback.focus(); return; }

      const title = topic.selectedOptions[0].textContent.trim();
      const fields = new URLSearchParams({
        name: $('fullname').value.trim(),
        email: $('email').value.trim(),
        topic: title,
        message: message.value.trim(),
        _subject: 'SS Sphere | ' + title,
        _honey: ''
      });
      if ($('org').value.trim()) fields.set('organization', $('org').value.trim());
      const controls = Array.from(form.elements).filter(field => !field.disabled);
      controls.forEach(field => { field.disabled = true; });
      form.setAttribute('aria-busy', 'true');
      show('sending');
      const controller = new AbortController();
      // Delivery may outlast a short mobile request. Wait for confirmation
      // without prompting a duplicate or reporting a premature failure.
      const slow = setTimeout(() => {
        feedback.textContent = t('Still waiting for confirmation. Keep this page open. There’s no need to send again.',
                                 'ما زلنا ننتظر تأكيد الإرسال. أبقِ الصفحة مفتوحة ولا تُعد الإرسال.');
        feedback.scrollIntoView({block:'nearest'});
      }, 20000);
      // A valid bilingual submission can take longer than 90 seconds.
      // This is one POST throughout. Neither progress notice initiates a retry.
      const delayed = setTimeout(() => {
        feedback.textContent = t('This is taking longer than usual. Your message may already be on its way. Please leave this tab open for confirmation.',
                                 'استغرق الإرسال وقتًا أطول من المعتاد. قد تكون رسالتك في طريقها إلينا. يُرجى إبقاء هذه الصفحة مفتوحة حتى يظهر التأكيد.');
      }, 75000);
      const timer = setTimeout(() => controller.abort(), 150000);
      try {
        const response = await fetch(form.dataset.endpoint, {
          method: 'POST', headers: {Accept: 'application/json'}, body: fields,
          credentials: 'omit', referrerPolicy: 'origin', redirect: 'error',
          signal: controller.signal
        });
        if (!response.ok) throw new Error('Submission rejected');
        const result = await response.json();
        if ((result.success !== true && result.success !== 'true') ||
            /activat|confirm your email/i.test(String(result.message || ''))) {
          throw new Error('Submission unconfirmed');
        }
        form.reset();
        autoMessage = '';
        setTopic();
        count();
        show('success');
      } catch {
        // A timeout can occur after acceptance. Never automatically re-send.
        show('error');
      } finally {
        clearTimeout(timer);
        clearTimeout(delayed);
        clearTimeout(slow);
        controls.forEach(field => { field.disabled = false; });
        form.removeAttribute('aria-busy');
        feedback.focus({preventScroll:true});
        feedback.scrollIntoView({block:'nearest'});
      }
    });
    submit.disabled=false;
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
 lifetime.listen(window,'hashchange',preserve);preserve();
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
 lifetime.listen(window,'hashchange',()=>{select('');document.getElementById(location.hash.slice(1))?.scrollIntoView()});
})();

});

;
/* Managed copy of assets/experience.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
 'use strict';
 const ar=document.documentElement.dir==='rtl';
 const $=id=>document.getElementById(id);
 const t=(en,arabic)=>ar?arabic:en;
 const nav=$('nav'),groups=Array.from(nav.querySelectorAll('.drop6'));
 const collapse=(except=null)=>groups.forEach(row=>{if(row!==except)row.open=false;});
 groups.forEach(group=>group.addEventListener('toggle',()=>{if(group.open)collapse(group);}));
 // A touch often produces focusin before click. Closing an accordion then
 // moves the intended link out from under the finger and cancels navigation.
 lifetime.listen(document,'click',e=>collapse(e.target.closest('.drop6')));
 lifetime.listen(document,'focusin',e=>{
   if(nav.classList.contains('show') && nav.contains(e.target))return;
   collapse(e.target.closest('.drop6'));
 });
 // site.js handles Escape on the mobile menu when there is no open submenu.
 lifetime.listen(document,'keydown',e=>{
   if(e.key!=='Escape')return;
   const open=groups.find(g=>g.open);
   if(open){collapse();open.querySelector('summary').focus();}
 });
 const syncTop=()=>document.body.classList.toggle('scrolled6',window.scrollY>12);
 syncTop();lifetime.listen(window,'scroll',syncTop,{passive:true});
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){
  const observer=lifetime.observe(IntersectionObserver,entries=>{
   for(const {target,isIntersecting,boundingClientRect} of entries){
    if(isIntersecting){
     if(boundingClientRect.top>window.innerHeight*.55)target.classList.add('reveal6');
     observer.unobserve(target);
    }
   }
  },{rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('.decision6,.sim6,.offer6 .arch6,.studygrid,.essays5,.dispatch .wrap,.kit-foot,.journeys h2,.closing').forEach(el=>observer.observe(el));
 }
})();
// Keep the full wordmark at 180px on compact phones. Move one action into the menu.
(()=>{
 const saved=document.getElementById('saved-open'), nav=document.getElementById('nav'),search=document.getElementById('find-open');
 if(!saved||!nav||!search)return;
 const compact=matchMedia('(min-width:360px) and (max-width:26em)');
 const arrange=()=>{if(compact.matches)nav.append(saved);else search.after(saved);};
 arrange();lifetime.listen(compact,'change',arrange);
})();

});

;
/* Managed copy of assets/saved.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
  'use strict';
  const opener = document.getElementById('saved-open');
  const panel = document.createElement('dialog');
  if (!opener || typeof panel.showModal !== 'function') return;
  const ar = document.documentElement.lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const number = n => n.toLocaleString(ar ? 'ar-SA-u-nu-arab' : 'en');
  const prefix = '/ss-sphere' + (ar ? '/ar' : '');
  const key = 'ss-sphere.saved.v1';
  const label = opener.getAttribute('aria-label') || t('Saved items','المحفوظات');
  const total = document.getElementById('saved-total');
  const title = el => (el?.textContent || '').trim().replace(/\s+/g,' ').slice(0,400);
  const pageTitle = title(document.querySelector('main h1')) || document.title.split(' | ')[0];
  // Use the renderer's path, never a search URL, referral code or form input.
  const route = document.body.dataset.page || '';
  const page = route ? '/'+route.replace(/^\/+|\/+$/g,'')+'/' : '';
  const sections = {
    '/brief/': /^[a-z][a-z0-9-]*$/,
    '/allocation/': /^[a-z][a-z0-9-]*$/,
    '/lines/': /^[a-z][a-z0-9-]*$/,
    '/savings/': /^[a-z][a-z0-9-]*$/,
    '/spend/': /^[a-z][a-z0-9-]*$/,
    '/wording/': /^[a-z][a-z0-9-]*$/,
    '/verify/': /^[a-z][a-z0-9-]*$/,
    '/ai/': /^[a-z][a-z0-9-]*$/,
    '/practice/': /^[a-z][a-z0-9-]*$/,
    '/invoice/': /^[a-z][a-z0-9-]*$/,
    '/audit/': /^[a-z][a-z0-9-]*$/,
    '/roadmap/': /^[a-z][a-z0-9-]*$/,
    '/insights/': /^[a-z][a-z0-9-]*$/,
    '/desk/': /^[a-z][a-z0-9-]*$/,

    '/library/linkedin/': /^doc-[a-z0-9-]+$/,
    '/hub/': /^path-(?:buyer|executive|supplier|team|learner)$/,
    '/playbooks/': /^play-[a-z-]+$/, '/calculators/': /^[a-z-]+$/,
    '/value/': /^[a-z-]+$/, '/industries/': /^[a-z-]+$/,
    '/learn/': /^[a-z0-9-]+$/, '/reading-access/': /^book-[456]$/,
    '/templates/': /^[a-z][a-z0-9-]*$/,
    '/careers/': /^(?:job-[a-z-]+|salaries|compare)$/,
    '/dictionary/': /^term-\d+$/, '/books/': /^book-\d+$/, '/highlights/': /^essay-\d+$/,
    '/journal/': /^(?:story|post)-[a-f0-9]{12}$/,
    '/cases/': /^worksheet$/, '/lab/': /^(?:cost|evaluation|readiness)$/
  };
  function valid(path) {
    if (document.getElementById('rv7') && path===page)return false;
    if (typeof path !== 'string' || path.length>180 || /[^a-z0-9/#-]/.test(path)) return false;
    const [base, anchor, extra] = path.split('#');
    if (extra!==undefined || !/^\/(?!ar\/)[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(base)) return false;
    return anchor===undefined || !!sections[base]?.test(anchor);
  }
  function decode(raw) {
    try {
      const paths = JSON.parse(raw);
      if (Array.isArray(paths)) return new Set(paths.filter(valid));
    } catch { /* Ignore malformed local data. */ }
    return new Set();
  }
  let storage, saved = new Set(), scope = 'page';
  // Neither probe writes data. A blocked local store can still allow tab storage.
  for (const type of ['localStorage','sessionStorage']) {
    try {
      const target = window[type];
      saved = decode(target.getItem(key));
      storage=target; scope=type;
      break;
    } catch { /* Continue with a less persistent store. */ }
  }
  function reload() {
    if (!storage) return;
    try { saved = decode(storage.getItem(key)); }
    catch { storage=null; scope='blocked'; }
  }
  function persist() {
    if (!storage) return;
    try {
      if (saved.size) storage.setItem(key,JSON.stringify([...saved]));
      else storage.removeItem(key);
    } catch { storage=null; scope='blocked'; }
  }
  function create(tag, cls, text) {
    const el=document.createElement(tag);
    if (cls) el.className=cls;
    if (text) el.textContent=text;
    return el;
  }
  function button(cls, text) {
    const el=create('button',cls);
    el.type='button';
    if(text) { el.title=text; el.setAttribute('aria-label',text); }
    return el;
  }
  function icon(name) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',name==='save'?'M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z':'M6 6l12 12M18 6 6 18');
    svg.append(path); return svg;
  }
  const heading = create('h2','',t('Saved items','المحفوظات'));
  heading.id='saved-heading';
  const close=button('sv-icon',t('Close','إغلاق'));
  close.append(icon('close')); close.autofocus=true;
  const bar=create('div','sv-bar'); bar.append(heading,close);
  const current=button('sv-current');
  const currentLabel=create('span');
  current.append(icon('save'),currentLabel);
  const note=create('p','sv-note'), list=create('ul','sv-list');
  const empty=create('p','sv-empty',t('Nothing saved yet. Use the bookmark icon on a resource or save a page from this menu.','لا توجد عناصر محفوظة بعد. اضغط على رمز الحفظ بجوار المورد أو احفظ صفحة من هذه القائمة.'));
  const status=create('div','sv-status'), toast=create('div','sv-toast');
  [status,toast].forEach(el=>el.setAttribute('role','status'));
  panel.id='saved-panel'; panel.setAttribute('aria-labelledby',heading.id);
  const resume=create('a','sv-academy');
  resume.href=prefix+'/academy/';
  panel.append(bar,current,note,empty,list,resume,status);
  document.body.append(panel,toast);
  opener.setAttribute('aria-controls',panel.id);
  opener.setAttribute('aria-haspopup','dialog');
  const names=new Map([[page,pageTitle]]);
  const pins=new Map();
  const pinName=(path,on)=> t(on?'Remove from saved':'Save for later',on?'إزالة من المحفوظات':'حفظ لوقت لاحق')+' · '+names.get(path);
  function pin(container, path, text) {
    if (!container || !text || !valid(path) || pins.has(path)) return;
    names.set(path,text);
    const el=button('sv-icon sv-pin');
    el.append(icon('save')); el.addEventListener('click',()=>toggle(path));
    pins.set(path,el); container.append(el); updatePin(el,path);
  }
  function updatePin(el,path) {
    const on=saved.has(path);
    el.setAttribute('aria-pressed',String(on));
    el.title=pinName(path,on);
    el.setAttribute('aria-label',pinName(path,false));
  }
  for (const [selector, container, heading] of [
    ['.pb13-entry[id]','.pb13-meta','h2'],
    ['.c13-case[id]','.c13-actions','h2'],
    ['.rr-item[id]','.rr-line','h2'],
    ['.volume7[id]','.line7','h3'], ['.issue7[id]','.line7','h3'],
    ['.tpl[id]','.file-mark','h2'], ['.reading article[id]','div:first-child','h3'],
    ['.term5[id]','div','summary strong'], ['.cr-role[id]','.cr-job','summary span'],
    ['.essay5[id]','div:first-child','h2']
  ]) document.querySelectorAll(selector).forEach(row=>{
    pin(row.querySelector(container),page+'#'+row.id,title(row.querySelector(heading)));
  });
  const archive=document.getElementById('list');
  if (archive) {
    function addVisible() {
      archive.querySelectorAll('article[data-source]:not([hidden]) h2 a').forEach(a=>{
        const u=new URL(a.href);
        if (u.origin!==location.origin) return;
        const path=u.pathname.replace(/^\/ss-sphere\/(?:ar\/)?/,'/');
        if (path.startsWith('/library/')) pin(a.closest('article'),path,title(a));
      });
    }
    // Wait for the library script to paginate before decorating visible results.
    if (window.MutationObserver) lifetime.observe(MutationObserver,addVisible).observe(archive,{subtree:true,attributes:true,attributeFilter:['hidden']});
    if (document.readyState==='complete') addVisible();
    else lifetime.listen(document,'DOMContentLoaded',addVisible,{once:true});
  }
  function currentPath() {
    if (!valid(page)) return '';
    const id=location.hash.slice(1);
    const target=sections[page]?.test(id) && document.getElementById(id);
    if(!target || !target.closest('main') || target.hidden || (page==='/templates/' && !pins.has(page+'#'+id))) return page;
    const path=page+'#'+id;
    if(!names.has(path)) names.set(path,title(target.querySelector('h2,h3,summary,a')) || pageTitle);
    return path;
  }
  function privacy() {
    if(scope==='localStorage')return t('Saved only in this browser. Anyone using this browser profile can see the list.','تُحفظ القائمة في هذا المتصفّح فقط، ويمكن لكل من يستخدم الملف الشخصي نفسه الاطّلاع عليها.');
    if(scope==='sessionStorage')return t('Only available in this tab until you close it.','تتوفّر القائمة في علامة التبويب هذه حتى تغلقها.');
    if(scope==='blocked')return t('Storage failed. Changes apply only on this page. Previous saves may return when you reload.','تعذّر التخزين. تنطبق التغييرات على هذه الصفحة فقط، وقد تعود المحفوظات السابقة عند إعادة التحميل.');
    return t('Storage is blocked. Saves last only until you leave or reload this page.','التخزين محظور. تبقى المحفوظات حتى تغادر هذه الصفحة أو تعيد تحميلها.');
  }
  function render() {
    const n=number(saved.size);
    opener.setAttribute('aria-label',label+' · '+n);
    if(total){ total.textContent=saved.size>99?'99+':n; total.hidden=!saved.size; }
    for (const [path,el] of pins) updatePin(el,path);
    if(!panel.open) return;
    note.textContent=privacy();
    let completed=0;
    try{
      const record=JSON.parse(sessionStorage.getItem('ss-sphere:academy:1'));
      if(Array.isArray(record) && record.length===10)
        completed=record.slice(1).filter(k=>Number.isInteger(k)&&k>=3&&k<=5).length;
    }catch{}
    resume.textContent=completed?t('Academy · '+completed+' of 9 reviewed in this tab','الأكاديمية · راجعت '+number(completed)+' من ٩ في هذه التبويبة'):t('Academy · Practice a decision','الأكاديمية · تدرّب على اتخاذ قرار');
    const here=currentPath();
    current.hidden=!here;
    if(here) {
      current.setAttribute('data-saved',String(saved.has(here)));
      currentLabel.textContent=pinName(here,saved.has(here));
    }
    empty.hidden=!!saved.size;
    if(!here && !saved.size){
      empty.textContent=t('Nothing saved yet. Open a template or library entry and select its bookmark. ','لا توجد عناصر محفوظة بعد. افتح أحد النماذج أو موارد المكتبة ثم اضغط على رمز الحفظ. ');
      const link=create('a','textlink',t('Browse the library','تصفّح المكتبة'));
      link.href=prefix+'/library/'; empty.append(link);
    }
    list.replaceChildren();
    for (const path of saved) {
      const row=create('li'), link=create('a'), text=create('bdi');
      link.href=prefix+path; text.textContent=names.get(path)||path; link.append(text);
      const remove=button('sv-icon',t('Remove','إزالة')+' · '+text.textContent);
      remove.append(icon('close')); remove.addEventListener('click',()=>toggle(path,remove));
      row.append(link,remove); list.append(row);
    }
  }
  let timer;
  if(document.querySelector('main.sp')){
    window.ssBookmark=(id,name)=>{
      const path=page+(id?'#'+id:'');
      if(!valid(path) || (id&&!document.getElementById(id)))return false;
      names.set(path,String(name||pageTitle).slice(0,160));
      toggle(path);return saved.has(path);
    };
  }
  function toggle(path,remove) {
    if(!valid(path))return;
    const i=remove?[...list.querySelectorAll('button')].indexOf(remove):-1;
    reload();
    const add=!remove&&!saved.has(path);
    if(add)saved=new Set([path,...saved]); else saved.delete(path);
    persist(); render();
    if(remove) (list.children[Math.min(i,list.children.length-1)]?.querySelector('button')||close).focus();
    const target=panel.open?status:toast;
    target.textContent=(add?t('Saved','تم الحفظ'):t('Removed','تمت الإزالة'))+
      (!panel.open&&add?' · '+privacy():'');
    clearTimeout(timer);
    timer=lifetime.later(()=>{status.textContent='';toast.textContent='';},add?6200:3000);
  }
  // The same public index as site search supplies translated titles. This URL
  // is fixed by the page language and never includes any saved identifiers.
  let indexed=false;
  async function localize() {
    if (indexed || !saved.size) return;
    try {
      const res=await fetch('/ss-sphere/assets/finder-'+(ar?'ar':'en')+'.json',{credentials:'same-origin',referrerPolicy:'no-referrer',mode:'same-origin',redirect:'error'});
      if(!res.ok)return;
      for(const [url,,name] of await res.json()) {
        const path=url.replace(/^\/ar\//,'/');
        if(valid(path)&&typeof name==='string'&&!names.has(path)) names.set(path,name);
      }
      indexed=true;
      // Preserve focus and list position even if a late response arrives.
      for(const row of list.children) {
        const path=row.firstElementChild.getAttribute('href').slice(prefix.length);
        if(!names.has(path))continue;
        row.querySelector('bdi').textContent=names.get(path);
        const b=row.querySelector('button');
        b.setAttribute('aria-label',b.title=t('Remove','إزالة')+' · '+names.get(path));
      }
    } catch { /* A clean, usable local path remains available offline. */ }
  }
  current.addEventListener('click',()=>toggle(currentPath()));
  opener.addEventListener('click',()=>{
    reload(); toast.textContent=status.textContent='';
    panel.showModal(); render(); panel.scrollTop=0; localize();
  });
  close.addEventListener('click',()=>panel.close());
  panel.addEventListener('click',e=>{
    if(e.target.closest('a'))panel.close();
    if(e.target!==panel)return;
    const b=panel.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close();
  });
  panel.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&(e.key.toLowerCase()==='k'||e.code==='KeyK')&&!e.isComposing&&!e.altKey)panel.close();
  });
  lifetime.listen(window,'pageshow',()=>{reload();render();});
  lifetime.listen(window,'storage',e=>{
    if(!storage || e.storageArea!==storage || (e.key!==key && e.key!==null)) return;
    const moved=list.contains(document.activeElement);
    reload(); render();
    if(panel.open){ if(moved) close.focus(); localize(); }
  });
  render(); opener.hidden=false;
})();

});
