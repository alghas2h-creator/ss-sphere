(() => {
  'use strict';

  const find = id => document.getElementById(id);
  const list = find('list');
  const switches = document.querySelectorAll('a.language');
  const allowed = ['q', 'kind', 'language', 'topic', 'page', 'related'];
  // Preserve old bookmarked query strings on input. Emit only fragments so
  // neither result navigation nor switching languages sends search terms.
  function currentParams() {
    const legacy = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.slice(1));
    const result = new URLSearchParams();
    for (const k of allowed) {
      const v = hash.get(k) ?? legacy.get(k);
      if (v) result.set(k, v.slice(0,100));
    }
    return result;
  }
  function saveState(query) {
    const anchor = location.hash && !allowed.some(k => location.hash.startsWith('#'+k+'=')) ? location.hash : '';
    const path = location.pathname + (query ? '#' + query : anchor);
    if (location.pathname + location.search + location.hash !== path) {
      try { history.replaceState(history.state, '', path); } catch { /* Embedded previews may restrict history. */ }
    }
  }

  function setParams(link, query) {
    const url = new URL(link.href);
    if (url.origin !== location.origin) return;
    url.search = '';
    url.hash = query;
    link.href = url.href;
  }

  // Resource pages retain only the library's own filter keys.
  if (!list) {
    const back = currentParams();
    if (back.size) {
      const query = back.toString();
      saveState(query);
      switches.forEach(link => setParams(link, query));
      document.querySelectorAll('a[href="/ss-sphere/library/"],a[href="/ss-sphere/ar/library/"]').forEach(link => setParams(link, query));
    }
    return;
  }

  const ar = document.documentElement.lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const num = n => n.toLocaleString(ar ? 'ar-SA-u-nu-arab' : 'en');
  const search = find('search'), kind = find('kind'), language = find('language'), topic = find('topic');
  const more = find('more'), counter = find('counter'), none = find('none'), status = find('feedstatus');
  const size = 12;
  let page = 1, relatedPage = 1;
  search.dir = 'auto';
  more.setAttribute('aria-controls', 'list');
  counter.setAttribute('aria-atomic', 'true');

  // The first 12 entries and a permanent title directory are in the HTML.
  // Prepare the full search index only when someone uses a filter or pagination.
  const finder=window.SSFinder, stamp=document.querySelector('[data-catalog]');
  if(!finder || !stamp || stamp.dataset.catalog!==finder.revision){
    find('library-direct').firstChild.nodeValue=t(
      'Reload to retry search, or browse by title below. ',
      'أعِد تحميل الصفحة للبحث أو تصفّح العناوين أدناه. ');
    return;
  }
  let rows, pending=false, requested=false, resourceFocus=-1, articleFocus=-1;
  const related=find('related-resources'), grid=find('lib-hits'), other=find('lib-more');
  const sizeExtra=6, cards=new Map(), links=new Map();
  for(const el of list.querySelectorAll('article')){
    cards.set(el.querySelector('h2 a').getAttribute('href'),el);
  }
  function card(row){
    if(cards.has(row.href))return cards.get(row.href);
    const el=document.createElement('article');
    const [language,topic,meta]=row.archive;
    Object.assign(el.dataset,{source:row.href,type:row.kind,language,topic});
    const info=document.createElement('p'), h=document.createElement('h2'), a=document.createElement('a');
    info.className='micro';info.textContent=meta;a.href=row.href;a.textContent=row.label;
    h.append(a);el.append(info,h);el.hidden=true;
    cards.set(row.href,el);return el;
  }
  function resource(row){
    if(links.has(row.href))return links.get(row.href);
    const a=document.createElement('a'), group=document.createElement('span'), title=document.createElement('bdi');
    a.href=row.href;a.className='lib-hit';a.dataset.group=row.kind;
    group.textContent=row.group;title.textContent=row.label;a.append(group,title);
    links.set(row.href,a);return a;
  }
  function sync(container, visible){
    const wanted=new Set(visible);
    for(const node of Array.from(container.children))if(!wanted.has(node))node.remove();
    let cursor=container.firstElementChild;
    for(const node of visible){
      if(node!==cursor)container.insertBefore(node,cursor);
      if(node.hidden)node.hidden=false;
      cursor=node.nextElementSibling;
    }
  }
  function filters(){
    const archive=!kind.value||['insight','document'].includes(kind.value);
    language.closest('label').hidden=language.disabled=!archive;
    if(!archive)language.value='';
    const byTopic=kind.value==='insight';
    topic.closest('label').hidden=topic.disabled=!byTopic;
    if(!byTopic)topic.value='';
  }
  function snapshot(){
    const query=new URLSearchParams();
    for(const [key,value] of Object.entries({q:search.value.trim(),kind:kind.value,language:language.value,topic:topic.value})){
      if(value)query.set(key,value);
    }
    if(page>1)query.set('page',page);
    if(relatedPage>1)query.set('related',relatedPage);
    const qs=query.toString();
    saveState(qs);
    switches.forEach(link=>setParams(link,qs));
    return qs;
  }
  // Core results work as soon as the index arrives. Only archive searches
  // need the extra text, shared by both languages when their sources match.
  const wantsText=()=>Boolean(search.value.trim()) &&
    (!kind.value||kind.value==='insight'||kind.value==='document');
  let excerpts, reading=false, limited=false, attached=false;

  async function loadExcerpts(){
    if(!wantsText()||excerpts||reading||limited)return;
    reading=true;
    const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),10000);
    try{
      const response=await fetch(t('/ss-sphere/assets/v/archive-text-5d873dab6b5278b187dc.json','/ss-sphere/assets/v/archive-text-5d873dab6b5278b187dc.json'),{
        mode:'same-origin',credentials:'same-origin',referrerPolicy:'no-referrer',
        redirect:'error',signal:stop.signal
      });
      if(!response.ok)throw new Error('Missing article summaries');
      const payload=await response.json();
      if(payload.version!==finder.revision||!Array.isArray(payload.text)||
         !payload.text.every(s=>typeof s==='string'))throw new Error('Archive mismatch');
      excerpts=payload.text;
    }catch{
      limited=true;
    }finally{
      clearTimeout(timer);
      reading=false;
    }
    // A late response must apply to the current filter, never an old query.
    if(rows&&wantsText())render();
  }

  function excerptStatus(){
    status.hidden=true;
    status.textContent='';
    if(!wantsText()||attached)return;
    if(excerpts){
      const articles=rows.filter(row=>row.archive);
      if(articles.length===excerpts.length){
        articles.forEach((row,i)=>{row.description=excerpts[i];});
        attached=true;
        excerpts=null;
        return;
      }
      excerpts=null;
      limited=true;
    }
    status.hidden=false;
    if(!limited){
      status.textContent=t('Also checking article summaries…','جارٍ البحث في ملخّصات المقالات أيضًا…');
      loadExcerpts();
      return;
    }
    status.textContent=t('Article summaries could not be searched. ',
                         'تعذّر البحث في ملخّصات المقالات. ');
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent=t('Retry with summaries','أعِد البحث في الملخّصات');
    retry.addEventListener('click',()=>{
      search.focus();limited=false;render();
    });
    status.append(retry);
  }

  function render(){
    filters();
    if(!rows){
      snapshot();
      const filtered=!!(search.value.trim()||kind.value||language.value||topic.value);
      list.hidden=counter.hidden=more.hidden=filtered;
      request();return;
    }
    excerptStatus();
    const incomplete=reading&&wantsText();
    const k=kind.value;
    const selected=rows.filter(row=>{
      if(row.archive){
        return (!k||row.kind===k) && (!language.value||language.value===row.archive[0])
          && (!topic.value||topic.value===row.archive[1]);
      }
      return !language.value && !topic.value && (!k||k===row.kind||(k==='document'&&['tool','template'].includes(row.kind)));
    });
    let words=finder.words(search.value), correction='';
    let ranked=words.length?finder.rank(selected,words):selected;
    if(!ranked.length && words.length && words.length<=8){
      const suggestion=finder.correction(selected,words,rows);
      if(suggestion){ranked=suggestion.rows;words=suggestion.parts;correction=suggestion.label;}
    }
    const hits=ranked.filter(r=>r.archive);
    if(words.length&&attached){
      const exact=new Set(hits);
      for(const row of selected){
        if(!row.archive||exact.has(row))continue;
        if(words.every(w=>finder.matches(row.text,w)||finder.matches(row.description,w)))hits.push(row);
      }
    }
    const resources=k||words.length?ranked.filter(r=>!r.archive):[];
    if(!incomplete)page=Math.min(page,Math.ceil(hits.length/size)||1);
    relatedPage=Math.min(relatedPage,Math.ceil(resources.length/sizeExtra)||1);
    const qs=snapshot();
    const visible=hits.slice(0,page*size).map(card);
    const extras=resources.slice(0,relatedPage*sizeExtra).map(resource);
    for(const node of visible)setParams(node.querySelector('h2 a'),qs);
    sync(grid,extras);sync(list,visible);
    related.hidden=!extras.length;
    other.hidden=extras.length===resources.length;
    more.hidden=visible.length===hits.length;
    none.hidden=incomplete||hits.length+extras.length>0;
    const message=t('Showing '+num(visible.length)+' of '+num(hits.length)+(hits.length===1?' entry':' entries'),
      'عرض '+num(visible.length)+' من '+num(hits.length)+' مادة');
    const note=t(num(resources.length)+(resources.length===1?' related resource':' related resources'),'موارد ذات صلة ('+num(resources.length)+')');
    counter.textContent=(correction?t('Closest match “'+correction+'”. ','أقرب تطابق «'+correction+'». '):'')+
      (extras.length?(hits.length?message+' · '+note:note):message);
    if(articleFocus>=0&&visible[articleFocus])visible[articleFocus].querySelector('h2 a').focus();
    if(resourceFocus>=0&&extras[resourceFocus])extras[resourceFocus].focus();
    articleFocus=resourceFocus=-1;
    if(requested)focusReturn();
    if(!incomplete)requested=false;
  }
  async function request(){
    if(rows||pending)return;
    pending=true;counter.setAttribute('aria-busy','true');
    more.setAttribute('aria-disabled','true');
    const buttonLabel=more.textContent;
    more.textContent=t('Loading…','جارٍ التحميل…');
    status.hidden=false;status.textContent=t('Loading the catalog…','جارٍ تحميل الفهرس…');
    try{
      if(!finder || stamp.dataset.catalog!==finder.revision)throw new Error('Outdated catalog');
      const data=finder.load();
      loadExcerpts();
      rows=await data;
      status.hidden=true;status.textContent='';list.hidden=counter.hidden=false;render();
    }catch{
      status.textContent=t('The full index is unavailable. Browse all archive titles below.','تعذّر تحميل الفهرس. يمكنك تصفّح كل عناوين الأرشيف أدناه.');
      const retry=document.createElement('button');retry.type='button';
      retry.textContent=t('Retry','أعد المحاولة');retry.addEventListener('click',()=>{search.focus();request();});
      status.append(retry);
      more.hidden=true;
      if(page>1 && !list.hidden)retry.focus();
    }finally{
      pending=false;counter.removeAttribute('aria-busy');
      more.removeAttribute('aria-disabled');more.textContent=buttonLabel;
    }
  }
  function restore(){
    const state=currentParams();
    relatedPage=Math.max(1,parseInt(state.get('related'),10)||1);
    page=Math.max(1,parseInt(state.get('page'),10)||1);
    search.value=(state.get('q')||'').slice(0,100);
    for(const field of [kind,language,topic]){
      const value=state.get(field.id);
      field.value=Array.from(field.options).some(o=>o.value===value)?value:'';
    }
    if(topic.value&&!kind.value)kind.value='insight';
    filters();requested=true;
    if(state.size||rows)render();
    else more.hidden=false;
  }
  function resetPage(){
    page=relatedPage=1;articleFocus=resourceFocus=-1;requested=false;render();
  }
  other.addEventListener('click',event=>{
    resourceFocus=event.detail===0?relatedPage*sizeExtra:-1;
    relatedPage++;render();
  });
  search.addEventListener('input',resetPage);
  for(const field of [kind,language,topic])field.addEventListener('change',resetPage);
  find('clear').addEventListener('click',()=>{
    search.value=kind.value=language.value=topic.value='';
    resetPage();search.focus();
  });
  more.addEventListener('click',event=>{
    if(pending)return;
    articleFocus=event.detail===0?page*size:-1;
    page++;render();
  });
  document.querySelector('.library').addEventListener('click',event=>{
    if(!list.contains(event.target)&&!grid.contains(event.target))return;
    const link=event.target.closest('a');
    if(!link||event.defaultPrevented||event.button||event.altKey||event.metaKey||event.shiftKey||event.ctrlKey)return;
    try{history.replaceState({...history.state,libraryFocus:link.href},'',location.href);}catch{}
  });
  function focusReturn(){
    const target=history.state?.libraryFocus;
    if(!target||document.activeElement!==document.body)return;
    const a=Array.from(document.querySelectorAll('#list h2 a,#lib-hits a')).find(el=>el.href===target);
    if(a)a.focus({preventScroll:true});
  }
  window.addEventListener('pageshow',focusReturn);
  window.addEventListener('popstate',restore);
document.querySelectorAll('main [data-wait]').forEach(el=>{
    el.disabled=false;
    el.removeAttribute('data-wait');
  });
  find('library-direct').remove();
  if(!document.documentElement.classList.contains('ready')){
    search.closest('.filters').classList.remove('js');
    find('searchnote').classList.remove('js');
  }
    restore();
})();
