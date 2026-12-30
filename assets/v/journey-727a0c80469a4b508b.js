(()=>{'use strict';
// Shared by the calculators, case, dashboards and operating guides. Like the cost comparison,
// keep a working sheet in this document's memory while the interface changes.
// Fetch only the public translation. Never serialize entries to a URL or storage.
const shellScripts=[...document.querySelectorAll('script[src]')].map(s=>s.getAttribute('src'));
function transferLanguage(root,key,take,mount,config=null){
 const ar=document.documentElement.lang==='ar',other=ar?'en':'ar';
 const originPath=(ar?'/ss-sphere/ar/':'/ss-sphere/')+key+'/';
 const target=(ar?'/ss-sphere/':'/ss-sphere/ar/')+key+'/';
 const which=root.id;
 const names=config?.scripts||(which==='analysis'?['tools','world','analysis_math','methods']:['tools','world','continuity_case']);
 let pending;
 const fail=()=>{
   const area=document.getElementById(which);
   if(!area)return;
   let alert=document.getElementById('mx-retry');
   if(!alert){
     alert=document.createElement('p');
     alert.id='mx-retry';alert.setAttribute('role','alert');alert.tabIndex=-1;
     area.before(alert);
   }
   alert.textContent=ar?'تعذّر تبديل اللغة. مدخلاتك محفوظة في هذه الصفحة. أعد المحاولة.':
     'The language could not be switched. Your entries are still on this page. Try again.';
   alert.focus();
 };
 async function change(link){
   if(pending)return;
   const ac=new AbortController();
   pending=ac;
   const timer=setTimeout(()=>ac.abort(),10000);
   link.setAttribute('aria-busy','true');
   document.getElementById('mx-retry')?.remove();
   try{
     const res=await fetch(target,{signal:ac.signal,mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer'});
     if(!res.ok||!res.headers.get('Content-Type')?.includes('text/html'))throw Error();
     const page=new DOMParser().parseFromString(await res.text(),'text/html');
     if(ac.signal.aborted||!root.isConnected||location.pathname!==originPath)return;
     const scripts=[...page.querySelectorAll('script[src]')];
     const host=page.getElementById(which);
     // Refuse redirects, unexpected modules, mismatched revisions and the wrong tool.
     if(page.documentElement.lang!==other||
        page.querySelector('link[rel="canonical"]')?.getAttribute('href')!==(["procurement-agent","procurement-decisions","procurement-journey","procurement-maturity"].includes(key)?'https://alghas2h-creator.github.io'+target:'https://ss-sphere.com'+target.slice(10))||
        page.querySelector("base,iframe,object,embed,script:not([src]):not([type='application/ld+json'])")||
        !host||scripts.length!==names.length||shellScripts.length!==names.length||
        !scripts.every((node,i)=>{
          const src=node.getAttribute('src');
          const match=/^\/ss-sphere\/assets\/v\/([\w-]+)-[a-f0-9]{18,20}\.js$/.exec(src);
          return match&&match[1]===names[i]&&src===shellScripts[i];
        }))throw Error();
     if(config){
       if(!host.querySelector(config.anchor))throw Error();
     }else if(which==='analysis'){
       const next=JSON.parse(host.dataset.model),old=JSON.parse(root.dataset.model);
       if(next.key!==old.key||next.slug!==old.slug||!host.querySelector('#mx-worksheet')||
          ['cols','settings'].some(k=>next[k].length!==old[k].length||next[k].some(([name,,type],j)=>old[k][j][0]!==name||old[k][j][2]!==type)))throw Error();
     }else if(!host.querySelector('#mp-restore')||!host.querySelector('#mp-cover'))throw Error();
     scripts.forEach(node=>node.remove());
     // Capture after the request so the visitor can keep editing during a slow load.
     const state=take();
     const previous=document.documentElement;
     const previousPath=location.pathname+location.search+location.hash;
     async function install(html,path){
       // Recreate the document lifetime and its global handlers. Only a literal
       // standards-mode skeleton goes through the parser, never form values.
       document.open();
       document.write('<!doctype html><html><head></head><body></body></html>');
       document.documentElement.replaceWith(html);
       window.history.replaceState(null,'',path);
       const body=document.body;
       body.inert=true;
       let limit;
       try{
         mount(state);
         // Only reload the existing navigation modules, from their original URLs.
         const navigation=Promise.all((config?shellScripts.filter((_,i)=>config.navigation.includes(i)):shellScripts.slice(0,2)).map(src=>new Promise((ok,bad)=>{
           const script=document.createElement('script');
           script.async=false;script.src=src;script.onload=ok;script.onerror=bad;
           document.head.append(script);
         })));
         await Promise.race([navigation,new Promise((_,bad)=>{limit=setTimeout(()=>bad(Error()),8000)})]);
       }finally{
         clearTimeout(limit);body.inert=false;document.close();
       }
     }
     try{
       await install(page.documentElement,target);
       const heading=document.querySelector(config?.heading||'.mx-heading h1');
       heading.tabIndex=-1;heading.focus({preventScroll:true});
       window.scrollTo({top:0,behavior:'instant'});
     }catch{
       if(previous!==document.documentElement){
         previous.querySelectorAll('script[src]').forEach(s=>s.remove());
         await install(previous,previousPath).catch(()=>{});
       }
       fail();
     }
   }catch{if(root.isConnected)fail()}
   finally{clearTimeout(timer);link.removeAttribute('aria-busy');pending=null}
 }
 document.addEventListener('click',event=>{
   const link=event.target.closest('a.language[hreflang]');
   if(!link||!root.isConnected||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||
      (link.target&&link.target!=='_self')||link.origin!==location.origin||link.pathname!==target||link.hreflang!==other||
      location.pathname!==originPath)return;
   event.preventDefault();event.stopPropagation();
   change(link);
 },true);
 window.addEventListener('pagehide',()=>pending?.abort());
}

// No persistent store. A file is only read or written at the reader's request.
function operating(kind){
 const root=document.getElementById('op-'+kind);
 const ar=document.documentElement.lang==='ar',t=(x,y)=>ar?y:x;
 const $=(s,r=root)=>r.querySelector(s), all=(s,r=root)=>Array.from(r.querySelectorAll(s));
 const text=(node)=>node.textContent.trim(),value=(s)=>$(s).value;
 const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
 const digits=s=>String(s).replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
 const current=(node,on)=>{if(on)node.setAttribute('aria-current','step');else node.removeAttribute('aria-current')};
 const jump=(el)=>{el.focus({preventScroll:true});el.scrollIntoView({block:'start',behavior:'instant'})};
 const url=id=>{if(id!==location.hash.slice(1))history.replaceState(null,'','#'+id)};
 function meter(states){
   $('#op-count').textContent=states.filter(Boolean).length;
   all('.op-node').forEach((c,i)=>c.classList.toggle('is-complete',!!states[i]));
 }
 function saveAs(name,s,type='text/plain'){
   const a=document.createElement('a'),href=URL.createObjectURL(new Blob([s],{type:type+';charset=utf-8'}));
   a.download='SS-Sphere-'+name+'-'+document.documentElement.lang+
     (type==='text/csv'?'.csv':type==='application/json'?'.json':'.txt');
   a.href=href;document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(href),30000);
 }
 function csv(name,rows){
   function cell(v){
     let s=String(v??'').replace(/\r\n?/g,'\n');
     if(/^[\s\u200B-\u200F\u202A-\u202E\u2066-\u2069]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
     return '"'+s.replace(/"/g,'""')+'"';
   }
   saveAs(name,'\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n','text/csv');
 }
 const keys=(o,list)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
   Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
 const str=(x,n,multi=false)=>typeof x==='string'&&x.length<=n&&
   !(multi?/[\x00-\x08\x0B-\x1F\x7F]/:/[\x00-\x1f\x7f]/).test(x);
 const series=(a,n,f)=>Array.isArray(a)&&a.length===n&&a.every(f);
 const index=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
 const command=(n,cb)=>all('[data-command="'+n+'"]').forEach(b=>b.addEventListener('click',cb));
 function files(take,valid,apply,clear){
   const input=$('#op-file'),msg=$('#op-message'),dialog=$('#op-confirm');
   let accept,trigger;
   const close=()=>{dialog.hidden=true;accept=null};
   function offer(button,label,action){
     trigger=button;accept=action;msg.textContent='';dialog.hidden=false;
     const line=$('strong',dialog);line.textContent=label;jump(line);
   }
   $('#op-back').onclick=()=>{close();trigger.focus()};
   $('#op-replace').onclick=()=>{
     const run=accept;if(!run)return;
     close();run();
   };
   $('#op-reset').onclick=ev=>offer(ev.currentTarget,t('Clear all entries in this tool, including both review tracks where available?','هل تريد مسح كل المدخلات في هذه الأداة، بما فيها مسارا التقييم إن وُجدا؟'),clear);
   $('#op-save').onclick=()=>{
     close();
     const data=take();
     if(!valid(data)){msg.textContent=t('Check invalid fields before saving.','راجع الحقول غير الصالحة قبل الحفظ.');return}
     saveAs(kind,JSON.stringify({format:'ss-sphere/'+kind+'/1',data}),'application/json');
     msg.textContent=t('Keep the downloaded file private. Open it here to continue.','احتفظ بالملف في مكان خاص وافتحه هنا للمتابعة.');
   };
   $('#op-open').onclick=()=>{close();input.value='';input.click()};
   input.onchange=async()=>{
     const f=input.files[0];if(!f)return;
     try{
       if(f.size>240000||!/\.json$/i.test(f.name))throw Error();
       const p=JSON.parse(await f.text());
       if(!keys(p,['format','data'])||p.format!=='ss-sphere/'+kind+'/1'||!valid(p.data))throw Error();
       if(root.isConnected&&input.files[0]===f)offer($('#op-open'),t('Replace your current entries with those in this file?','هل تريد استبدال المدخلات الحالية بمحتويات هذا الملف؟'),()=>apply(p.data));
     }catch{msg.textContent=t('This file does not match this tool. Your entries are unchanged.','هذا الملف لا يطابق الأداة. لم تتغيّر مدخلاتك.')}
   };
 }
 function printLayout(produce){
   function before(){
     if($('#op-pages'))return;
     const pages=document.createElement('div');
     pages.id='op-pages';
     const clean=x=>escape(x||'—').replace(/\n/g,'<br>');
     const pair=(label,v)=>'<p><b>'+escape(label)+'</b> · '+clean(v)+'</p>';
     const iso=x=>'<bdi dir="ltr">'+clean(x)+'</bdi>';
     function sheet(caption,trail,body,slug){
       const article=document.createElement('article');
       article.className='op-report';
       article.innerHTML='<div class="op-heading"><b>SS Sphere</b><span>'+clean(text($('.op-title h1')))+'</span><strong>'+clean(trail)+'</strong></div>'+
        '<h2>'+clean(caption)+'</h2>'+body+'<div class="op-sign"><bdi dir="ltr">alghas2h-creator.github.io'+escape(location.pathname+slug)+'</bdi><b>'+clean(text($('.op-by')))+'</b></div>';
       pages.append(article);
     }
     produce(sheet,pair,iso,clean);
     root.append(pages);
     root.classList.add('op-printing');
   }
   function after(){
     $('#op-pages')?.remove();
     root.classList.remove('op-printing','op-print-all');
   }
   window.addEventListener('beforeprint',before);
   window.addEventListener('afterprint',after);
   command('print',()=>window.print());
   command('print-all',()=>{root.classList.add('op-print-all');window.print()});
 }
 // Handle regular deep links while keeping the browser's modified-click behaviour.
 function links(find,go){
   root.addEventListener('click',ev=>{
     const a=ev.target.closest('a[href^="#"]');
     if(!a||ev.button||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
     const n=find(a.hash.slice(1));if(n<0)return;
     ev.preventDefault();go(n,true);
   });
   window.addEventListener('hashchange',()=>{const n=find(location.hash.slice(1));if(n>=0)go(n,true)});
 }
 function bind(take,mount,anchor){
   root.classList.add('op-ready');
   transferLanguage(root,'procurement-'+kind,take,mount,{anchor,heading:'.op-title h1',scripts:['tools','world',kind],navigation:[0,1]});
 }
 return {root,ar,t,$,all,text,value,escape,digits,current,jump,url,meter,saveAs,csv,keys,str,series,index,files,command,links,bind,printLayout};
}

function mount(initial){
 const {root,t,$,all,text,value,escape:esc,digits,current,jump,url,meter,saveAs,csv,keys,str,series,index,files,command,links,bind,printLayout}=operating('journey');
 const stages=all('.op-stage'),rail=all('[data-step]'),names=stages.map(s=>text($('h2',s)));
 const sector=$('#op-sector'),role=$('#op-role'),week=$('#op-week'),holidays=$('#op-holidays'),asof=$('#op-asof');
 const start=$('#op-start'),days=$('#op-days'),finish=$('#op-finish');
 const fields=[start,days,finish,asof,holidays,week];
 const states=[t('Waiting','بانتظار الأدلة'),t('In progress','قيد العمل'),t('On hold','معلّقة'),t('Reviewed','تمت المراجعة')];
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const find=id=>stages.findIndex(s=>s.id===id);
 const empty=()=>({step:0,role:'',sector:'0',week:'5',holidays:'',asof:today,records:stages.map(s=>({
   flags:[false,false,false],notes:['','',''],decision:'pending',ref:'',start:'',days:s.dataset.target,finish:''}))});
 const iso=d=>d.toISOString().slice(0,10);
 function date(s,end='2101'){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'2000-01-01'||s>end+'-12-31')return false;
   const d=new Date(s+'T00:00:00Z');
   return Number.isFinite(+d)&&iso(d)===s;
 }
 function valid(s){
   return keys(s,['step','role','sector','week','holidays','asof','records'])&&index(s.step,stages.length)&&
     [...role.options].some(o=>o.value===s.role)&&['0','1','2'].includes(s.sector)&&['5','6','7'].includes(s.week)&&
     str(s.holidays,650)&&(!s.asof?s.asof==='':date(s.asof))&&series(s.records,stages.length,r=>
     keys(r,['flags','notes','decision','ref','start','days','finish'])&&series(r.flags,3,v=>typeof v==='boolean')&&
     series(r.notes,3,v=>str(v,320,true))&&['pending','hold','pass'].includes(r.decision)&&str(r.ref,80)&&
     (r.start===''||date(r.start,'2099'))&&str(r.days,4)&&(r.finish===''||date(r.finish)));
 }
 let state;
 function readClock(){
   const r=state.records[state.step];
   r.start=start.value;r.days=days.value;r.finish=finish.value;
   state.holidays=holidays.value;state.asof=asof.value;state.week=week.value;
 }
 function take(){readClock();return state}
 function timed(r){
   const n=digits(r.days).trim(),allDays=state.week==='7',fri=state.week==='5';
   const list=state.holidays.trim()?digits(state.holidays).split(/[,،]/).map(x=>x.trim()):[],skip=new Set(list);
   const fail=(node,message)=>({bad:node,label:t('Check dates','راجع التواريخ'),message,due:''});
   if(!/^\d{1,3}$/.test(n)||+n<1||+n>365)return fail(days,t('Choose 1–365 whole working days.','اختر عددًا صحيحًا من 1 إلى 365 يوم عمل.'));
   if(list.some(x=>!date(x))||skip.size!==list.length)return fail(holidays,t('Enter distinct valid dates, separated by commas. Use YYYY-MM-DD.','أدخل تواريخ صحيحة غير مكررة وافصل بينها بفاصلة بصيغة YYYY-MM-DD.'));
   const count=Number(n),remainder=count%100;
   const label=count===1?t('1 workday','يوم عمل واحد'):
     t(count+' workdays',count===2?'يوما عمل':count+(remainder>=3&&remainder<=10?' أيام عمل':' يوم عمل'));
   if(!r.start&&!r.finish)return {label,message:t('Add a start date to calculate the due date.','أدخل تاريخ البدء لحساب الاستحقاق.'),due:''};
   if(!date(r.start,'2099'))return fail(start,t('Choose a valid start date in 2000–2099.','اختر بداية صحيحة بين 2000 و2099.'));
   if(!date(state.asof))return fail(asof,t('Set a valid review date.','حدّد تاريخ مراجعة صحيحًا.'));
   if(r.finish&&(!date(r.finish)||r.finish<r.start||r.finish>state.asof))return fail(finish,t('Completion must be between start and review.','يجب أن يقع الإنجاز بين تاريخ البداية وتاريخ المراجعة.'));
   const day=new Date(r.start+'T00:00:00Z');let left=Number(n);
   while(left>0){
     day.setUTCDate(day.getUTCDate()+1);
     const k=day.getUTCDay();
     if((allDays||!(k===6||k===(fri?5:0)))&&!skip.has(iso(day)))left--;
   }
   const due=iso(day),late=(r.finish||state.asof)>due;
   const message=r.finish?(late?t('Completed late','اكتملت بعد الموعد'):t('Completed on time','اكتملت في الموعد')):
     state.asof<r.start?t('Scheduled','مجدولة'):late?t('Overdue · escalate','متأخرة · صعّد'):state.asof===due?t('Due today','مستحقة اليوم'):t('Open · within target','مفتوحة ضمن المدة');
   return {label,due,late,message};
 }
 function status(r){
   if(r.decision==='hold')return 2;
   const tasks=r.flags.filter(Boolean).length,notes=r.notes.filter(n=>n.trim()).length;
   if(tasks===3&&notes===3&&r.decision==='pass'&&r.ref.trim())return 3;
   return tasks||notes||r.decision==='pass'||r.ref.trim()||r.start||r.finish?1:0;
 }
 // Keep the procedure in view while the reader checks a related decision.
 const clockBox=$('.op-clock'),parking=clockBox.parentElement,nodes=all('[data-node]');
 // These actions operate the currently selected branch. Keep them in document
 // order when a browser's default Tab cycle omits ordinary text links.
 function enableActions(box){
   for(const a of all('a[href]:not([tabindex])',box))a.tabIndex=0;
 }
 let panel='do';
 const scrollIfNeeded=(target,button)=>{
   target.focus({preventScroll:true});
   const rect=target.getBoundingClientRect(), top=button.getBoundingClientRect().top;
   if(rect.top<84||rect.bottom>innerHeight-134||top<80){
     const offset=Math.min(144,innerHeight*.22);
     window.scrollBy({top:rect.top-offset,behavior:'instant'});
   }
 };
 function panelFor(s,key){return key==='clock'?clockBox:key==='do'?$('.sx-base',s):$('[data-pane="'+key+'"]',s)}
 function choosePane(key,focus=false,sync=true){
   const s=stages[state.step],slot=$('.sx-slot',s),box=panelFor(s,key);
   if(!box)return;
   panel=key;
   if(clockBox.parentElement!==parking&&key!=='clock')parking.append(clockBox);
   for(const item of all('[data-pane]')){
     item.hidden=item!==box;
     if(item.tagName==='DETAILS'&&item.open!==(item===box))item.open=item===box;
   }
   if(key!=='do')slot.append(box);
   enableActions(box);
   all('[data-open]',s).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.open===key)));
   if(sync&&(focus||root.classList.contains('op-ready')&&location.hash.startsWith('#sx-')))url(address());
   if(focus)scrollIfNeeded($('summary,h3',box),$('[data-open="'+key+'"]',s));
 }
 all('details[data-pane]').forEach(details=>details.addEventListener('toggle',()=>{
   if(!details.open&&!details.hidden&&details.dataset.pane===panel){
     const source=$('[data-open="'+panel+'"]',stages[state.step]);
     choosePane('do');source.focus({preventScroll:true});
   }
 }));
 function highlight(i){
   nodes.forEach((link,j)=>{
     current(link,i===j);
     link.classList.toggle('in-phase',link.dataset.cluster===stages[i].dataset.phase);
     link.classList.toggle('behind',j<i);
   });
   all('[data-cluster-title]').forEach(node=>current(node,node.dataset.clusterTitle===stages[i].dataset.phase));
 }
 function model(){
   const img=$('.sx-object img'),box=$('.sx-object'),toggle=$('.sx-explode'),label=$('span',toggle);
   const views=img.dataset.frames.split(' '),reel=img.dataset.reel;
   let open=false,running=0,cache;
   const insight=$('.sx-insight');
   const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
   const lazy=key=>{const pic=new Image();pic.src=key;return pic.decode().then(()=>pic)};
   const frames=()=>cache||(cache=lazy(reel).catch(()=>null));
   if(reel&&!reduced()&&!navigator.connection?.saveData){
     toggle.addEventListener('pointerenter',frames,{once:true});
     toggle.addEventListener('focus',frames,{once:true});
   }
   const show=(pos,target)=>{
     img.srcset=views[pos]+' 624w, '+views[pos+1]+' 1224w';img.src=views[pos+1];
     img.alt=target?t('Pump in sections with the impeller and gasket visible','مضخة مفكّكة تبيّن الدفّاعة وحلقة الإحكام'):t('Pump used at three production sites','مضخة مستخدمة في ثلاثة مواقع إنتاج');
     box.dataset.view=target?'parts':'whole';
     toggle.setAttribute('aria-pressed',String(target));
     label.textContent=target?t('Reassemble','أعد التجميع'):t('See inside','اعرض المكوّنات');
     insight.textContent=target?t('One spare still needs a repair crew.','حتى المضخة الاحتياطية تحتاج إلى فريق صيانة.'):'';
   };
   toggle.onclick=async()=>{
     if(running)return;
     const id=++running,target=!open,pos=target?2:0;
     toggle.setAttribute('aria-busy','true');
     const next=views[pos+(img.getBoundingClientRect().width*devicePixelRatio>624?1:0)];
     try{
       const [pic,sheet]=await Promise.all([lazy(next),reel&&!reduced()&&!navigator.connection?.saveData?
         Promise.race([frames(),new Promise(res=>setTimeout(()=>res(null),900))]):null]);
       if(!root.isConnected||id!==running)return;
       if(sheet&&!reduced()){
         const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
         canvas.width=652;canvas.height=382;box.append(canvas);
         const g=canvas.getContext('2d');
         if(g){
           const origin=performance.now();
           await new Promise(done=>{
             let last=-1;
             const tick=now=>{
               let f=Math.min(30,Math.max(0,Math.round((now-origin)*.023)));
               if(!target)f=30-f;
               if(f!==last){
                 g.clearRect(0,0,652,382);g.drawImage(sheet,652*(f%6),382*Math.floor(f/6),652,382,0,0,652,382);
                 last=f;img.style.visibility='hidden';
               }
               if(now-origin>=1320||!root.isConnected||reduced())done();else requestAnimationFrame(tick);
             };requestAnimationFrame(tick);
           });
         }
       }
       if(!root.isConnected)return;
       open=target;show(pos,target);
       await img.decode().catch(()=>{img.removeAttribute('srcset');img.src=pic.src});
     }catch{
       insight.textContent=t('The detail could not load. The case still works below.','تعذّر عرض التفاصيل. يمكنك متابعة الحالة أدناه.');
     }finally{
       $('canvas',box)?.remove();img.style.visibility='';toggle.removeAttribute('aria-busy');running=0;
     }
   };
 }
 const roleLabels=all('.op-raci thead th',stages[0]).slice(1).map(text);
 const rowCells=(tr)=>all('td',tr).map(td=>td.lastChild.textContent.trim());
 function duties(){
   const box=$('#op-duties');
   box.hidden=!state.role;
   if(!state.role){box.replaceChildren();return}
   const rows=[];
   stages.forEach((s,i)=>all('.op-raci tbody tr',s).forEach((tr,j)=>{
     const pos=tr.dataset.roles.split('.').findIndex(x=>x.includes(state.role));if(pos<0)return;
     rows.push('<li><a href="#'+s.id+'">'+(i+1)+' · '+esc(names[i])+'</a> <b>'+esc(roleLabels[pos])+'</b> · '+esc(text(all('.op-jobs span',s)[j]))+'</li>');
   }));
   box.innerHTML='<details class="op-fold"><summary>'+esc(text(role.selectedOptions[0]))+' · '+rows.length+t(' assignments',' مهمة')+'</summary><div><ol>'+rows.join('')+'</ol></div></details>';
 }
 function context(){
   all('[data-sector]').forEach(p=>p.hidden=p.dataset.sector!==state.sector);
   all('tr[data-roles]').forEach(tr=>{
     const codes=tr.dataset.roles.split('.');
     all('td',tr).forEach((cell,i)=>cell.classList.toggle('is-mine',!!state.role&&codes[i].includes(state.role)));
   });
   duties();
 }
 function cellTitles(s){return all('.op-raci tbody th',s).map(text)}
 function metric(){
   const i=state.step,stage=stages[i],r=state.records[i],checks=state.records.map(status),complete=checks.map(v=>v===3);
   meter(complete);
   const clocks=state.records.map(timed),clock=clocks[i];
   for(const f of fields){if(clock.bad===f)f.setAttribute('aria-invalid','true');else f.removeAttribute('aria-invalid')}
   $('[data-preview]',stage).textContent=clock.bad?t('Check inputs','راجع المدخلات'):clock.label+(clock.due?' · '+clock.due:'');
   $('#op-sla').textContent=(clock.due?clock.due+' · ':'')+clock.message;
   $('#op-due').textContent=clock.bad?clock.message:clock.label+(clock.due?' · '+clock.due:'');
   $('.op-clock').classList.toggle('is-late',!!(clock.bad||clock.late));
   const missing=[];
   if(!r.flags.every(Boolean))missing.push(t('procedure checks','خطوات التنفيذ'));
   if(!r.notes.every(v=>v.trim()))missing.push(t('notes','الملاحظات'));
   if(r.decision!=='pass')missing.push(t('review decision','قرار المراجعة'));
   if(!r.ref.trim())missing.push(t('reference','المرجع'));
   $('.op-record .op-check',stage).textContent=states[checks[i]]+(checks[i]===2?t(' · Resolve the escalation before handoff.',' · عالج التصعيد قبل التسليم.'):
     missing.length?' · '+t('Still needed — ','المتبقّي — ')+missing.join(t(', ','، ')):t(' · Ready for the authorised review.',' · جاهزة للمراجعة المعتمدة.'));
   const late=clocks.filter((c,j)=>c.late&&!state.records[j].finish).length;
   const summary=complete.filter(Boolean).length+t(' of 17 reviewed',' من 17 رُوجعت')+' · '+checks.filter(x=>x===2).length+t(' held',' معلّقة')+' · '+late+t(' overdue',' متأخرة');
   if(text($('#op-progress'))!==summary)$('#op-progress').textContent=summary;
   rail.forEach((a,k)=>{
     const st=checks[k];a.dataset.state=st;
     nodes[k].dataset.state=st;
     nodes[k].setAttribute('aria-label',String(k+1).padStart(2,'0')+' · '+names[k]+' · '+states[st]);
     $('span',a).textContent=['','•','!','✓'][st];
     a.setAttribute('aria-label',text($('bdi',a))+' '+names[k]+' · '+states[st]);
   });
   $('[data-command="first"]').disabled=complete.every(Boolean);
   const surface=$('#op-overview');
   const html=stages.map((s,k)=>{
     const c=clocks[k];
     return '<a href="#'+s.id+'" data-state="'+checks[k]+'"><bdi>'+String(k+1).padStart(2,'0')+'</bdi><span>'+esc(names[k])+
       '<small>'+states[checks[k]]+'</small></span><small'+(c.late||c.bad?' class="is-late"':'')+'>'+(c.due?'<bdi>'+c.due+'</bdi><br>'+c.message:esc(c.label))+'</small></a>';
   }).join('');
   if(surface.dataset.view!==html){surface.innerHTML=html;surface.dataset.view=html}
 }
 function go(i,focus=false,initial=false,intoPane=false){
   if(!index(i,stages.length))return;
   if(!initial)readClock();
   state.step=i;const s=stages[i];
   highlight(i);choosePane('do',false,false);
   stages.forEach((n,k)=>{n.hidden=k!==i;current(rail[k],i===k)});
   all('[data-phase-link]').forEach(a=>current(a,a.dataset.phaseLink===s.dataset.phase));
   $('#op-step').value=s.id;$('#op-prev').disabled=i===0;$('#op-next').disabled=i===stages.length-1;
   $('#op-jump').textContent=i===stages.length-1?t('Review all steps','راجع الخطوات'):t('Next · ','التالي · ')+names[i+1];
   const r=state.records[i];
   start.value=r.start;days.value=r.days;finish.value=r.finish;
   metric();if(!intoPane&&(!initial||focus))url(s.id);
   if(focus)jump($('h2',s));
 }
 function restore(s,focus=true){
   state=s;sector.value=s.sector;role.value=s.role;week.value=s.week;holidays.value=s.holidays;asof.value=s.asof;
   stages.forEach((n,k)=>{
     const r=s.records[k];
     all('[data-job]',n).forEach((j,m)=>j.checked=r.flags[m]);
     all('[data-field]',n).forEach((f,m)=>f.value=r.notes[m]);
     $('[data-decision]',n).value=r.decision;$('[data-ref]',n).value=r.ref;
   });
   context();go(s.step,focus,true);
 }
 stages.forEach((s,i)=>{
   s.addEventListener('input',()=>{
     const r=state.records[i];r.flags=all('[data-job]',s).map(el=>el.checked);r.notes=all('[data-field]',s).map(el=>el.value);
     r.decision=$('[data-decision]',s).value;r.ref=$('[data-ref]',s).value;metric();
   });
 });
 for(const f of fields)f.addEventListener('input',()=>{readClock();metric()});
 sector.onchange=()=>{state.sector=sector.value;context();choosePane('control')};
 role.onchange=()=>{state.role=role.value;context();if(role.value)choosePane('raci')};
 all('[data-open]').forEach(button=>button.onclick=()=>choosePane(button.dataset.open,true));
 model();
 $('#op-prev').onclick=()=>go(state.step-1,true);
 $('#op-next').onclick=()=>go(state.step+1,true);
 $('#op-step').onchange=ev=>go(find(ev.target.value),true);
 $('#op-jump').onclick=()=>state.step===stages.length-1?jump($('#op-overview a')):go(state.step+1,true);
 command('first',()=>go(state.records.findIndex(r=>status(r)!==3),true));
 // A financial milestone opens its evidence without resetting the visitor's records.
 const amounts=$('#case-amounts');
 enableActions(amounts);
 all('[data-cash]',amounts).forEach(a=>a.addEventListener('click',ev=>{
   if(ev.button||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
   const step=find(a.dataset.cash);
   if(step<0)return;
   ev.preventDefault();ev.stopPropagation();
   showBranch({step,pane:'example'});
 }));
 all('[data-return-cash]').forEach(button=>button.addEventListener('click',()=>{
   amounts.open=true;
   jump($('[data-cash="'+button.dataset.returnCash+'"]',amounts));
 }));
 links(find,go);
 command('raci',()=>{
   const rows=[[t('Stage','المرحلة'),t('Activity','المهمة'),t('Output','المُخرج'),...roleLabels]];
   stages.forEach((s,i)=>all('.op-raci tbody tr',s).forEach((tr,k)=>rows.push([names[i],text(all('.op-jobs span',s)[k]),text($('th',tr)),...rowCells(tr)])));
   csv('RACI',rows);
 });
 command('register',()=>{
   const rows=[[t('Sector','القطاع'),t('Stage','المرحلة'),t('Record status','حالة السجل'),t('Decision','القرار'),t('Reference','المرجع'),
     t('Start','البداية'),t('Target days','مدة الخدمة'),t('Due date','الاستحقاق'),t('Completion','الإنجاز'),t('Review date','تاريخ المراجعة'),
     t('SLA','حالة الخدمة'),t('Weekend','العطلة'),t('Holidays','الإجازات'),...[1,2,3].flatMap(n=>[t('Task ','الخطوة ')+n,t('Checked','اكتملت'),t('Output','المُخرج'),t('Note','ملاحظة')])]];
   stages.forEach((s,i)=>{
     const r=state.records[i],c=timed(r),labels=cellTitles(s);
     rows.push([text(sector.selectedOptions[0]),names[i],states[status(r)],text($('[data-decision]',s).selectedOptions[0]),r.ref,
       r.start,digits(r.days),c.due,r.finish,state.asof,c.message,text(week.selectedOptions[0]),state.holidays,
       ...all('.op-jobs span',s).flatMap((n,k)=>[text(n),r.flags[k]?1:0,labels[k],r.notes[k]])]);
   });
   csv('handover-register',rows);
 });
 command('sheet',()=>{
   const i=state.step,s=stages[i],r=state.records[i],c=timed(r),labels=cellTitles(s);
   const out=['SS Sphere · '+names[i],text(sector.selectedOptions[0])+' · '+states[status(r)],text($('.op-question',s)),'',
     ...all('.op-transfer>div',s).map(el=>text($('b',el))+' — '+text($('p',el))),''];
   all('.op-raci tbody tr',s).forEach((tr,k)=>{
     out.push((r.flags[k]?'[x] ':'[ ] ')+text(all('.op-jobs span',s)[k]));
     rowCells(tr).forEach((v,m)=>out.push('  '+roleLabels[m]+' — '+v));
     out.push(labels[k]+' — '+(r.notes[k]||'________'), '');
   });
   out.push(...all('.op-control h4,.op-control p:not([hidden]),.op-hold h3,.op-hold p',s).map(text),'',
     text($('.op-path p',s)), 'SLA · '+(r.start||'—')+' / '+c.label+' / '+(c.due||'—'),text(week.selectedOptions[0])+' · '+(state.holidays||'—'),
     t('Review date','تاريخ المراجعة')+' · '+state.asof+' · '+c.message,t('Completion','الإنجاز')+' · '+(r.finish||'—'),
     text($('[data-decision]',s).selectedOptions[0])+' · '+(r.ref||'________'),text($('.op-record .op-check',s)),
     '',text($('.op-summary>p')),text($('.op-end p')));
   saveAs('handover-'+s.id,'\ufeff'+out.join('\r\n'));
 });
 printLayout((sheet,pair,iso,clean)=>{
   readClock();
   stages.forEach((s,i)=>{
     if(s.hidden&&!root.classList.contains('op-print-all'))return;
     const r=state.records[i],c=timed(r),seq=String(i+1).padStart(2,'0')+' / 17';
     const take=sel=>text($(sel,s)),titles=cellTitles(s);
     const cols=all('.op-raci thead th',s).map(th=>'<th>'+clean(text(th))+'</th>').join('');
     const table=all('.op-raci tbody tr',s).map((tr,j)=>'<tr><th>'+clean(titles[j])+'</th>'+rowCells(tr).map(v=>'<td>'+clean(v)+'</td>').join('')+'</tr>').join('');
     const tasks=all('.op-jobs span',s).map((n,k)=>'<p><bdi dir="ltr">'+(r.flags[k]?'[x]':'[   ]')+' '+(k+1)+'</bdi> · '+clean(text(n))+'</p>').join('');
     const notes=r.notes.map((v,j)=>'<p class="op-evidence"><b>'+clean(titles[j])+'</b> · '+clean(v)+'</p>').join('');
     const how=all('.op-transfer>div',s).map(d=>pair(text($('b',d)),text($('p',d)))).join('');
     const control=all('.op-control>div>h4',s).map((h,k)=>pair(text(h),text(h.nextElementSibling))+(k?'':'<p>'+clean(take('.op-control [data-sector]:not([hidden])'))+'</p>')).join('');
     const files=all('.op-resources a',s).map(a=>clean(a.textContent.replace($('small',a).textContent,'').trim())).join(' · ');
     const clock='<p><b>SLA</b> · '+clean(c.label)+' · '+clean(text(week.selectedOptions[0]))+' · '+clean(c.message)+' · '+t('As of ','في ')+iso(state.asof)+'</p>'+
       '<p>'+t('Start ','البداية ')+iso(r.start)+' · '+t('Due ','الاستحقاق ')+iso(c.due)+' · '+t('Completion ','الإنجاز ')+iso(r.finish)+'</p>'+
       (state.holidays?'<p>'+t('Excluded dates','تواريخ مستثناة')+' · '+iso(state.holidays)+'</p>':'');
     sheet(names[i],text(sector.selectedOptions[0])+' · '+seq,
       '<p class="op-report-question">'+clean(take('.op-question'))+'</p>'+clock+how+
       '<h3>'+clean(take('.op-do h3'))+'</h3>'+tasks+
       '<table><thead><tr>'+cols+'</tr></thead><tbody>'+table+'</tbody></table>'+
       control+pair(take('.op-hold h3'),take('.op-hold p'))+pair(take('.op-path summary'),take('.op-path p'))+
       pair(t('Fictional case','حالة افتراضية'),take('.op-example p'))+
       '<p><b>'+clean(take('.op-resources h3'))+'</b> · '+files+'</p>'+
       '<h3>'+clean(states[status(r)])+' · '+clean(text($('[data-decision]',s).selectedOptions[0]))+' · '+clean(r.ref)+'</h3>'+
       notes+'<p class="op-caveat">'+t('Internal targets only. Verify applicable deadlines, approvals and policy separately.','أهداف داخلية فقط. تحقّق من المهل والاعتمادات والسياسة المنطبقة على حدة.')+'</p>',
       '#'+s.id);
   });
 });
 files(take,valid,restore,()=>restore(empty()));
 // A pasted URL can open a particular branch. Only public stage keys and
 // fixed branch names belong in a fragment. Form input stays on this device.
 function branch(hash){
   const m=/^sx-([a-z]+)-(clock|raci|control|example|resources|do)$/.exec(hash);
   if(!m)return null;
   const i=find(m[1]);return i<0?null:{step:i,pane:m[2]};
 }
 const address=()=>panel==='do'?stages[state.step].id:'sx-'+stages[state.step].id+'-'+panel;
 function showBranch(dest){
   // Do not replace a deep link with the stage alone during the transition.
   go(dest.step,false,false,true);choosePane(dest.pane,true);
 }
 window.addEventListener('hashchange',()=>{
   const dest=branch(location.hash.slice(1));
   if(dest)showBranch(dest);
 });
 const destination=branch(location.hash.slice(1));
 const position=destination?.step??find(location.hash.slice(1)),first=initial?.work||initial||empty();
 if(!initial&&position>=0)first.step=position;
 restore(first,false);if(initial)url(stages[state.step].id);
 const selected=initial?initial.panel:destination?.pane;
 if(selected&&['do','clock','resources','control','raci','example'].includes(selected))choosePane(selected);
 bind(()=>({work:take(),panel}),mount,'#op-step');
 if(!initial&&position>=0)requestAnimationFrame(()=>{
    if(position!==state.step)return;
    if(destination)choosePane(destination.pane,true);
    else jump($('h2',stages[position]));
 });
}
mount();

})();
