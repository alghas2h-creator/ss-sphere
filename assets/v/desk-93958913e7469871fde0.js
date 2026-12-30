(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const ar=document.documentElement.lang==='ar';
  const t=(en,arabic)=>ar?arabic:en;
  const fmt=n=>n.toLocaleString(ar?'ar-SA-u-nu-arab':'en');
  const all=[...document.querySelectorAll('.issue7,.volume7')], journal=!!$('issues7');
  const fields=['q7','lang7','topic7','year7'].map($).filter(Boolean);
  const clean = s => s.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/[ٱأإآ]/g,'ا').replace(/[ىی]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه')
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    .replace(/\b(?:[a-z]\.\s*){1,4}[a-z]\b\.?/g,s=>s.replace(/[.\s]/g,''))
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const step=9,more=$('more7');
  let visible=step,matches=[];
  for(const card of all) card._words=clean(card.dataset.terms+' '+card.innerText);
  function show(offset=-1){
    const words=clean($('q7').value).split(' ').filter(Boolean);
    matches=all.filter(card=>words.every(w=>card._words.includes(w)) &&
      ['lang','topic','year'].every(k=>!$(k+'7')?.value || $(k+'7').value===card.dataset[k]));
    const shown=new Set(journal?matches.slice(0,visible):matches);
    for(const card of all)card.hidden=!shown.has(card);
    document.querySelectorAll('.chapter7').forEach(s=>s.hidden=![...s.querySelectorAll('article')].some(a=>!a.hidden));
    if(more)more.hidden=shown.size===matches.length;
    $('sum7').textContent=matches.length?t('Showing '+fmt(shown.size)+' of '+fmt(matches.length),'عرض '+fmt(shown.size)+' من '+fmt(matches.length)):
     t('No results. Try a shorter phrase or reset the filters.','لا توجد نتائج. اختصر عبارة البحث أو امسح عوامل التصفية.');
    if(offset>=0 && matches[offset])matches[offset].querySelector('a')?.focus();
  }
  function clear(){fields.forEach(e=>e.value='');visible=step;}
  function edit(){
    visible=step;
    if(location.hash && /^#(book-|story-|reading|post-)/.test(location.hash)){
      try{history.replaceState(null,'',location.pathname);}catch{}
      document.querySelectorAll('a.language').forEach(a=>a.hash='');
    }
    show();
  }
  fields.forEach(field=>field.addEventListener(field.id==='q7'?'input':'change',edit));
  $('reset7').addEventListener('click',()=>{clear();edit();$('q7').focus();});
  more?.addEventListener('click',()=>{const offset=visible;visible+=step;show(offset);});
  function reveal(){
    const id=location.hash.slice(1),card=id ? $(id) : null;
    if(!card||!/^((book|story|post)-[a-z0-9]+|reading|collection)$/.test(id)){show();return;}
    clear();visible=Math.max(step,step*Math.ceil((all.indexOf(card)+1)/step));show();
    requestAnimationFrame(()=>{card.scrollIntoView({block:'start'});if(card.matches('article,li')){card.tabIndex=-1;card.focus({preventScroll:true});}});
  }
  window.addEventListener('hashchange',reveal);reveal();
  document.querySelectorAll('main [data-wait]').forEach(el=>{
    el.disabled=false;
    el.removeAttribute('data-wait');
  });
  window.addEventListener('pageshow',()=>show());
  document.addEventListener('click',ev=>{
    const a=ev.target.closest('a[href]');
    if(a && a.hash && a.href===location.href && !ev.metaKey&&!ev.ctrlKey)reveal();
  });
  const dialog=$('reader7');if(!dialog||!dialog.showModal)return;
  const notes={
    '4-4':t('Introduction. What business objective is this purchase meant to support?','المقدمة. ما الهدف الذي يفترض أن تحقّقه عملية الشراء؟'),
    '4-6':t('Contents. Chapter one covers procurement’s evolution, business practices, market trends and ethics.','الفهرس. يعرض الفصل الأول تطوّر المشتريات وممارسات الأعمال واتجاهات السوق والاعتبارات الأخلاقية.'),
    '4-10':t('Opening chapter. Identify the decision that has to happen before asking for a price.','الفصل الأول. حدّد القرار الذي يسبق طلب السعر.'),
    '5-2':t('Contents. Drafting, contract principles, creating obligations, planning for interpretation and decision-making.','الفهرس. صياغة العقد وعناصره، ومبادئه، وإنشاء الاتفاقية والالتزامات، والتخطيط لتفسير العقد، وصنع القرار.'),
    '5-3':t('Introduction. Consider which risks the agreement should allocate.','المقدمة. حدّد المخاطر التي ينبغي أن يوزّعها العقد بين الطرفين.'),
    '5-6':t('Contract elements. Can a reader identify the parties and the agreed obligations?','عناصر العقد. هل يستطيع القارئ تحديد أطراف العقد والتزاماتهم؟'),
    '6-2':t('Introduction to the principles behind procurement decisions.','مقدّمة في المبادئ التي تؤثّر في قرارات الشراء.'),
    '6-4':t('First principle. Where can waste or a departure from the requirement enter the purchase?','المبدأ الأول. أين يمكن أن يحدث هدر أو انحراف عن الاحتياج؟'),
    '6-5':t('Second principle. What costs are missing from the quoted price?','المبدأ الثاني. ما التكاليف التي لا يشملها السعر المعروض؟')
  };
  let id,opener,items=[],pos=0;
  const view=$('image7'),zoom=$('zoom7');
  function render(){
    const key=id+(pos?'-'+items[pos]:'');
    const label=pos?t('Page ','صفحة ')+fmt(+items[pos]):t('Cover','الغلاف');
    view.src='/ss-sphere/assets/editions/'+key+'.webp';view.alt=$('title7').textContent+' · '+label;
    $('number7').textContent=label;
    $('caption7').textContent=label+' · '+(notes[key]||opener.closest('article').querySelector('.by7').textContent);
    $('next7').hidden=$('prev7').hidden=items.length<2;
    $('prev7').disabled=!pos;$('next7').disabled=pos===items.length-1;
    view.parentElement.scrollTop=0;view.parentElement.scrollLeft=0;
    zoom.setAttribute('aria-pressed','false');view.classList.remove('zoomed7');
  }
  function move(dir){
    const next=pos+dir;
    if(next<0||next>=items.length)return;
    const buttons=[$('prev7'),$('next7')],was=buttons.includes(document.activeElement);
    pos=next;render();
    if(was&&(!pos||pos===items.length-1))buttons[pos===0?1:0].focus({preventScroll:true});
  }
  for(const a of document.querySelectorAll('[data-art]')){
    a.setAttribute('aria-haspopup','dialog');
    a.addEventListener('click',ev=>{
      if(ev.button||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();opener=a;id=a.dataset.art;pos=0;
      items=['',...a.dataset.pages.split(',').filter(Boolean)];
      $('title7').textContent=a.closest('article').querySelector('h3').textContent;
      render();dialog.showModal();
    });
  }
  $('prev7').onclick=()=>move(-1);$('next7').onclick=()=>move(1);
  zoom.onclick=()=>{const on=view.classList.toggle('zoomed7');zoom.setAttribute('aria-pressed',String(on));};
  $('close7').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
  });
  dialog.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||view.classList.contains('zoomed7'))return;
    e.preventDefault();move((e.key==='ArrowRight')!==ar?1:-1);
  });
})();

