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
