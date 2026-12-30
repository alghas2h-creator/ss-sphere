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
      const draft = document.getElementById('draft6')?.hidden===false;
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
      document.documentElement.lang=language;
      document.documentElement.dir=language==='ar'?'rtl':'ltr';
      document.title=page.title;
      document.head.querySelectorAll(head).forEach(el=>el.remove());
      document.head.append(...page.head.querySelectorAll(head));
      if(widget) page.getElementById(widget).replaceWith(host);
      document.body.replaceWith(page.body);
      if(widget)app.setLanguage(language);
      modules.forEach(init=>init(active));
      if(draft) document.getElementById('inquiry')?.requestSubmit();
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
    if(!pending) change(link);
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
    lifetime.listen(document,'DOMContentLoaded',preview);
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

;
/* SS Sphere. Self-contained, browser-only offer evaluation. No storage, external calls or uploads. */
(() => {
  'use strict';
  const host=document.getElementById('decision');
  if(!host || host.dataset.ssReady) return;
  host.dataset.ssReady='true';
  const $=id=>host.querySelector('#ssd-'+id);
  const all=sel=>Array.from(host.querySelectorAll(sel));
  let ar=/^ar/i.test(document.documentElement.lang), dirty=false, activeExample='';
  const T=(en,arabic)=>ar?arabic:en;
  const esc=s=>String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  const sides=['A','B'];
  const offer=i=>i==='A'?T('Offer A','العرض أ'):T('Offer B','العرض ب');
  const locale=()=>ar?'ar-SA-u-nu-arab':'en-US';
  const format=(n,d=2)=>(n===0?0:n).toLocaleString(locale(),{maximumFractionDigits:d});
  const count=n=>format(n,0);
  const arabicDigits=s=>ar?String(s).replace(/\d/g,c=>'٠١٢٣٤٥٦٧٨٩'[+c]).replace(/\./g,'٫'):String(s);
  const normal=s=>String(s).trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/٫/g,'.').replace(/٬/g,',');
  // Whole numbers and cents are parsed separately. Reject malformed grouping and exponent notation.
  function read(s,kind){
    const v=normal(s);
    if(!/^(?:\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(v)) return null;
    const [integer,fraction='']=v.replace(/,/g,'').split('.');
    if(kind==='years'||kind==='units'||kind==='ships'){
      const max={years:50,units:10000000,ships:100000}[kind], n=Number(integer);
      return !fraction && n>=1 && n<=max?n:null;
    }
    const c=Number(integer)*100+Number((fraction+'00').slice(0,2));
    return Number.isSafeInteger(c)&&c<=(kind==='pct'?10000:10000000000000)?c:null;
  }
  const fields=()=>[
    ['price',T('Unit price','سعر الوحدة')],
    ['op',T('Annual operation','التشغيل السنوي')],
    ['freight',T('Delivery per shipment','توصيل الشحنة الواحدة')],
    ['install',T('Implementation','التنفيذ')],
    ['switch',T('Switching','تغيير المورّد')],
    ['maint',T('Annual maintenance','الصيانة السنوية')],
    ['exit',T('Exit cost','تكلفة التخارج')],
    ['residual',T('Residual value','القيمة المتبقية')]
  ];
  const weightedFields=()=>[
    ['costW',T('Cost weight %','وزن التكلفة ٪'),60],
    ['qualityW',T('Quality weight %','وزن الجودة ٪'),25],
    ['riskW',T('Resilience weight %','وزن المرونة ٪'),15]
  ];
  const grades=()=>[['quality',T('Quality / 100','الجودة من ١٠٠')],['risk',T('Resilience / 100','المرونة من ١٠٠')]];
  const approval=()=>[['',T('Unverified','لم يُتحقق بعد')],['yes',T('Meets all','مستوفٍ')],['no',T('Does not meet','غير مستوفٍ')]];
  const currencies=['SAR','USD','EUR','GBP','AED','QAR','EGP','CNY','INR','AUD','CAD'];
  const unitName=k=>k==='SAR'?T(k,'ر.س'):k;
  const raw=()=>Object.fromEntries(all('[data-field]').map(el=>[el.dataset.field,el.type==='checkbox'?el.checked:el.value]));
/* Compare two independently entered tables. No NLP, network, persistence or supplier ranking. */
const QuoteCheck=(()=>{
  'use strict';
  const keys=Object.freeze(['REF','SUPPLIER','QTY','UNIT_SAR','FREIGHT_SAR','TOTAL_SAR','TERM','DAY']);
  const terms=Object.freeze(['ARRIVE_BY','SHIP_BY','MAY_SHIP','MAY_ARRIVE','?']);
  const maxRows=50;
  const priceLimit=10000000000000n;
  const decimal=s=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٬/g,',').replace(/٫/g,'.');
  const invalid=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
  function number(raw,money,limit){
    if(raw.length>28)return null;
    const m=/^(\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(decimal(raw));
    if(!m||(!money&&m[2]))return null;
    let value=BigInt(m[1].replace(/,/g,''));
    if(money)value=value*100n+BigInt((m[2]||'').padEnd(2,'0'));
    return value>limit||(!money&&value===0n)?null:value;
  }
  const moneyText=n=>String(n/100n)+'.'+String(n%100n).padStart(2,'0');
  const asText=(value,index)=>typeof value==='bigint'&&(index>=3&&index<=5)?moneyText(value):String(value);
  function parseRow(parts){
    if(parts.length!==keys.length)return {code:'columns'};
    const values=[];
    for(let i=0;i<parts.length;i++){
      const raw=parts[i].trim();
      let value=null;
      if(invalid.test(parts[i]))return {code:'invalid',index:i};
      if(i<2){
        if(/^[A-Z][A-Z0-9_-]{0,19}$/.test(raw))value=raw;
      }else if(raw==='?'||raw==='؟')value='?';
      else if(i===6)value=terms.includes(raw)?raw:null;
      else value=number(raw,i>=3&&i<=5,i===2?1000000n:i===7?3650n:priceLimit);
      if(value===null)return {code:'invalid',index:i};
      values.push(value);
    }
    if(values[6]==='?'&&values[7]!=='?')return {code:'dayNeedsTerm',index:7};
    return {values};
  }
  function parse(text){
    if(typeof text!=='string'||text.length>32768)return {errors:[{code:'length'}]};
    const lines=text.replace(/^\ufeff/,'').split(/\r\n?|\n/);
    const rows=[],byRef=new Map(),errors=[];
    if(lines.length>128)return {errors:[{code:'length'}]};
    let groups=0;
    for(let i=0;i<lines.length;i++){
      const raw=lines[i],line=i+1;
      if(/^[ ]*$/.test(raw))continue;
      const parts=raw.split(raw.includes('\t')?'\t':'|');
      if(!groups&&parts.map(x=>x.trim()).join('\t')===keys.join('\t')&&parts.length===keys.length&&!invalid.test(raw)){
        groups++;continue;
      }
      if(groups++>=maxRows+1||rows.length>=maxRows){errors.push({code:'limit',line});break;}
      const result=parseRow(parts);
      if(result.code){errors.push({line,...result});continue;}
      const values=result.values,ref=values[0];
      if(byRef.has(ref)){errors.push({line,code:'duplicate',index:0,ref,first:byRef.get(ref).line});continue;}
      const item={ref,line,values};
      rows.push(item);byRef.set(ref,item);
    }
    if(!rows.length&&!errors.length)errors.push({code:'empty'});
    return {rows,byRef,errors};
  }
  function reconcile(reference,draft,deadline){
    const entry=typeof deadline==='string'&&!invalid.test(deadline)?deadline.trim():'';
    const due=number(entry,false,3650n);
    const source=parse(reference),summary=parse(draft);
    const problems=[];
    if(due===null&&!['?','؟'].includes(entry))problems.push({side:'due',code:'invalid'});
    for(const [side,input] of [['source',source],['draft',summary]]){
      for(const err of input.errors)problems.push({...err,side});
    }
    if(problems.length)return {errors:problems};
    const records=[],issues=[],notes=[];
    const refs=new Set([...source.byRef.keys(),...summary.byRef.keys()]);
    let paired=0,changes=0,arithmetic=0,unresolved=0;
    for(const ref of refs){
      const a=source.byRef.get(ref),b=summary.byRef.get(ref);
      const record={ref,a,b,issues:[],notes:[]};
      records.push(record);
      function flag(code,index,side,expected,actual){
        const detail={ref,code,index,side,expected,actual};
        issues.push(detail);record.issues.push(detail);
      }
      function note(code,index,actual){
        const detail={ref,code,index,actual};
        notes.push(detail);record.notes.push(detail);
      }
      if(!a)flag('unsupported',0,'draft',null,ref);
      else if(!b)flag('omitted',0,'source',ref,null);
      else{
        paired++;
        for(let i=1;i<keys.length;i++){
          const expected=a.values[i],actual=b.values[i];
          if(expected!==actual){
            flag(expected==='?'?'notInRecord':actual==='?'?'notInDraft':'changed',i,'draft',expected,actual);
            changes++;
          }
        }
      }
      for(const [side,row]of [['source',a],['draft',b]]){
        if(!row)continue;
        const [,,qty,price,freight,total]=row.values;
        if(![qty,price,freight,total].includes('?')){
          const expected=qty*price+freight;
          if(total!==expected){flag('math',5,side,expected,total);arithmetic++;}
        }
      }
      if(a){
        for(let i=2;i<=5;i++)if(a.values[i]==='?')note('missing',i,'?');
        const term=a.values[6],day=a.values[7];
        if(term!=='ARRIVE_BY'||day==='?'||due===null||day>due){
          const code=term==='ARRIVE_BY'&&day!=='?'?(due===null?'noDeadline':'late'):term==='?'?'noTerm':
            ['SHIP_BY','MAY_SHIP'].includes(term)?'shipment':term==='MAY_ARRIVE'?'tentative':'noDay';
          note(code,6,term);unresolved++;
        }
      }
    }
    return {errors:[],records,issues,notes,paired,changes,arithmetic,unresolved,due,
            sourceCount:source.rows.length,draftCount:summary.rows.length};
  }
  function format(values){return values.map(asText).join('\t');}
  return Object.freeze({keys,terms,maxRows,parseRow,parse,reconcile,decimal,asText,format,moneyText});
})();
if(typeof module==='object'&&module.exports)module.exports=QuoteCheck;

;
/* A deliberately small, inspectable interchange format. A file carries entered
   prices and dates only. It can never assert eligibility, approval or evidence. */
function createQuotePair(Q){
  'use strict';
  const header=[...Q.keys,'DUE_DAY','BASIS'].join('\t');
  const limit=2048;
  const invalid=error=>({error});
  function assemble(rows,due,basis){
    if(rows.length!==2)return invalid('count');
    if(typeof due!=='bigint'||due<1n||due>3650n)return invalid('due');
    if(!['EXAMPLE','ENTERED'].includes(basis))return invalid('format');
    if(rows[0][0]===rows[1][0]||rows[0][1]===rows[1][1])return invalid('distinct');
    for(const row of rows){
      const [,,quantity,price,freight,total,term,day]=row;
      if([quantity,price,freight,total].includes('?'))return invalid('numbers');
      if(quantity*price+freight!==total)return invalid('math');
      if(term!=='ARRIVE_BY'||day==='?'||day>due)return invalid('arrival');
    }
    if(rows[0][2]!==rows[1][2])return invalid('quantity');
    const text=[header,...rows.map(r=>[Q.format(r),String(due),basis].join('\t'))].join('\r\n')+'\r\n';
    return {error:'',rows,due,basis,text};
  }
  function fromReview(review,example=false){
    if(!review||review.errors.length||review.issues.length)return invalid('review');
    if(review.sourceCount!==2||review.draftCount!==2||review.paired!==2)return invalid('count');
    return assemble(review.records.map(r=>r.a.values),review.due,example?'EXAMPLE':'ENTERED');
  }
  function read(text){
    if(typeof text!=='string'||!text||text.length>limit)return invalid('format');
    const data=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
    if(data.length!==3||data[0]!==header)return invalid('format');
    const rows=[];
    let due,basis;
    for(const line of data.slice(1)){
      const cols=line.split('\t');
      if(cols.length!==10)return invalid('format');
      const item=Q.parseRow(cols.slice(0,8));
      if(!item.values)return invalid('format');
      const date=Q.decimal(cols[8]);
      if(!/^[1-9]\d{0,3}$/.test(date)||Number(date)>3650)return invalid('due');
      if(due!==undefined&&(due!==BigInt(date)||basis!==cols[9]))return invalid('format');
      due=BigInt(date);basis=cols[9];rows.push(item.values);
    }
    return assemble(rows,due,basis);
  }
  return Object.freeze({header,limit,fromReview,read});
}
if(typeof module!=='undefined'&&module.exports)module.exports=createQuotePair;

;
  // A local file or pasted rows -> a preview -> an explicit replacement.
  // Incoming data cannot provide weights, eligibility, approval or free text.
  const pairKit=createQuotePair(QuoteCheck);
  let importedPair=null,pairDraft='';
  function pairBadge(){
    return importedPair?
      '<p id="ssd-pair-intro">'+T('Started from two quote rows. Check the source terms and eligibility before using the totals.','بدأت المقارنة من صفّي عرضين. راجع الشروط الأصلية والأهلية قبل الاعتماد على الإجماليات.')+'</p>':'';
  }
  function pairIntro(){
    const verify=ar?'/ss-sphere/ar/verify/':'/ss-sphere/verify/';
    return '<div class="ss-pair-file">'+
      (importedPair?'<div class="ss-pair-original"><strong>'+T('Original quote values','القيم الأصلية للعرضين')+'</strong>'+pairContents(importedPair)+'</div>':'')+
      '<p>'+T('Use comparison inputs from the quote checker. Review the two offers here before applying them.',
        'استخدم مدخلات المقارنة من أداة مراجعة العروض. راجع العرضين هنا قبل تطبيقهما.')+'</p>'+
      '<div class="ss-tools"><button type="button" class="ss-action" id="ssd-pick-pair">'+T('Choose TSV file','اختر ملف TSV')+'</button>'+
      '<input type="file" accept=".tsv,text/tab-separated-values" id="ssd-pair-file" hidden aria-label="'+T('Comparison inputs','مدخلات المقارنة')+'">'+
      '<a href="'+verify+'">'+T('Check the source rows','راجع صفوف المصدر')+'</a></div>'+
      '<label for="ssd-pair-paste">'+T('Or paste all three rows from Excel, including the headings','أو الصق الصفوف الثلاثة من Excel بما فيها العناوين')+'</label>'+
      '<textarea id="ssd-pair-paste" dir="ltr" spellcheck="false" rows="3" autocomplete="off" autocapitalize="off" aria-describedby="ssd-pair-status"></textarea>'+
      '<button type="button" class="ss-action" id="ssd-read-pair">'+T('Preview pasted rows','عاين الصفوف الملصقة')+'</button>'+
      '<p class="ss-pair-notice" id="ssd-pair-status" role="status" aria-atomic="true"></p>'+
      '<div id="ssd-pair-preview" hidden><div id="ssd-pair-rows"></div>'+
      '<p>'+T('One shipment in SAR. Other costs start at zero. Check scope, taxes, terms, eligibility and any extra charges.',
        'شحنة واحدة بالريال. تبدأ التكاليف الأخرى من صفر. تحقّق من النطاق والأساس الضريبي والشروط والأهلية وأي رسوم إضافية.')+'</p>'+
      '<div class="ss-tools"><button id="ssd-apply-pair" type="button" class="ss-action">'+T('Apply both offers','طبّق العرضين')+'</button>'+
      '<button id="ssd-cancel-pair" type="button" class="ss-action ss-muted">'+T('Cancel','إلغاء')+'</button></div></div></div>';
  }
  function pairContents(pair){
    const origin=pair.basis==='EXAMPLE'?T('Fictional example','مثال افتراضي'):T('Entered figures','أرقام مدخلة');
    const amount=value=>'<bdi dir="ltr">'+esc((Number(value)/100).toLocaleString(locale(),{
      minimumFractionDigits:2,maximumFractionDigits:2}))+'</bdi>';
    const item=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
    const title='<p>'+origin+' · '+count(Number(pair.rows[0][2]))+T(' units · SAR',' وحدة · ريال')+
      T(' · Required by day ',' · الوصول مطلوب بحلول اليوم ')+count(Number(pair.due))+'</p>';
    return title+'<div class="ss-file-grid">'+pair.rows.map((row,i)=>{
      const [ref,alias,,price,freight,total,,day]=row;
      return '<div class="ss-file-offer"><strong>'+offer(sides[i])+' · <bdi dir="ltr">'+esc(alias)+' / '+esc(ref)+'</bdi></strong><dl>'+
        item(T('Unit price','سعر الوحدة'),amount(price))+item(T('Freight','الشحن'),amount(freight))+
        item(T('Total','الإجمالي'),amount(total))+item(T('Arrival by day','الوصول بحلول اليوم'),count(Number(day)))+
        '</dl></div>';
    }).join('')+'</div>';
  }
  function initPair(replace){
    const file=$('pair-file'),choose=$('pick-pair'),status=$('pair-status');
    const panel=$('pair-preview'),rows=$('pair-rows');
    const paste=$('pair-paste');
    paste.value=pairDraft;
    let revision=0, pending=null, busy=false;
    const errors={
      format:T('Use the comparison headings and two complete rows, up to 2 KB. A review CSV has different columns.',
        'أدخل عناوين المقارنة وصفّين كاملين بحجم لا يتجاوز ٢ كيلوبايت. تختلف أعمدة ملف المراجعة CSV.'),
      due:T('Check the required arrival day.','راجع موعد الوصول المطلوب.'),
      distinct:T('Use separate references and different suppliers.','استخدم مرجعين مختلفين لمورّدين مختلفين.'),
      numbers:T('Complete the quantity, prices, freight and totals.','أكمل الكمية والأسعار والشحن والإجماليات.'),
      math:T('The total must equal unit price times quantity plus one freight charge. Check the original quote.',
         'يجب أن يساوي الإجمالي سعر الوحدة مضروبًا في الكمية مضافًا إليه الشحن مرة واحدة. راجع العرض الأصلي.'),
      arrival:T('Check for firm arrival by the required day in both rows.','تحقّق من الالتزام بالوصول ضمن المهلة في كلا الصفّين.'),
      quantity:T('Both quantities must match.','يجب أن تتطابق الكميتان.')
    };
    function clear(message=''){
      revision++;pending=null;busy=false;paste.removeAttribute('aria-invalid');
      file.value='';panel.hidden=true;rows.replaceChildren();status.textContent=message;
      status.removeAttribute('data-issue');
    }
    const invalidate=()=>{
      if(pending||busy)clear(T('Your comparison changed. Preview both rows again.',
                                'تغيّرت المقارنة. عاين الصفّين مرة أخرى.'));
    };
    for(const input of all('[data-field]')){
      input.addEventListener('input',invalidate);
      input.addEventListener('change',invalidate);
    }
    function problem(key){
      clear(errors[key]||errors.format);
      status.dataset.issue='true';
    }
    const preview=(text,before,pasted=false)=>{
      const pair=pairKit.read(text);
      if(pair.error){
        problem(pair.error);
        if(pasted){paste.setAttribute('aria-invalid','true');paste.focus();}
        return;
      }
      busy=false;
      if(!pasted)paste.value=pairDraft='';
      pending={pair,before,pasted,snapshot:paste.value};
      rows.innerHTML=pairContents(pair);panel.hidden=false;
      status.textContent=T('Review both rows. Your current figures have not changed.',
                           'راجع الصفّين. تبقى أرقامك الحالية كما هي حتى تطبّق العرضين.');
    };
    paste.oninput=()=>{pairDraft=paste.value;clear();};
    $('read-pair').onclick=()=>{
      clear();
      if(new TextEncoder().encode(paste.value).length>pairKit.limit){
        problem('format');paste.setAttribute('aria-invalid','true');paste.focus();return;
      }
      preview(paste.value,JSON.stringify(raw()),true);
    };
    choose.onclick=()=>{clear();file.click();};
    file.onchange=async()=>{
      const f=file.files?.[0];clear();
      if(!f)return;
      if(!f.size||f.size>pairKit.limit)return problem('format');
      const epoch=revision,before=JSON.stringify(raw());
      busy=true;
      status.textContent=T('Reading the file locally…','تجري قراءة الملف محليًا…');
      try{
        const data=await f.arrayBuffer();
        if(!file.isConnected||epoch!==revision)return;
        if(before!==JSON.stringify(raw()))return invalidate();
        preview(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data),before);
      }catch{
        if(file.isConnected&&epoch===revision)problem('format');
      }
    };
    $('cancel-pair').onclick=()=>{const editing=pending?.pasted;clear();(editing?paste:choose).focus();};
    $('apply-pair').onclick=()=>{
      if(!pending)return;
      if(pending.before!==JSON.stringify(raw())||pending.snapshot!==paste.value)return invalidate();
      const pair=pending.pair;
      replace(()=>{
        const d={private:true,same:false,Apass:'',Bpass:'',Acurrency:'SAR',Bcurrency:'SAR',
                 units:arabicDigits(pair.rows[0][2]),ships:arabicDigits(1),years:arabicDigits(1)};
        for(const [i,side] of sides.entries()){
          const [,alias,,price,freight]=pair.rows[i];
          d[side+'name']=alias;
          d[side+'price']=arabicDigits(QuoteCheck.moneyText(price));
          d[side+'freight']=arabicDigits(QuoteCheck.moneyText(freight));
        }
        importedPair=pair;pairDraft='';
        dirty=true;
        activeExample=pair.basis==='EXAMPLE'?'pair':'';
        render(d,['ssd-judgment']);
      });
    };
  }

  // Keep decisions attached to the quoted terms on this page only. The
// built-in, visibly illustrative exercises support what-if calculations.
let priorTerms=null, pendingTerms=false, scoresNeedReview=false, reviewReason='';
function startReview(){
  priorTerms=null;
  pendingTerms=false;
  scoresNeedReview=false;
  reviewReason='';
}
function reconcileChecks(d,model,settledLabel){
  if(activeExample)return false;
  const valid=!model.errors.length;
  const prior=priorTerms;
  const active=d.same || d.Apass || d.Bpass;
  const terms={};
  let changed=false;
  if(!valid && !prior && active)pendingTerms=true;
  for(const i of sides){
    const old=prior?.[i];
    const label=d[i+'name'].normalize('NFKC').trim().replace(/\s+/g,' ');
    const price=read(d[i+'price'],'money');
    const key=valid?JSON.stringify([
      d[i+'currency'],read(d.units,'units'),read(d.ships,'ships'),read(d.years,'years'),
      ...fields().map(([k])=>read(d[i+k],'money'))
    ]):null;
    // Reject stale checks on replacement. Allow a correction of an invalid
    // character back to the same amount. An explicitly erased price starts over.
    const renamed=old?.name && old.name!==label && (valid || !label);
    const edited=old && ((valid && old.key!==key) || (!d[i+'price'].trim() && old.price!==null));
    if(renamed || edited || (valid && pendingTerms)){
      if(d.same || d[i+'pass']){
        $('same').checked=false;
        $(i+'pass').value='';
        if(reviewReason!=='identity')reviewReason='terms';
        changed=true;
      }
      // A technical rating can be reused after review. Eligibility alone
      // does not establish the quality or resilience of a replacement.
      if(grades().some(([k])=>d[i+k].trim())){
        scoresNeedReview=true;
        $('scoresChecked').checked=false;
        if(reviewReason!=='identity')reviewReason='terms';
        changed=true;
      }
      if(renamed && !d.private){
        $('private').checked=true;
        reviewReason='identity';
        changed=true;
      }
    }
    // An optional first label can be typed onto an anonymous offer. Record
    // it when the user leaves that field so each keystroke is not a new name.
    if(valid){
      const typing=!settledLabel && document.activeElement===$(i+'name');
      terms[i]={key,price,name:typing?'':label};
    }else if(old){
      if(!d[i+'price'].trim()){
        if(old.price===null && (d.same || d[i+'pass']))pendingTerms=true;
        old.price=null;
      }
      if(!label)old.name='';
    }
  }
  if(valid){
    priorTerms=terms;
    pendingTerms=false;
  }
  $('confirmScores').hidden=!scoresNeedReview;
  if(!changed && valid && d.same && d.Apass && d.Bpass &&
      (!d.weighted || !scoresNeedReview || d.scoresChecked))reviewReason='';
  else if(!changed && reviewReason==='identity' && !d.private)reviewReason='terms';
  const notice=reviewReason?(
    T('Offers changed. Recheck scope, eligibility and any scores.',
      'تغيّرت العروض. راجع النطاق والأهلية وأي درجات تقييم.')+
    (reviewReason==='identity'?T(' Supplier names are hidden again.',
      ' أُخفيت أسماء المورّدين من المذكرة مجددًا.'):'')
  ):'';
  if($('mode').textContent!==notice)$('mode').textContent=notice;
  return changed;
}

  function render(data={},open=[],translating=false){
    if(!translating)startReview();
    host.dir=ar?'rtl':'ltr';host.lang=ar?'ar':'en';
    const base=(key,label,inner)=>'<label class="ss-field" for="ssd-'+key+'"><span>'+label+'</span>'+inner+'</label>';
    function input(key,label,val=0,kind='decimal'){
      const txt=kind==='text',v=data[key]??(txt?val:arabicDigits(val));
      return base(key,label,'<input type="text" data-field="'+key+'" id="ssd-'+key+'" dir="'+(txt?'auto':'ltr')+'" inputmode="'+kind+'" maxlength="'+(txt?36:22)+'" value="'+esc(v)+'" autocomplete="off" spellcheck="false" '+(txt?'placeholder="'+label+'"':'')+'>');
    }
    function list(key,label,values){
      return base(key,label,'<select autocomplete="off" id="ssd-'+key+'" data-field="'+key+'">'+values.map(([k,l])=>'<option value="'+k+'"'+(data[key]===k?' selected':'')+'>'+l+'</option>').join('')+'</select>');
    }
    const flag=(key,label)=>'<label class="ss-check"><input autocomplete="off" id="ssd-'+key+'" data-field="'+key+'" type="checkbox"'+(data[key]?' checked':'')+'><span>'+label+'</span></label>';
    const cols=(rows,legend=true)=>'<div class="ss-cols">'+sides.map(i=>'<fieldset>'+(legend?'<legend>'+offer(i)+'<bdi class="ss-supplier-id" dir="auto" data-label="'+i+'"></bdi></legend>':'')+rows(i)+'</fieldset>').join('')+'</div>';
    const act=(id,label,kind='')=>'<button type="button" class="ss-action '+kind+'" id="ssd-'+id+'">'+label+'</button>';
    const summary=(id,title,inner)=>'<details id="ssd-'+id+'" '+(open.includes('ssd-'+id)?'open':'')+'><summary>'+title+'</summary>'+inner+'</details>';
    const label=T('Total cost of ownership','التكلفة الإجمالية للملكية');
    const contact=(ar?host.dataset.contactAr:host.dataset.contactEn)||T('/ss-sphere/contact/?topic=advisory','/ss-sphere/ar/contact/?topic=advisory');
    host.innerHTML='<div class="ss-box"><div class="ss-desk">'+
      '<div class="ss-head"><div><p class="ss-kicker">'+T('Offer comparison','مقارنة العروض')+'</p><h2>'+label+'</h2></div><button type="button" class="ss-action" id="ssd-lang" lang="'+(ar?'en':'ar')+'">'+T('العربية','English')+'</button></div>'+
      '<p>'+T('Your figures stay in this tab. Enter zero for included delivery. Check eligibility before downloading.','تبقى بياناتك في هذه الصفحة. أدخل صفرًا إذا شمل السعر التوصيل، وتحقّق من الأهلية قبل التنزيل.')+'</p>'+
      '<div class="ss-tools">'+act('demo',T('Try 200 units','جرّب ٢٠٠ وحدة'))+act('scenario',T('Try three years','جرّب ثلاث سنوات'))+act('clear',activeExample?T('Use my own figures','أدخل بياناتي'):T('Reset','مسح البيانات'),'ss-muted')+act('results',T('See results','عرض النتيجة'),'ss-jump')+'</div>'+
      '<div role="status" id="ssd-mode">'+(activeExample?T('Illustrative example. Edit the assumptions to see what changes.','مثال توضيحي. عدّل الافتراضات لترى أثرها.'):'')+'</div>'+
      pairBadge()+'<div class="ss-layout"><div class="ss-inputs">'+
      summary('pair',importedPair?T('Original quotes and import','العرضان الأصليان والاستيراد'):T('Load two quotes','تحميل عرضين'),pairIntro())+
      '<div class="ss-period ss-pair">'+input('units',T('Quantity','الكمية'),1,'numeric')+input('ships',T('Shipments','عدد الشحنات'),1,'numeric')+'</div>'+
      cols(i=>list(i+'currency',T('Currency','العملة'),currencies.map(k=>[k,k]))+
        fields().filter(([k])=>k==='price'||k==='freight').map(([k,l])=>input(i+k,l,k==='price'?'':0)).join(''))+
      summary('more',T('Recurring and other costs','التكاليف المتكررة والأخرى'),
        '<p>'+T('Enter annual operation and maintenance for the full order. The other costs apply once. Use zero for anything already included.','أدخل تكلفة التشغيل والصيانة السنوية لكامل الطلب. تُحسب البنود الأخرى مرة واحدة. أدخل صفرًا للتكاليف المشمولة في السعر.')+'</p>'+
        input('years',T('Years','عدد السنوات'),1,'numeric')+
        cols(i=>fields().filter(([k])=>k!=='price'&&k!=='freight').map(([k,l])=>input(i+k,l)).join('')))+
      summary('judgment',T('Eligibility and scoring','الأهلية والتقييم'),
        flag('same',T('I checked that scope, units and tax basis match.','تحققت من تطابق النطاق ووحدات القياس وأساس احتساب الضريبة.'))+
        cols(i=>list(i+'pass',T('Mandatory criteria','الشروط الإلزامية'),approval()))+
        flag('weighted',T('Include weighted scores','إضافة الدرجات المرجحة'))+
        '<div id="ssd-rubric"><p>'+T('Use agreed weights totaling 100%. Cost score = 100 × lower TCO ÷ offer TCO. Rate quality and resilience from 0 to 100 using documented evidence. Higher resilience means lower supply risk. Replace sample weights with approved criteria.','استخدم أوزانًا معتمدة مجموعها ١٠٠٪. درجة التكلفة = ١٠٠ × أقل تكلفة إجمالية ÷ تكلفة العرض. قيّم الجودة والمرونة من صفر إلى ١٠٠ وفق الأدلة. تعني المرونة الأعلى مخاطر توريد أقل. استبدل أوزان المثال بالمعايير المعتمدة.')+'</p>'+
        '<div class="ss-period">'+weightedFields().map(([k,l,v])=>input(k,l,v)).join('')+'</div>'+
        cols(i=>grades().map(([k,l])=>input(i+k,l,'')).join(''))
        +'<div id="ssd-confirmScores" hidden>'+flag('scoresChecked',T(
          'I checked the scores against the revised offers.',
          'راجعت الدرجات على ضوء العروض المعدّلة.'))+'</div>'+'</div>')+
      summary('names',T('Optional supplier labels','أسماء المورّدين الاختيارية'),
        '<p>'+T('Leave blank to use anonymous labels. Use the checkbox below to remove entered names from the memo.','اترك الحقل فارغًا لإخفاء الأسماء. اختر إخفاء الأسماء أدناه لحذفها من المذكرة.')+'</p>'+cols(i=>input(i+'name',T('Supplier ','المورّد ')+(i==='A'?T('A','أ'):T('B','ب')),'','text'))+flag('private',T('Hide names in the printed and downloaded memo.','أخفِ الأسماء عند طباعة المذكرة وتنزيلها.')))+
      summary('formula',T('Formula and assumptions','المعادلة والافتراضات'),
        '<p>'+T('Total cost = unit price × units + delivery × shipments + implementation + switching + years × (operation + maintenance) + exit − residual value.','التكلفة الإجمالية = سعر الوحدة × الكمية + تكلفة التوصيل × عدد الشحنات + التنفيذ + تغيير المورّد + عدد السنوات × (التشغيل + الصيانة) + تكلفة التخارج − القيمة المتبقية.')+'</p>'+
        '<p>'+T('Use net prices after commercial discounts, including only nonrecoverable tax. No present-value discount, escalation or currency conversion. Acquisition occurs once, annual costs at year end and residual value at exit. Do not count bundled costs twice.','استخدم صافي الأسعار بعد الخصومات التجارية مع الضريبة غير القابلة للاسترداد فقط. لا تُطبّق خصومات القيمة الحالية أو الزيادات أو تحويل العملات. الشراء مرة واحدة والتكاليف السنوية في نهاية كل سنة والقيمة المتبقية عند التخارج. لا تكرر التكاليف المضمّنة في السعر.')+'</p>'+
        '<p>'+T('Use up to two decimal places. Amounts are calculated in minor units. Scores round once to two decimals, with halfway values rounded up. Equal rounded scores tie.','استخدم منزلتين عشريتين كحد أقصى. تُحسب المبالغ بأصغر وحدة نقدية، وتُقرّب الدرجة النهائية إلى منزلتين عشريتين مع تقريب النصف إلى الأعلى. تساوي الدرجات بعد التقريب يعني التعادل.')+'</p>')+
      '</div><div class="ss-out"><div class="ss-panel"><p class="ss-kicker">'+T('Decision summary','ملخص القرار')+'</p><div id="ssd-live" tabindex="-1" role="status" aria-atomic="true"></div>'+
      '<div id="ssd-alert" role="status"></div><div id="ssd-detail"></div>'+
      '<div class="ss-tools">'+act('export',T('Download memo · DOCX','تنزيل المذكرة بصيغة DOCX'),'ss-primary')+act('print',T('Print','طباعة'))+'</div>'+
      '<details id="ssd-preview" hidden><summary>'+T('Preview the Word memo','معاينة مذكرة وورد')+'</summary><div id="ssd-memo"></div></details><div id="ssd-download" role="status"></div></div>'+
      '<p class="ss-handoff"><a href="'+esc(contact)+'">'+T('Discuss a decision','ناقش قرارك معي')+'</a><br>'+T('This link sends no figures or names. Leave confidential details out of your message.','لا يرسل هذا الرابط أي مبالغ أو أسماء. تجنّب ذكر المعلومات السرية في رسالتك.')+'</p></div></div></div>'+
      '<div class="ss-paper" id="ssd-paper"></div></div>';
    $('lang').onclick=()=>{setLanguage(ar?'en':'ar');$('lang').focus()};
    const replace=(fn)=>{if(!dirty || window.confirm(T('Replace the current figures? Download your memo first if needed.','هل تريد استبدال البيانات الحالية؟ نزّل المذكرة أولًا إذا لزم الأمر.'))){fn();$('units').focus()}};
    initPair(replace);
    $('clear').onclick=()=>replace(reset);
    $('results').onclick=()=>{
      if(compute(raw()).errors.length){update(true);return}
      $('live').focus({preventScroll:true});
      $('live').scrollIntoView({block:'center'});
    };
    $('demo').onclick=()=>replace(()=>loadExample());
    $('scenario').onclick=()=>replace(loadTCO);
    $('export').onclick=()=>download();
    $('print').onclick=()=>{if(update(true))window.print()};
    update(false);
  }
  // Reprice the same quantity under both offers. Only the units vary. Keep
  // every cost in minor units, and stay within the decision form's gross cap.
  function volumes(values,totals,q,ships){
    const prices=values.map(v=>v.price);
    const intercepts=totals.map((v,i)=>v-prices[i]*q);
    const max=prices.reduce((limit,price,i)=>{
      if(!price)return limit;
      const available=1000000000000000n-BigInt(intercepts[i]+values[i].residual);
      return Math.min(limit,Number(available/BigInt(price)));
    },10000000);
    const diff=BigInt(prices[0]-prices[1]);
    const fixed=BigInt(intercepts[1]-intercepts[0]);
    const sizes=new Set([q]);
    let at=null,edge=null;
    if(diff!==0n){
      const top=diff<0n?-fixed:fixed,bottom=diff<0n?-diff:diff;
      if(top>=BigInt(ships)*bottom && top<=BigInt(max)*bottom){
        const low=Number(top/bottom);
        if(top%bottom===0n){
          at=low;
          for(const size of [at-1,at,at+1])sizes.add(size);
        }else{
          edge=[low,low+1];
          edge.forEach(size=>sizes.add(size));
        }
      }
    }
    if(at===null && !edge){
      sizes.add(Math.max(ships,Math.floor(q*.75)));
      sizes.add(Math.min(max,Math.ceil(q*1.25)));
    }
    const rows=Array.from(sizes).filter(x=>x>=ships&&x<=max).sort((a,b)=>a-b)
      .map(x=>({q:x,a:prices[0]*x+intercepts[0],b:prices[1]*x+intercepts[1]}));
    return {rows,at,edge,max,q,ships,favors:diff<0n?0:1};
  }

  function volumeSummary(v,names){
    const high=names[v.favors],low=names[1-v.favors];
    if(v.edge){
      const l=count(v.edge[0]),h=count(v.edge[1]);
      return ar?'بثبات بقية التكاليف، ترجّح الكمية '+l+' '+low+' والكمية '+h+' '+high+' من حيث التكلفة.':
        'With other costs fixed, '+low+' costs less at quantity '+l+' and '+high+' at quantity '+h+'.';
    }
    if(v.at===null)return '';
    const quantity=ar?(v.at===1?'وحدة واحدة':v.at===2?'وحدتين':count(v.at)+(v.at<=10?' وحدات':' وحدة')):count(v.at)+(v.at===1?' unit':' units');
    return T('With other costs fixed, costs match at ','بثبات التكاليف الأخرى تتعادل التكلفة عند ')+quantity+'.'+
      (v.at<v.max?T(' Higher volume favors ',' زيادة الكمية ترجّح ')+high+'.':'');
  }

  function volumeTable(m){
    const v=m.volumes;
    const head=T('Order size','الكمية');
    const cell=(x,less)=>'<td><bdi>'+esc(format(x/100))+'</bdi>'+(less?'<small>'+T('Lower','الأقل')+'</small>':'')+'</td>';
    const rows=v.rows.map(r=>'<tr'+(v.q===r.q?' class="ss-reference"':'')+'><th scope="row"><bdi>'+count(r.q)+'</bdi>'+
      (r.q===v.q?'<small>'+T('Current','الحالية')+'</small>':'')+(r.a===r.b?'<small>'+T('Tie','تعادل')+'</small>':'')+
      '</th>'+cell(r.a,r.a<r.b)+cell(r.b,r.b<r.a)+'</tr>').join('');
    return '<details id="ssd-volume"><summary>'+T('Compare order sizes','قارن الكميات')+'</summary>'+
      '<p>'+T('Only unit charges change. Shipment count, annual costs and other fees stay fixed.','تتغيّر تكلفة الوحدات فقط. يظل عدد الشحنات والتكاليف السنوية والرسوم الأخرى ثابتة.')+'</p>'+
      '<table><caption>'+T('Total cost in ','التكلفة الإجمالية بعملة ')+esc(unitName(m.currency))+'</caption>'+
      '<thead><tr><th scope="col">'+head+'</th>'+m.labels.map(l=>'<th scope="col"><bdi>'+esc(l)+'</bdi></th>').join('')+
      '</tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>'+T('Check volume discounts, supplier capacity and delivery terms before using a different quantity. The scores above use the current quantity.','راجع خصومات الكمية وطاقة المورّد وشروط التسليم قبل تغيير الكمية. تعتمد الدرجات أعلاه على الكمية الحالية.')+'</p></details>';
  }

  function compute(d){
    const errors=[],problems=[];
    const fail=(id,message)=>{errors.push([id,message]);return 0};
    function n(key,kind,label){
      const x=read(d[key],kind);
      if(x!==null)return x;
      if(!d[key].trim() && (key==='Aprice'||key==='Bprice')){
        return fail(key,T('Enter a unit price for ','أدخل سعر الوحدة في ')+offer(key[0])+'.');
      }
      const max={years:50,units:10000000,ships:100000}[kind];
      return fail(key,label+' '+(max?T('must be a whole number from 1 to ','يجب أن يكون عددًا صحيحًا من ١ إلى ')+count(max):kind==='pct'?T('must be from 0 to 100.','يجب أن يكون بين ٠ و١٠٠.'):T('requires a nonnegative amount, up to 100 billion and two decimals.','يتطلب مبلغًا غير سالب حتى ١٠٠ مليار بمنزلتين عشريتين كحد أقصى.')));
    }
    const q=n('units','units',T('Quantity','الكمية')), y=n('years','years',T('Years','السنوات')), s=n('ships','ships',T('Shipments','الشحنات'));
    if(q&&s>q)fail('ships',T('Shipments cannot exceed whole units.','لا يمكن أن يتجاوز عدد الشحنات عدد الوحدات.'));
    const currency=d.Acurrency;
    if(!currencies.includes(currency)||d.Bcurrency!==currency)fail('Bcurrency',T('Use one currency. Convert both quotes on an agreed basis first.','استخدم عملة واحدة. وحّد العملة أولًا وفق أساس متفق عليه.'));
    const money=(c,dec=2)=>format(c/100,dec);
    const amount=(c,dec=2)=>money(c,dec)+' '+unitName(currency);
    const labels=sides.map(i=>d[i+'name'].trim()||offer(i));
    const normalizeName=x=>x.normalize('NFKC').replace(/[\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\u0640]/gu,'').replace(/\s+/g,' ').trim().toLowerCase();
    const normalized=labels.map(normalizeName);
    for(const [i,side] of sides.entries()){
      if(!normalized[i])fail(side+'name',T('Enter a visible label or leave it blank.','أدخل اسمًا ظاهرًا أو اترك الحقل فارغًا.'));
    }
    if(normalized[0]&&normalized[0]===normalized[1])fail('Bname',T('Use distinct names or leave both blank.','أدخل اسمين مختلفين أو اترك الحقلين فارغين.'));
    const values=sides.map(i=>Object.fromEntries(fields().map(([k,l])=>[k,n(i+k,'money',offer(i)+' · '+l)])));
    const comps=values.map(v=>[v.price*q,v.freight*s,v.install,v.switch,v.op*y,v.maint*y,v.exit,-v.residual]);
    const t=comps.map((a,j)=>{
      const gross=a.slice(0,7).reduce((x,z)=>x+z,0);
      if(!Number.isSafeInteger(gross)||gross>1000000000000000)fail(sides[j]+'price',T('Total exceeds 10 trillion. Check quantities and amounts.','المجموع يتجاوز ١٠ تريليونات. راجع الكميات والمبالغ.'));
      return gross+a[7];
    });
    if(errors.length)return {errors,problems};
    const title=T('Offer decision memo','مذكرة تقييم العروض');
    const lower=t[0]===t[1]?-1:t[0]<t[1]?0:1,delta=t[0]-t[1];
    const costLead=lower<0?T('Equal total cost','التكلفة الإجمالية متساوية'):labels[lower]+' '+T('costs less by ','أقل تكلفة بمقدار ')+amount(Math.abs(delta));
    const priceLabels=[T('Acquisition','الشراء'),T('Delivery','التوصيل'),T('Implementation','التنفيذ'),T('Switching','تغيير المورّد'),T('Operation','التشغيل'),T('Maintenance','الصيانة'),T('Exit','التخارج'),T('Less residual value','خصم القيمة المتبقية')];
    const gaps=comps[0].map((a,i)=>a-comps[1][i]);
    const k=gaps.reduce((b,g,i)=>Math.abs(g)>Math.abs(gaps[b])?i:b,0);
    const driver=!gaps[k]?T('All cost components match.','جميع بنود التكلفة متساوية.'):
      T('Largest cost difference in ','أكبر فرق في بند ')+priceLabels[k].toLowerCase()+T(' favors ',' لصالح ')+labels[gaps[k]<0?0:1]+T(' by ',' بمقدار ')+amount(Math.abs(gaps[k]))+'.';
    // A break-even price can fall between two spendable cents. Report
    // adjacent attainable prices, rather than suggesting a tie at either.
    const annualN=values[1].op*y+delta,unitN=values[1].price*q+delta;
    const annual=annualN>=0&&(values[0].op!==0||values[1].op!==0||unitN<0);
    const numerator=annual?annualN:unitN,divisor=annual?y:q;
    const item=annual?T('annual operating cost','تكلفة التشغيل السنوية'):T('unit price','سعر الوحدة');
    let pivot;
    if(numerator<0){
      pivot=T('Reducing the second offer’s operation or unit price alone cannot close the gap.','لا يكفي تعديل سعر الوحدة وحده أو تكلفة التشغيل وحدها لسد الفارق في العرض الثاني.');
    }else if(numerator%divisor){
      const below=Math.floor(numerator/divisor);
      pivot=ar
        ?'بثبات بقية التكاليف، يرجح '+labels[1]+' من حيث التكلفة عند تحديد '+item+' بمبلغ '+amount(below)+'. وعند '+amount(below+1)+' يرجح '+labels[0]+'.'
        :'Holding other costs fixed, '+labels[1]+' costs less at '+amount(below)+' per '+(annual?'year of operation':'unit')+'. At '+amount(below+1)+', '+labels[0]+' costs less.';
    }else{
      const threshold=numerator/divisor;
      pivot=T('Holding other costs fixed, ','بثبات التكاليف الأخرى، تتعادل تكلفة ')+labels[1]+(annual?T(' breaks even at an annual operating cost of ',' عند تكلفة تشغيل سنوية قدرها '):T(' breaks even at a unit price of ',' عند سعر وحدة قدره '))+amount(threshold)+(threshold>0?T('. Below that, it costs less. Above it, the first offer costs less.','. دون ذلك يكون أقل تكلفة، وفوقه يكون العرض الأول أقل تكلفة.'):T('. Any increase favors the first offer.','. أي زيادة ترجّح العرض الأول من حيث التكلفة.'));
    }
    const volumeGrid=volumes(values,t,q,s);
    const crossingNote=volumeSummary(volumeGrid,labels);
    if(crossingNote)pivot+=' '+crossingNote;
    if(!d.same)problems.push(['same',T('Confirm equivalent scope, units and tax basis.','أكّد تطابق النطاق ووحدات القياس وأساس الضريبة.')]);
    for(const i of sides)if(d[i+'pass']!=='yes')problems.push([i+'pass',offer(i)+' '+(d[i+'pass']==='no'?T('fails a mandatory condition. Review eligibility before ranking.','لا يستوفي شرطًا إلزاميًا. راجع الأهلية قبل الترتيب.'):T('needs mandatory checks.','يحتاج إلى التحقق من الشروط الإلزامية.'))]);
    let scores,weights,ratings;
    if(d.weighted){
      if(scoresNeedReview && !d.scoresChecked)
        problems.push(['scoresChecked',T('Check the scores for the revised offers.',
          'راجع الدرجات بعد تعديل العروض.')]);
      const valid=(key,label)=>{const v=read(d[key],'pct');if(v==null)problems.push([key,label+T(' must be from 0 to 100.',' يجب أن يتراوح بين ٠ و١٠٠.')]);return v};
      weights=weightedFields().map(([key,label])=>valid(key,label));
      if(weights.reduce((x,z)=>x+z,0)!==10000)problems.push(['costW',T('Weights must total 100%.','يجب أن يساوي مجموع الأوزان ١٠٠٪.')]);
      ratings=sides.map(i=>grades().map(([k,l])=>valid(i+k,offer(i)+' · '+l)));
      if(Math.min(...t)<=0)problems.push(['weighted',T('Weighted cost scoring requires two positive totals.','يتطلب ترجيح التكلفة مجموعين موجبين.')]);
      if(!problems.length)scores=t.map((cost,j)=>{
        // Decision precision v4. Integral cents, weights and ratings keep the
        // exact ratio through the final half-up rounding to one hundredth.
        const denominator=BigInt(cost)*10000n;
        const merit=BigInt(ratings[j][0]*weights[1]+ratings[j][1]*weights[2]);
        const numerator=BigInt(Math.min(...t))*BigInt(weights[0])*10000n+BigInt(cost)*merit;
        return Number((numerator+denominator/2n)/denominator)/100;
      });
    }
    // Derive a cost-weight threshold while keeping the other criteria in their original ratio.
    if(scores && weights[1]+weights[2]>0){
      const moneyGap=BigInt(t[1]-t[0]);
      const merit=BigInt((ratings[0][0]-ratings[1][0])*weights[1]+(ratings[0][1]-ratings[1][1])*weights[2]);
      if(moneyGap*merit<0n){
        const abs=v=>v<0n?-v:v;
        const a=abs(merit)*BigInt(Math.max(...t));
        const b=abs(moneyGap)*10000n*BigInt(weights[1]+weights[2]);
        const top=10000n*a, bottom=a+b;
        if(top>=bottom&&top<=9999n*bottom){
          const crossing=Number((top+bottom/2n)/bottom)/100;
          pivot+=T(' Keeping the quality and resilience weight ratio fixed, the unrounded scores tie near a cost weight of ',' عند تثبيت نسبة وزني الجودة والمرونة، تتعادل الدرجات قبل التقريب عند وزن للتكلفة يقارب ')+format(crossing)+T('%. A higher cost weight favors ','٪. وزيادة هذا الوزن ترجّح ')+labels[moneyGap>0n?0:1]+'.';
        }
      }
    }
    // Keep a factual cost difference distinct from the eligibility decision.
    const lead=(problems.length?T('Cost only · ','التكلفة فقط · '):'')+costLead;
    const winner=scores?(scores[0]===scores[1]?-1:scores[0]>scores[1]?0:1):lower;
    const decision=problems.length?T('Hold the decision.','أجّل القرار.'):
      Math.min(...t)<=0?T('Check zero or negative totals before choosing a supplier. Verify credits, residual value and missing costs.','راجع أي مجموع صفري أو سالب قبل اختيار المورّد. تحقّق من الأرصدة الدائنة والقيمة المتبقية والتكاليف الناقصة.'):winner<0?(scores?T('Weighted scores tie at two decimals. Follow the approved tie-break rule.','تساوت الدرجات المرجحة بعد التقريب إلى منزلتين. طبّق قاعدة حسم التعادل المعتمدة.'):T('Tie. Apply the approved tie-break rule before proceeding.','تعادل. طبّق قاعدة حسم التعادل المعتمدة قبل المتابعة.')):
      T('Review ','راجع ')+labels[winner]+(scores?T(' first on weighted merit. Verify the scoring evidence before approval.',' أولًا وفق التقييم المرجح. تحقّق من أدلة الدرجات قبل الاعتماد.'):T(' first on cost. Verify quality and supply risk before approval.',' أولًا من حيث التكلفة. تحقّق من الجودة ومخاطر التوريد قبل الاعتماد.'));
    const table=[[T('Cost in ','التكلفة بعملة ')+unitName(currency),...labels],...priceLabels.map((title,i)=>[title,...comps.map(c=>money(c[i]))]),[T('Total cost','إجمالي التكلفة'),...t.map(x=>money(x))],[T('Mandatory criteria','الشروط الإلزامية'),...sides.map(i=>approval().find(v=>v[0]===d[i+'pass'])[1])]];
    if(scores)table.push([T('Quality / 100','الجودة من ١٠٠'),...ratings.map(a=>format(a[0]/100))],[T('Resilience / 100','المرونة من ١٠٠'),...ratings.map(a=>format(a[1]/100))],[T('Weighted / 100','المرجح من ١٠٠'),...scores.map(a=>format(a))]);
    const qty=(n,sing,plural,one,two,many)=>ar?(n===1?one:n===2?two:count(n)+' '+(n<=10?many:one.split(' ')[0])):count(n)+' '+(n===1?sing:plural);
    const basis=[qty(q,'unit','units','وحدة واحدة','وحدتان','وحدات'),qty(s,'shipment','shipments','شحنة واحدة','شحنتان','شحنات'),qty(y,'year','years','سنة واحدة','سنتان','سنوات')].join(T(', ','، '))+'. '+T('Net prices include nonrecoverable tax only. No escalation or discounting.','تشمل الأسعار الصافية الضريبة غير القابلة للاسترداد فقط. لا تصعيد سعري أو خصم للقيمة الزمنية.');
    const rubric=scores?T('Weights for cost, quality and resilience are ','أوزان التكلفة والجودة والمرونة على الترتيب ')+weights.map(v=>format(v/100)+T('%','٪')).join(T(', ','، '))+T('. Cost score = 100 × lower cost ÷ offer cost. Round the final score half up to two decimals.','. درجة التكلفة = ١٠٠ × أقل تكلفة ÷ تكلفة العرض. تُقرّب الدرجة النهائية إلى منزلتين مع تقريب النصف إلى الأعلى.'):T('Quality and supply risk require a separate review.','تتطلب الجودة ومخاطر التوريد مراجعة مستقلة.');
    const check=T('Verify delivery frequency, exclusions and recurring costs against the offers. Record the evidence and any exceptions before approving.','طابق عدد الشحنات والاستثناءات والتكاليف المتكررة مع العرضين. وثّق الأدلة وأي استثناء قبل الاعتماد.');
    const signature=T('Reviewed by __________________  Approved by __________________  Date __________','المراجع __________________  المعتمد __________________  التاريخ __________');
    return {errors,problems,lead,pivot,driver,volumes:volumeGrid,decision,table,basis,rubric,check,signature,title,labels,t,currency,scores,amount};
  }
  function tableHTML(m){
    const row=(r,i)=>'<tr>'+r.map((cell,j)=>{const tag=!i||!j?'th':'td';return '<'+tag+(!i?' scope="col"':!j?' scope="row"':'')+'><bdi>'+esc(cell)+'</bdi></'+tag+'>'}).join('')+'</tr>';
    return '<table><thead>'+row(m.table[0],0)+'</thead><tbody>'+m.table.slice(1).map((r,i)=>row(r,i+1)).join('')+'</tbody></table>';
  }
  // Part of the decision tool, inserted by decision_upgrade.py.
  // Each field has its own messages, even when it violates two checks.
  function explain(id) {
    $('reason')?.remove();
    const el=$(id);
    const messages=(el.getAttribute('aria-describedby')||'').split(' ')
      .filter(Boolean).map(ref=>document.getElementById(ref).textContent);
    if(!messages.length)return;
    const note=document.createElement('small');
    note.id='ssd-reason';
    note.dataset.for=id;
    // The field already references the same text in the summary by ID.
    note.setAttribute('aria-hidden','true');
    note.textContent=messages.join(' ');
    const label=el.closest('label');
    (el.type==='checkbox'?label.querySelector('span'):label).append(note);
  }

  function jump(id) {
    const el=$(id);
    for(let section=el.closest('details');section;section=section.parentElement.closest('details')){
      section.open=true;
    }
    explain(id);
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'center'});
  }

  function instructions(issues,hasErrors,show){
    const review=$('reason')?.dataset.for;
    all('[aria-invalid]').forEach(el=>{
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
    const alert=$('alert');
    if(!show||!issues.length){
      alert.replaceChildren();
      $('reason')?.remove();
      return;
    }
    const heading=hasErrors?T('Check your inputs','راجع البيانات'):T('Before you recommend an offer','قبل التوصية بعرض');
    const links=issues.map(([id,message],index)=>{
      const el=$(id),ref='ssd-issue-'+index;
      el.setAttribute('aria-invalid','true');
      const prior=el.getAttribute('aria-describedby');
      el.setAttribute('aria-describedby',prior?prior+' '+ref:ref);
      return '<li><a id="'+ref+'" href="#ssd-'+id+'">'+esc(message)+'</a></li>';
    }).join('');
    const html='<strong>'+heading+'</strong><ul>'+links+'</ul><button type="button" class="ss-action" id="ssd-verify">'+
      T('Review missing checks','راجع المتطلبات')+'</button>';
    // Repeated keystrokes need not announce an unchanged list.
    if(alert.innerHTML!==html){
      alert.innerHTML=html;
      alert.querySelectorAll('a').forEach((link,i)=>{
        link.onclick=event=>{event.preventDefault();jump(issues[i][0])};
      });
      $('verify').onclick=()=>jump(issues[0][0]);
    }
    if(review)explain(review);
  }

  const line=(text,cls='')=>'<p class="'+cls+'">'+esc(text)+'</p>';
  const sample=()=>activeExample?T('Illustration only','مثال توضيحي')+'   /   ':'';
  let appliedChoices=[];
  host.addEventListener('change',e=>{
    if(e.target.matches('#ssd-Aname,#ssd-Bname'))update(false,true);
  });
  window.addEventListener('pageshow',()=>{
    for(const [control,key,value] of appliedChoices){
      if(control.isConnected && control[key]!==value)control[key]=value;
    }
  });
  function update(validate,settledLabel=false){
    let d=raw(), m=compute(d);
    if(reconcileChecks(d,m,settledLabel)){d=raw();m=compute(d)}
    appliedChoices=all('select[data-field],input[data-field][type="checkbox"]').map(control=>{
      const key=control.type==='checkbox'?'checked':'value';
      return [control,key,control[key]];
    });

    for(const tag of all('.ss-supplier-id')){
      const label=d[tag.dataset.label+'name'].trim();
      const value=label?' · '+label:'';
      if(tag.textContent!==value)tag.textContent=value;
    }
    $('rubric').hidden=!d.weighted;
    $('download').textContent='';
    $('preview').hidden=true;
    $('memo').replaceChildren();
    const issues=[...m.errors,...m.problems], incomplete=issues.length>0;
    $('export').disabled=$('print').disabled=incomplete;
    const show=dirty||validate||!m.errors.length;
    instructions(issues,!!m.errors.length,show);
    if(validate&&issues.length)jump(issues[0][0]);
    if(m.errors.length){
      $('live').innerHTML=show?'':line(T('Enter both unit prices to compare costs.','أدخل سعر الوحدة في العرضين لمقارنة التكلفة.'),'ss-lead')+line(T('You can also start with an example, then change a price, shipment count or annual cost.','يمكنك البدء بمثال ثم تعديل السعر أو عدد الشحنات أو التكلفة السنوية.'));
      $('detail').innerHTML=$('paper').innerHTML='';
      return null;
    }
    $('live').innerHTML=line(m.lead,'ss-lead')+'<dl>'+m.labels.map((l,i)=>'<div><dt><bdi>'+esc(l)+'</bdi></dt><dd><bdi>'+esc(m.amount(m.t[i]))+'</bdi></dd></div>').join('')+'</dl>'+line(m.decision,'ss-judgment')+
      (m.scores?line(T('Weighted scores','الدرجات المرجحة')+'   '+m.scores.map(x=>format(x)).join('  /  ')):'');
    const splitOpen=!!$('split')?.open,volumeOpen=!!$('volume')?.open;
    $('detail').innerHTML=line(m.driver)+line(m.pivot)+volumeTable(m)+'<details id="ssd-split"><summary>'+T('Cost breakdown','تفصيل التكاليف')+'</summary>'+tableHTML(m)+line(m.basis)+line(m.rubric)+'</details>';
    if(splitOpen)$('split').open=true;
    if(volumeOpen)$('volume').open=true;
    const memo=d.private && !incomplete?compute({...d,Aname:'',Bname:''}):m;
    $('paper').innerHTML=incomplete?'':line(sample()+'SS SPHERE','ss-kicker')+'<h2>'+memo.title+'</h2>'+line(memo.lead+'. '+memo.decision,'ss-judgment')+line(memo.basis)+tableHTML(memo)+line(memo.rubric)+line(memo.driver)+line(memo.pivot)+line(memo.check)+line(memo.signature);
    if(!incomplete){
      $('memo').innerHTML=$('paper').innerHTML;
      $('preview').hidden=false;
    }
    return incomplete?null:memo;
  }
  // Store-only ZIP package with UTF-8 XML parts, assembled in memory.
  function zip(parts){
    const enc=new TextEncoder(),asBytes=t=>enc.encode(t);
    const le=(n,sz=4)=>Uint8Array.from({length:sz},(_,i)=>(n>>>(8*i))&255),w=n=>le(n,2);
    const cat=arr=>{const out=new Uint8Array(arr.reduce((n,a)=>n+a.length,0));let j=0;for(const a of arr){out.set(a,j);j+=a.length}return out};
    const files=[],index=[];let cursor=0;
    for(const [path,xml] of Object.entries(parts)){
      const name=asBytes(path),data=asBytes('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+xml);
      let crc=-1;
      for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
      const common=cat([w(20),w(0),w(0),w(0),w(33),le(~crc),le(data.length),le(data.length),w(name.length),w(0)]);
      const h=cat([le(0x04034b50),common,name]);
      files.push(h,data);index.push(cat([le(0x02014b50),w(20),common,w(0),w(0),w(0),le(0),le(cursor),name]));cursor+=h.length+data.length;
    }
    const cd=cat(index);
    return new Blob([...files,cd,le(0x06054b50),w(0),w(0),w(index.length),w(index.length),le(cd.length),le(cursor),w(0)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  function docx(m){
    const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const ctype='application/vnd.openxmlformats-officedocument.wordprocessingml.';
    const p=(text,opts={})=>{
      const {size=23,color='122C44',bold=false,after=130,title=false,num=false}=opts;
      const dir=num?'right':'left';
      return '<w:p><w:pPr>'+(title?'<w:pStyle w:val="Title"/><w:keepNext/>':'')+(ar?'<w:bidi/>':'')+'<w:spacing w:before="0" w:after="'+after+'" w:line="278" w:lineRule="auto"/><w:jc w:val="'+dir+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'+(bold?'<w:b/><w:bCs/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/>'+(ar?'<w:rtl/>':'')+'<w:lang w:val="'+T('en-US','ar-SA')+'" w:bidi="ar-SA"/></w:rPr><w:t xml:space="preserve">'+esc(text)+'</w:t></w:r></w:p>';
    };
    const widths=[3700,3150,3150];
    const grid='<w:tbl><w:tblPr>'+(ar?'<w:bidiVisual/>':'')+'<w:tblW w:w="10000" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="48" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="48" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+widths.map(v=>'<w:gridCol w:w="'+v+'"/>').join('')+'</w:tblGrid>'+
      m.table.map((row,i)=>'<w:tr><w:trPr><w:cantSplit/>'+(i?'':'<w:tblHeader/>')+'</w:trPr>'+row.map((c,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[j]+'" w:type="dxa"/><w:shd w:fill="'+(!i?'0A4150':i===9?'D3EDE8':i%2?'EDF4F3':'F9FAF9')+'"/></w:tcPr>'+p(c,{bold:!i||i===9,color:!i?'FFFFFF':'122C44',size:22,after:0,num:j>0})+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
    const body=p(sample()+'SS SPHERE',{color:'05615B',bold:true,size:20})+
      p(m.title,{size:36,bold:true,title:true,after:135})+p(m.lead+'. '+m.decision,{bold:true,size:23})+p(m.basis)+grid+
      p(m.rubric,{size:20,after:130})+p(m.driver)+p(m.pivot,{bold:true,color:'075C5B'})+p(m.check,{after:220})+
      p(m.signature,{size:20,after:0})+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="953" w:bottom="900" w:left="953" w:header="360" w:footer="360" w:gutter="0"/>'+(ar?'<w:bidi/>':'')+'</w:sectPr>';
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="'+ctype+'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="'+ctype+'styles+xml"/></Types>',
      '_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>',
      'word/_rels/document.xml.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
      'word/styles.xml':'<w:styles xmlns:w="'+w+'"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/></w:style></w:styles>',
      'word/document.xml':'<w:document xmlns:w="'+w+'"><w:body>'+body+'</w:body></w:document>'
    });
  }
  function download(){
    const m=update(true);if(!m)return;
    try{
      const a=document.createElement('a'),href=URL.createObjectURL(docx(m));
      a.href=href;a.download='SS-Sphere-Decision-'+T('EN','AR')+'.docx';a.hidden=true;
      host.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),15000);
      $('download').textContent=T('Memo prepared. Check your downloads or print a copy.','أُعدّت المذكرة. تحقّق من التنزيلات أو اطبع نسخة.');
    }catch{ $('download').textContent=T('Download unavailable. Use Print to retain a copy.','يتعذّر التنزيل. استخدم الطباعة للاحتفاظ بنسخة.'); }
  }
  function setLanguage(lang){
    const d=raw(), open=all('details[open]').map(s=>s.id),next=/^ar/i.test(lang);
    if(ar===next)return;
    ar=next;
    for(const [k,v] of Object.entries(d))if(typeof v==='string'&&!/(name|pass|currency)$/.test(k))d[k]=arabicDigits(normal(v).replace(/,/g,ar?'٬':','));
    render(d,open,true);
    if(open.includes('ssd-preview')&&!$('preview').hidden)$('preview').open=true;
    if(open.includes('ssd-split')&&$('split'))$('split').open=true;
  }
  function example(data,mode){
    importedPair=null;pairDraft='';dirty=false;activeExample=mode;
    const d={private:true,same:true,Apass:'yes',Bpass:'yes'};
    for(const [k,v] of Object.entries(data))d[k]=arabicDigits(v);
    render(d,mode==='tco'?['ssd-more']:[]);
  }
  function loadExample(units=200,ships=1){example({units,years:1,ships,Aprice:40,Bprice:43,Afreight:900},'quantity')}
  function loadTCO(){example({years:3,Aprice:100000,Bprice:115000,Aop:20000,Bop:10000},'tco')}
  function reset(){importedPair=null;pairDraft='';dirty=false;activeExample='';render({private:true})}
  host.addEventListener('input',e=>{if(e.target.matches('[data-field]')){dirty=true;update(false)}});
  host.addEventListener('change',e=>{if(e.target.matches('select,input[type=checkbox]')){dirty=true;update(false)}});
  window.SSDecision=Object.freeze({setLanguage,loadExample,loadTCO,reset});
  // A private quick comparison populates the five costs only, never eligibility.
  // Communication stays in the same JavaScript realm. No query, storage or POST.
  host.addEventListener('ss-quick-check', event=>{
    const values=event.detail;
    if(!Array.isArray(values)||values.length!==5||
       !values.every((value,i)=>Number.isSafeInteger(value) && value>=(i?0:1) && value<=(i?100000000:1000000)))return;
    const [units,ua,fa,ub,fb]=values;
    const price=cents=>arabicDigits((cents/100).toFixed(2));
    const d={private:true,same:false,Apass:'',Bpass:'',Acurrency:'SAR',Bcurrency:'SAR',
      units:arabicDigits(units),years:arabicDigits(1),ships:arabicDigits(1),
      Aprice:price(ua),Bprice:price(ub),Afreight:price(fa),Bfreight:price(fb)};
    dirty=true;
    render(d,['ssd-judgment']);
    $('mode').textContent=T(
      'Carried over from the cost check. One shipment, excluding VAT. Check nonrecoverable tax, scope and eligibility before preparing your memo.',
      'نُقلت الأرقام من مقارنة التكاليف لشحنة واحدة دون الضريبة. تحقّق من الضريبة غير القابلة للاسترداد والنطاق والأهلية قبل إعداد المذكرة.');
    $('units').focus();
    event.preventDefault();
  }, {once:true});
  // Import a public lesson only. Reject arbitrary values and never serialize
  // private edits or include them in language links.
  const lesson=/^#example-([1-9][0-9]{1,3})$/.exec(location.hash);
  if(lesson&&Number(lesson[1])>=50&&Number(lesson[1])<=1000){
    loadExample(Number(lesson[1]));
    history.replaceState(null,'',location.pathname);
  } else reset();
})();