(()=>{
 const journal=document.getElementById('issues7'), book=document.getElementById('collection');
 if(!journal&&!book)return;
 // Preserve public catalog position, never the visitor's search text.
 const key='sphere-reading-'+(journal?'journal':'books');
 function snapshot(){
  const visible=Array.from(document.querySelectorAll('.issue7:not([hidden]),.volume7:not([hidden])'));
  const item=visible.find(x=>x.getBoundingClientRect().bottom>120&&x.getBoundingClientRect().top<innerHeight);
  return {language:document.getElementById('lang7')?.value,topic:document.getElementById('topic7')?.value,year:document.getElementById('year7')?.value,id:item?.id,offset:item?.getBoundingClientRect().top,count:visible.length};
 }
 function restore(s){
  if(!s)return;
  for(const [id,v] of [['lang7',s.language],['topic7',s.topic],['year7',s.year]]){
   const e=document.getElementById(id);
   if(e&&typeof v==='string'&&e.value!==v&&Array.from(e.options).some(o=>o.value===v)){
    e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }
  const more=document.getElementById('more7');
  for(let n=0;n<12&&more&&!more.hidden&&document.querySelectorAll('.issue7:not([hidden])').length<s.count;n++)more.click();
  if(s.id&&document.getElementById(s.id))requestAnimationFrame(()=>{
   const card=document.getElementById(s.id);
   if(!card.hidden)window.scrollBy({top:card.getBoundingClientRect().top-s.offset,behavior:'instant'});
  });
 }
 addEventListener('DOMContentLoaded',()=>{
  try{
   const s=JSON.parse(sessionStorage.getItem(key)||'null');sessionStorage.removeItem(key);
   if(s?.path===location.pathname&&Date.now()-s.time<20000)restore(s.data);
   else if(history.state?.reading)restore(history.state.reading);
  }catch{}
 });
 document.addEventListener('click',e=>{
  const a=e.target.closest('a.language');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  const data=snapshot();
  try{
   history.replaceState({...history.state,reading:data},'');
   sessionStorage.setItem(key,JSON.stringify({path:new URL(a.href).pathname,time:Date.now(),data}));
  }catch{}
 });
})();
