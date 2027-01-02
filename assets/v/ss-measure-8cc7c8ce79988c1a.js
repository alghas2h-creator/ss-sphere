/* SS Sphere consented aggregate analytics. No remote code, user IDs, form contents or raw query strings. */
(() => {
 'use strict';
 if (location.protocol !== 'https:' || location.hostname !== 'ss-sphere.com' || window.top !== window.self) return;
 const key='ss.stats.permission.v1', sourceKey='ss.stats.source.v1';
 const lifetime=180*86400000;
 const blocked=()=>navigator.globalPrivacyControl===true||['1','yes'].includes(navigator.doNotTrack)||window.doNotTrack==='1';
 const incoming=new URL(location.href);
 let referring='';
 try{referring=new URL(document.referrer).hostname.toLowerCase()}catch{}
 const same=referring==='ss-sphere.com'||referring==='www.ss-sphere.com';
 const known=[
  ['x',['t.co','x.com','twitter.com']],['google',['google.com','google.com.sa','google.co.uk','google.ae','google.de','google.fr','google.es','google.co.in']],
  ['bing',['bing.com']],['duckduckgo',['duckduckgo.com']],['linkedin',['linkedin.com','lnkd.in']],
  ['instagram',['instagram.com']],['facebook',['facebook.com','fb.com']],['youtube',['youtube.com','youtu.be']],
  ['whatsapp',['whatsapp.com','wa.me']],['chatgpt',['chatgpt.com','chat.openai.com']],['perplexity',['perplexity.ai']],
  ['reddit',['reddit.com']],['github',['github.com']],['yahoo',['yahoo.com']],['baidu',['baidu.com']]
 ];
 let refDomain='',channel=referring&&!same?'other':'unknown';
 for(const [name,hosts] of known){
  const match=hosts.find(h=>referring===h||referring.endsWith('.'+h));
  if(match){channel=name;refDomain=match;break;}
 }
 // Never forward arbitrary tracking values, link targets, search terms or fragments.
 const src=(incoming.searchParams.get('utm_source')||'').toLowerCase();
 const fromX=['x','twitter','t.co','x.com','twitter.com'].includes(src);
 const campaigns=['ss_procurement','procurement_challenge','procurement_cases','rfq','january_2027'];
 const creatives=['ar','en','bilingual','pinned','profile','rfq_ar','rfq_en','challenge','assessment','sla','sourcing','ai_bids','article','template'];
 let labels='';
 if(fromX){
  const tags=new URLSearchParams({utm_source:'x',utm_medium:'social'});
  for(const [k,list] of [['utm_campaign',campaigns],['utm_content',creatives]]){
   const value=incoming.searchParams.get(k);
   if(list.includes(value))tags.set(k,value);
  }
  labels='?'+tags.toString();channel='x';
 }
 const validChannels=new Set([...known.map(a=>a[0]),'unknown','other']);
 let prefs=null,marker=null,viewed='',activeSource='',first=true,openBy=null;
 const eventsDone=new Set();
 function read(){
  if(blocked())return 'deny';
  try{
   const data=JSON.parse(localStorage.getItem(key));
   if(data && ['allow','deny'].includes(data.choice) && Number.isFinite(data.time) && Date.now()>=data.time && Date.now()-data.time<lifetime)return data.choice;
  }catch{}
  return null;
 }
 function clearSource(){
  activeSource='';
  try{sessionStorage.removeItem(sourceKey)}catch{}
 }
 function getSource(){
  if(!activeSource){
   activeSource=channel;
   if(same&&!fromX){
    try{
     const previous=JSON.parse(sessionStorage.getItem(sourceKey));
     if(previous && validChannels.has(previous.source) && Date.now()-previous.time<1800000 && Date.now()>=previous.time)activeSource=previous.source;
    }catch{}
   }
  }
  try{sessionStorage.setItem(sourceKey,JSON.stringify({source:activeSource,time:Date.now()}))}catch{}
  return activeSource;
 }
 function path(){
  const actual=location.pathname.replace(/index\.html$/,'');
  return marker && marker.dataset.route===actual && /^\/[a-zA-Z0-9_/-]*$/.test(actual)?actual:'';
 }
 function emit(name,detail={},unique=false){
  const route=path();
  if(!route || prefs!=='allow'||blocked()||document.prerendering||navigator.onLine===false)return;
  const saved=read();
  if(saved==='deny'||(saved===null&&!sessionOnly))return;
  if(name&&unique&&eventsDone.has(name))return;
  if(!name && viewed===route)return;
  if(!name) viewed=route;
  if(name&&unique)eventsDone.add(name);
  const source=getSource();
  const data={language:marker.lang,channel:source,...detail};
  const payload={website:'7e622dbe-0e0a-4807-8c51-055ea5d6ba96',hostname:'ss-sphere.com',
   language:navigator.language||marker.lang, url:route+(first?labels:''),
   referrer:first&&refDomain?'https://'+refDomain+'/':'', title:marker.dataset.label};
  if(name){payload.name=name;payload.data=data}
  try{
   fetch('https://gateway.umami.is/api/send',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
    redirect:'error',cache:'no-store',keepalive:true,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({type:'event',payload})}).catch(()=>{});
  }catch{}
 }
 let sessionOnly=false;
 function reflect(){
  const signal=blocked();
  if(signal)prefs='deny';
  if(prefs==='deny')clearSource();
  marker.querySelector('[data-ss-yes]').hidden=signal;
  marker.querySelector('[data-ss-explain]').hidden=signal;
  marker.querySelector('[data-ss-protected]').hidden=!signal;
  marker.querySelector('[data-ss-no]').hidden=signal;
  marker.querySelector('[data-ss-close]').hidden=!signal;
  const status=marker.querySelector('[data-ss-status]');
  status.textContent=prefs==='allow'?status.dataset.on:prefs==='deny'?status.dataset.off:'';
  const panel=marker.querySelector('[data-ss-panel]');
  panel.hidden=!!prefs;
  marker.querySelector('[data-ss-settings]').setAttribute('aria-expanded',String(!panel.hidden));
  if(prefs==='allow')emit();
 }
 function setup(){
  const next=document.getElementById('ss-measure');
  if(!next||marker===next)return;
  if(marker){first=false;eventsDone.clear();viewed=''}
  marker=next;
  marker.hidden=false;
  const manage=document.querySelector('[data-ss-manage]');
  if(manage)manage.hidden=false;
  if(!sessionOnly)prefs=read();
  reflect();
 }
 function showSettings(btn){
  openBy=btn;
  const panel=marker.querySelector('[data-ss-panel]');
  panel.hidden=false;
  marker.querySelector('[data-ss-settings]').setAttribute('aria-expanded','true');
  panel.focus({preventScroll:true});
 }
 function choose(choice){
  prefs=choice;
  sessionOnly=false;
  try{localStorage.setItem(key,JSON.stringify({choice,time:Date.now()}))}catch{sessionOnly=true}
  reflect();
  if(openBy&&openBy.isConnected)openBy.focus({preventScroll:true});
  openBy=null;
 }
 document.addEventListener('click',event=>{
  if(!marker||!event.isTrusted||!event.target.closest)return;
  const el=event.target.closest('button,a,summary');
  if(!el)return;
  if(el.matches('[data-ss-settings],[data-ss-manage]')){showSettings(el);return}
  if(marker.contains(el)){
   if(el.matches('[data-ss-yes]'))choose('allow');
   if(el.matches('[data-ss-no]'))choose('deny');
   if(el.matches('[data-ss-close]'))reflect();
   return;
  }
  if(prefs!=='allow'||blocked())return;
  if(el.matches('a[href]')){
   let dest;
   try{dest=new URL(el.href)}catch{return}
   if(dest.protocol==='mailto:'){emit('email_click');return}
   if(dest.hostname==='x.com' && dest.pathname.toLowerCase()==='/a_alsheraim666'){emit('x_profile_click');return}
   if(dest.origin!==location.origin)return;
   const ext=dest.pathname.match(/\.(pdf|docx?|xlsx?|pptx?|zip|csv|txt|ics)$/i);
   if(ext||el.hasAttribute('download')){
    const kind=dest.pathname.includes('/workbooks/')?'workbook':dest.pathname.includes('/templates/')?'template':'resource';
    emit('download_click',{format:ext?ext[1].toLowerCase():'other',kind});return;
   }
   if(/\/contact\/$/.test(dest.pathname)){emit('contact_click');return}
   if(/\/challenge\/$/.test(dest.pathname)&&!path().endsWith('/challenge/')){emit('challenge_open');return}
   if(el.matches('[hreflang],.language'))emit('language_switch');
  }
  if(!el.closest('main'))return;
  if(el.matches('.pc-opt'))emit('challenge_start',{},true);
  else if(el.matches('[data-copy]')&&el.closest('#pc'))emit('challenge_copy_click');
  else if(el.matches('.ss-xlsx,[data-sheet],#pa-save,#sc-csv,#ux-report,[id$="-csv"],[id$="-xlsx"]'))emit('export_click');
  else if(el.matches('[data-print],#pa-again,#pa-print'))emit('print_click');
  else if(el.matches('#cw-memo'))emit('memo_click');
  else if(el.matches('#op-next,#op-prev'))emit('journey_explore',{},true);
  else if(el.matches('#send-inquiry'))emit('send_inquiry_click');
  else if(el.matches('#ux-load'))emit('import_click');
  else if(el.matches('a[data-view-link],.ux-tabs a,[role="tab"]')&&path().endsWith('/dashboard/'))emit('dashboard_explore',{},true);
 },true);
 function onInput(ev){
  if(!ev.isTrusted||prefs!=='allow'||!marker||!ev.target.closest('main'))return;
  const route=path();
  if(route.endsWith('/assessment/') && ev.target.matches('select[id^="pa-a"]')){
   emit('assessment_start',{},true);
   const fields=document.querySelectorAll('main select[id^="pa-a"]');
   if(fields.length===12 && Array.from(fields).every(node=>node.selectedIndex>0))emit('assessment_complete',{},true);
  }
  else if(route.endsWith('/procurement-journey/')&&ev.target.matches('#op-step,#op-sector,#op-role'))emit('journey_explore',{},true);
  else if(route.endsWith('/dashboard/')&&ev.target.matches('select'))emit('dashboard_explore',{},true);
  else if(route.endsWith('/challenge/')&&ev.target.id==='pc-qty')emit('quantity_test',{},true);
  else if(/\/(compare|savings|calculators|lab|toolkit\/[^/]+|strategic-sourcing|decision)\/$/.test(route) && ev.target.matches('input[type="number"],input[inputmode="decimal"],input[inputmode="numeric"],input[type="range"],select'))emit('calculator_use',{},true);
 }
 document.addEventListener('input',onInput,true);
 document.addEventListener('change',onInput,true);
 document.addEventListener('keydown',e=>{
  if(marker&&e.isTrusted&&e.key==='Escape'&&!e.defaultPrevented&&marker.querySelector('[data-ss-panel]:not([hidden])')?.contains(e.target)){
   if(!prefs)choose('deny');else reflect()
  }
 });
 window.addEventListener('storage',e=>{
  if(marker && (e.key===key||e.key===null)){sessionOnly=false;prefs=read();reflect()}
 });
 window.addEventListener('pageshow',e=>{if(e.persisted&&marker){if(!sessionOnly)prefs=read();reflect()}});
 document.addEventListener('prerenderingchange',()=>{if(marker)reflect()});
 const results=new MutationObserver(()=>{
  if(document.querySelector('#feedback[data-state="success"]')&&path().endsWith('/contact/'))emit('inquiry_success',{},true);
  const end=document.querySelector('#pc .pc-end');
  if(end&&!end.hidden&&document.querySelector('#pc.pc-on'))emit('challenge_complete',{},true)
 });
 function bind(){
  setup();results.disconnect();
  const end=document.querySelector('#pc .pc-end');
  const feedback=document.getElementById('feedback');
  if(feedback)results.observe(feedback,{attributes:true,attributeFilter:['data-state']});
  if(end)results.observe(end,{attributes:true,attributeFilter:['hidden']});
 }
 new MutationObserver(bind).observe(document.documentElement,{childList:true});
 bind();
})();
