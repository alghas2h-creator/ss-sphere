(()=>{
 const q=document.querySelector('#kit-filter'),stage=document.querySelector('#kit-stage'),result=document.querySelector('#kit-count'),ar=document.documentElement.lang==='ar';
 const cards=[...document.querySelectorAll('.v3-book')];
 const norm = s => s.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/[ٱأإآ]/g,'ا').replace(/[ىی]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه')
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    .replace(/\b(?:[a-z]\.\s*){1,4}[a-z]\b\.?/g,s=>s.replace(/[.\s]/g,''))
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const index=new Map(cards.map(card=>[card,' '+norm(card.textContent+' '+card.dataset.alias)+' ']));
 const matches=(card,word)=>index.get(card).includes(/^(pr|rfi|rfp|rfq|raci|pqq|kpi)$/.test(word)?' '+word+' ':word);
 function filter(){
  let n=0;
  for(const card of cards){
   card.hidden=!!((stage.value&&stage.value!==card.dataset.stage)||!norm(q.value).split(/\s+/).every(word=>matches(card,word)));
   if(!card.hidden)n++;
  }
  result.textContent=n?(ar?'عدد النماذج المعروضة '+n.toLocaleString('ar-SA-u-nu-arab'):n+(n===1?' template':' templates')):(ar?'لا توجد نتائج. جرّب كلمة أخرى أو امسح عوامل التصفية.':'No results. Change your terms or clear the filters.');
 }
 q.addEventListener('input',filter);stage.addEventListener('change',filter);
 function reveal(){
   const target=cards.find(card=>card.id===location.hash.slice(1));
   if(!target)return;
   if(target.hidden){stage.value=q.value='';filter()}
   target.tabIndex=-1;
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'start'});
 }
 addEventListener('hashchange',reveal);
 addEventListener('pageshow',event=>{filter();if(!event.persisted)reveal()});
 document.addEventListener('click',e=>{
   if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const link=e.target.closest('a[href]');
   if(location.hash&&link?.href===location.href)reveal();
 });
 document.querySelector('#kit-reset').onclick=()=>{stage.value=q.value='';filter();q.focus()};filter();
  document.querySelectorAll('main [data-wait]').forEach(el=>{
    el.disabled=false;
    el.removeAttribute('data-wait');
  });
})();
