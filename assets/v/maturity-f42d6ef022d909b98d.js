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
 const {root,t,$,all,text,value,escape:esc,current,jump,url,meter,csv,keys,str,series,index,files,command,links,bind,printLayout}=operating('maturity');
 const areas=all('.op-area'),rail=all('[data-area]'),items=all('.op-item'),tabs=all('[data-audience]');
 const mode=['individual','organisation'],scales=all('[data-scale]'),target=$('#op-target'),period=$('#op-period');
 const modules=areas.map(a=>text($('h2',a)));
 const track=()=>({area:0,target:'3',period:'',answers:Array(16).fill(''),refs:Array(16).fill(''),baseline:null});
 const empty=()=>({mode:0,tracks:[track(),track()],example:null});
 const rated=x=>/^[0-4]$/.test(x);
 const validTrack=r=>keys(r,['area','target','period','answers','refs','baseline'])&&index(r.area,8)&&
   ['1','2','3','4'].includes(r.target)&&str(r.period,60)&&series(r.answers,16,n=>['','0','1','2','3','4','?'].includes(n))&&
   series(r.refs,16,s=>str(s,100))&&(r.baseline===null||
     (keys(r.baseline,['period','answers','refs','target'])&&series(r.baseline.refs,16,s=>str(s,100))&&['1','2','3','4'].includes(r.baseline.target)&&str(r.baseline.period,60)&&series(r.baseline.answers,16,x=>str(x,1)&&rated(x))));
 const valid=s=>keys(s,['mode','tracks','example'])&&index(s.mode,2)&&series(s.tracks,2,validTrack)&&
   (s.example===null||series(s.example,2,validTrack));
 let state=initial||empty();
 const active=()=> (state.example||state.tracks)[state.mode];
 const take=()=>state;
 const title=()=>text($('strong',tabs[state.mode]));
 const part=(i,sel)=>text($(sel+' [data-mode="'+state.mode+'"]',items[i]));
 const blank=t('Unanswered','بلا إجابة'),unknown=t('Unsure','غير متأكد');
 const rating=a=>a==='?'?unknown:a===''?blank:a;
 const total=answers=>answers.reduce((n,x)=>n+Number(x),0)*100/64;
 const fmt=n=>String(+n.toFixed(1));
 function scores(){
   const {target,answers}=active();
   const rows=answers.map((v,k)=>{
     const unknown=!rated(v),flag=items[k].dataset.critical==='1'&&(unknown||Number(v)<2);
     const gap=unknown?null:Math.max(0,Number(target)-Number(v));
     const reason=flag&&unknown?t('Verify essential control','تحقّق من الضابط الأساسي'):flag?t('Essential control below level 2','ضابط أساسي دون المستوى 2'):unknown?t('Find evidence','اجمع الأدلة'):gap?t('Below target','دون الهدف'):t('At target or above','بلغ الهدف أو تجاوزه');
     return {k,v,unknown,flag,gap,reason,priority:flag?0:unknown?1:gap?2:3};
   });
   const sorted=[...rows].sort((a,b)=>a.priority-b.priority||(b.gap??5)-(a.gap??5)||a.k-b.k);
   const known=rows.filter(x=>!x.unknown).length;
   const flags=rows.filter(x=>x.flag).length,needs=sorted.filter(z=>z.priority<3);
   const means=areas.map((_,k)=>{
     const pair=answers.slice(2*k,2*k+2);
     return pair.every(rated)?(Number(pair[0])+Number(pair[1]))/2:null;
   });
   return {rows,known,flags,needs,means,sorted,score:known===16?total(answers):null};
 }
 const find=id=>areas.findIndex(s=>s.id===id);
 const firstCheck=i=>$('input[type=radio]:checked',items[i])||$('input[type=radio]',items[i]);
 function verdict(k){
   const r=active(),a=r.answers[k],line=$('.op-verdict',items[k]);
   line.textContent=rated(a)?text(all('li',scales[state.mode])[Number(a)]):a==='?'?t('Find one example before rating this practice.','ابحث عن مثال قبل تقييم هذه الممارسة.'):t('Choose the highest level you can demonstrate.','اختر أعلى مستوى تستطيع إثباته.');
 }
 function detail(n){
   const {k,v,unknown,flag,gap}=n;
   const evidence=part(k,'.op-proof'),practice=part(k,'.op-suggestion');
   const owner=state.mode?t('Process owner and independent reviewer','صاحب الإجراء ومراجع مستقل'):t('You and a peer reviewer','أنت وزميل يراجع عملك');
   const first=(flag&&!unknown?t('Escalate the control gap before relying on this process. ','صعّد فجوة الضبط قبل الاعتماد على الإجراء. '):'')+
     (unknown?t('Collect evidence. ','اجمع دليلًا. '):t('Check the most recent example. ','راجع أحدث حالة. '))+evidence;
   const last=state.mode?t('Retest three fresh files, including an exception. Record the result and unresolved risks.','أعد اختبار ثلاثة ملفات جديدة بينها استثناء. وثّق النتيجة والمخاطر المتبقية.'):
          t('Demonstrate this on a new assignment. Ask a peer to check the result before you rescore.','طبّق الممارسة على مهمة جديدة. اطلب من زميل مراجعة النتيجة قبل إعادة التقييم.');
   return {owner,first,practice,last,question:part(k,'legend'),evidence,links:all('.op-suggestion a',items[k])};
 }
 function roadmap(needs,known){
   if(!known&&!active().answers.includes('?'))return '<p>'+t('Rate the first two practices to see your first area score. You can save and resume at any point.','قيّم أول ممارستين لتظهر نتيجة المجال الأول. يمكنك الحفظ والاستئناف في أي وقت.')+'</p>';
   if(!needs.length)return '<p>'+t('Every practice is at or above your target and no essential control is below 2. Recheck the weakest area on a new case in 90 days.','بلغت الممارسات الهدف أو تجاوزته وكل الضوابط الأساسية عند مستوى 2 على الأقل. أعد فحص أضعف مجال في حالة جديدة بعد 90 يومًا.')+'</p>';
   const group=needs.slice(0,Math.max(3,needs.filter(r=>r.flag).length));
   return '<h3>'+t('What to work on first','أولويات العمل')+'</h3><p>'+t('Showing ','نعرض ')+group.length+t(' of ',' من ')+needs.length+
       t(' open actions. Download the plan for every practice.',' إجراءً مفتوحًا. نزّل الخطة لتفاصيل كل الممارسات.')+'</p><div class="op-plans">'+group.map((row,k)=>{
     const d=detail(row);
     return '<details class="op-fold"'+(k===0?' open':'')+'><summary><span><small>'+
       (row.k+1)+' · '+row.reason+' · '+rating(row.v)+'</small>'+esc(d.question)+'</span></summary><div><p>'+d.owner+'</p><ol>'+
       [d.first,d.practice,d.last].map((s,i)=>'<li><b>'+[30,60,90][i]+t(' days',' يومًا')+'</b><span>'+esc(s)+'</span></li>').join('')+
       '</ol><div class="op-actions">'+d.links.map(a=>a.outerHTML).join('')+'<button type="button" data-review="'+row.k+'">'+t('Revisit answer','راجع الإجابة')+'</button></div></div></details>';
   }).join('')+'</div>';
 }
 function report(){
   const {rows,known,flags,needs,means,score}=scores(),r=active(),b=r.baseline;
   const bars=means.map((mean,j)=>{
     const filled=rows.slice(2*j,2*j+2).filter(v=>!v.unknown).length;
     const prior=b?(Number(b.answers[2*j])+Number(b.answers[2*j+1]))/2:null;
     return '<a href="#area-'+(j+1)+'"><span>'+esc(modules[j])+'</span><progress aria-hidden="true" value="'+(mean??0)+'" max="4"></progress><b>'+
       (mean===null?filled+t(' of 2 rated',' من 2 مقيّمة'):'<bdi>'+mean+' / 4</bdi>')+
       (b?'<small>'+t('Prior ','السابق ')+prior+'</small>':'')+'</b></a>';
   }).join('');
   const sample=state.example?t('Example · ','مثال · '):'';
   const warn=flags?t('Check essential controls first.','ابدأ بمراجعة الضوابط الأساسية.'):'';
   const gap=score!==null&&b?score-total(b.answers):null;
   const summary=score!==null?t('Self-assessment score','نتيجة التقييم الذاتي'):t('Overall score pending','بانتظار اكتمال التقييم');
   const previous=b?'<p>'+t('First review','التقييم الأول')+' · '+esc(b.period)+' · <bdi>'+fmt(total(b.answers))+' / 100</bdi>'+
     (gap===null?'':' · '+t('Change ','التغيّر ')+'<bdi>'+(gap>0?'+':'')+fmt(gap)+'</bdi>'+t(' points',' نقطة'))+'</p>':'';
   $('#op-results').innerHTML='<p class="op-who">'+sample+title()+(r.period?' · <bdi>'+esc(r.period)+'</bdi>':'')+
     ' · '+t('Target level ','المستوى المستهدف ')+r.target+'</p><div class="op-scores"><div><bdi>'+(score===null?'—':fmt(score))+' / 100</bdi><span>'+summary+'</span></div>'+
     '<div><bdi>'+known+' / 16</bdi><span>'+t('Practices rated','ممارسات مقيّمة')+'</span></div><div><b>'+flags+'</b><span>'+t('Essential checks open','ضوابط أساسية تحتاج مراجعة')+'</span></div>'+
     '<div><b>'+r.refs.filter((s,k)=>s.trim()&&rated(r.answers[k])).length+'</b><span>'+t('Ratings with a reference','تقييمات لها مرجع')+'</span></div></div>'+
     (warn?'<p class="op-warning">'+warn+'</p>':'')+previous+
     '<div class="op-bars">'+bars+'</div>'+roadmap(needs,known)+
     (score!==null&&!b?'<div class="op-follow"><p>'+t('Keep this result for comparison. Start a blank round for the same scope. Save your full review before continuing.','احتفظ بالنتيجة للمقارنة. ابدأ جولة فارغة للنطاق نفسه. احفظ التقييم الكامل قبل المتابعة.')+'</p><button type="button" id="op-repeat">'+t('Start a reassessment','بدء إعادة التقييم')+'</button></div>':'');
 }
 function update(){
   const r=active(),{known}=scores();
   meter(r.answers.map(rated));
   rail.forEach((a,k)=>{
     const num=r.answers.slice(k*2,k*2+2).filter(rated).length;
     $('small',a).textContent=num+'/2';a.dataset.state=num===2?'3':'0';
   });
   $('#op-open-items').disabled=known===16;
   report();
 }
 function go(i,focus=false,init=false){
   if(!index(i,8))return;
   active().area=i;
   areas.forEach((node,k)=>{node.hidden=k!==i;current(rail[k],k===i)});
   $('#op-area').value=i;$('#op-prev').disabled=!i;$('#op-next').disabled=i===7;
   $('#op-jump').textContent=i===7?t('View my priorities','عرض أولوياتي'):t('Next · ','التالي · ')+modules[i+1];
   if(!init)url(mode[state.mode]);
   if(focus)jump($('h2',areas[i]));
 }
 function render(focus=false){
   const r=active(),m=state.mode;
   tabs.forEach((a,k)=>current(a,k===m));
   all('[data-scale],[data-mode]').forEach(x=>x.hidden=Number(x.dataset.mode??x.dataset.scale)!==m);
   target.value=r.target;period.value=r.period;
   $('#op-demo').hidden=!state.example;$('#op-example').hidden=!!state.example;
   items.forEach((item,k)=>{
     all('input[type=radio]',item).forEach((radio,i)=>{
       radio.checked=radio.value===r.answers[k];
       if(i<5)radio.setAttribute('aria-label',text(all('li',scales[m])[i]));
     });
     $('.op-ref input',item).value=r.refs[k];verdict(k);
   });
   go(r.area,focus,!focus);update();
 }
 function switchTo(i,scroll=false){
   state.mode=i;url(mode[i]);render();
   // When the reader returns from the report, bring the selected track
   // and its first inputs into view. Keep an already visible track steady.
   const selected=tabs[i].getBoundingClientRect();
   const top=document.querySelector('body>header')?.getBoundingClientRect().bottom||0;
   if(scroll||selected.bottom>innerHeight*.55||selected.top<top){
     tabs[i].focus({preventScroll:true});
     $('.op-scope').scrollIntoView({block:'start',behavior:'instant'});
   }
 }
 tabs.forEach((a,i)=>a.addEventListener('click',ev=>{
   if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.shiftKey)return;
   ev.preventDefault();switchTo(i);
 }));
 target.onchange=()=>{active().target=target.value;update()};
 period.oninput=()=>{active().period=period.value;report()};
 items.forEach((item,k)=>{
   item.addEventListener('change',e=>{
     if(e.target.type!=='radio')return;
     active().answers[k]=e.target.value;verdict(k);update();
   });
   $('.op-ref input',item).oninput=ev=>{active().refs[k]=ev.target.value;report()};
 });
 $('#op-next').onclick=()=>go(active().area+1,true);
 $('#op-prev').onclick=()=>go(active().area-1,true);
 $('#op-area').onchange=ev=>go(Number(ev.target.value),true);
 $('#op-jump').onclick=()=>active().area===7?jump($('#priorities h2')):go(active().area+1,true);
 function revisit(k){
   if(!index(k,16))return;
   go(Math.floor(k/2));const input=firstCheck(k);
   input.focus({preventScroll:true});items[k].scrollIntoView({block:'start',behavior:'instant'});
 }
 $('#op-open-items').onclick=()=>revisit(active().answers.findIndex(x=>!rated(x)));
 $('#op-results').onclick=ev=>{
   const btn=ev.target.closest('button');if(!btn)return;
   if(btn.dataset.review!==undefined)revisit(Number(btn.dataset.review));
   if(btn.id==='op-repeat'){
     const r=active();
     if(r.baseline||!r.answers.every(rated))return;
     const b={period:r.period,answers:[...r.answers],refs:[...r.refs],target:r.target};
     const clean=track();clean.target=r.target;clean.baseline=b;
     (state.example||state.tracks)[state.mode]=clean;render(true);
   }
 };
 $('#op-example').onclick=()=>{
   state.example=['3324123432143213','3232214333123423'].map(a=>({...track(),period:'Q1',answers:[...a]}));
   render();jump($('#priorities h2'));
 };
 $('#op-return').onclick=()=>{state.example=null;render();jump($('#op-example'))};
 command('plan',()=>{
   const {sorted,score,means}=scores(),r=active(),b=r.baseline;
   const rows=[[t('Review','التقييم'),t('Scope','النطاق'),t('Overall / 100','الإجمالي من 100'),t('Area','المجال'),
     t('Area / 4','المجال من 4'),t('Item','الرقم'),t('Practice','الممارسة'),t('Evidence','الإثبات'),t('Level','المستوى'),t('Target','الهدف'),
     t('Priority','الأولوية'),t('Reference','المرجع'),t('Owner','المسؤول'),t('30 days','30 يومًا'),t('60 days','60 يومًا'),t('90 days','90 يومًا'),
     t('Tool','الأداة'),t('Step','الخطوة'),t('Prior period','الفترة السابقة'),t('Prior rating','المستوى السابق'),t('Prior reference','المرجع السابق'),t('Prior target','الهدف السابق')]];
   sorted.forEach(n=>{
     const k=n.k,j=Math.floor(k/2),d=detail(n);
     rows.push([(state.example?t('Example · ','مثال · '):'')+title(),r.period,score===null?'':fmt(score),modules[j],means[j],k+1,d.question,d.evidence,rating(n.v),r.target,n.reason,r.refs[k],
       d.owner,d.first,d.practice,d.last,...d.links.map(l=>'https://alghas2h-creator.github.io'+l.pathname+l.hash),b?.period,b?.answers[k],b?.refs[k],b?.target]);
   });
   csv((state.example?'example-':'')+mode[state.mode]+'-90-days',rows);
 });
 links(find,go);
 window.addEventListener('hashchange',()=>{const n=mode.indexOf(location.hash.slice(1));if(n>=0)switchTo(n,true)});
 const restore=s=>{state=s;render();url(mode[state.mode]);jump(tabs[state.mode])};
 printLayout((sheet,pair,iso,clean)=>{
   const r=active(),b=r.baseline,{score,known,means,needs,rows,flags}=scores();
   const who=(state.example?t('Example · ','مثال · '):'')+title()+(r.period?' · '+r.period:'');
   const board=means.map((v,j)=>{
     const prior=b?(Number(b.answers[j*2])+Number(b.answers[j*2+1]))/2:null;
     return '<tr><th>'+clean(modules[j])+'</th><td>'+iso(v===null?'—':v+' / 4')+'</td><td>'+iso(prior===null?'—':prior+' / 4')+'</td></tr>';
   }).join('');
   const top=needs.slice(0,Math.max(3,flags));
   const plan=top.map(n=>{
     const d=detail(n);
     return '<h3>'+(n.k+1)+' · '+clean(n.reason)+' · '+clean(modules[Math.floor(n.k/2)])+'</h3>'+
       pair(t('Day 30','اليوم 30'),d.first)+pair(t('Day 60','اليوم 60'),d.practice)+pair(t('Day 90','اليوم 90'),d.last);
   }).join('');
   const prior=b?'<p>'+t('First review','التقييم الأول')+' · '+clean(b.period)+' · '+iso(fmt(total(b.answers))+' / 100')+'</p>':'';
   sheet(who,t('Summary','ملخّص'),
     '<p class="op-report-question">'+t('Score','النتيجة')+' · '+iso(score===null?'—':fmt(score)+' / 100')+' · '+t('Rated','المُقيّم')+' '+iso(known+' / 16')+' · '+
     t('Target','الهدف')+' '+r.target+' · '+t('Open essential controls','ضوابط أساسية تحتاج مراجعة')+' '+flags+'</p>'+prior+
     '<table class="op-pairs"><thead><tr><th>'+t('Area','المجال')+'</th><th>'+t('Now','الآن')+'</th><th>'+t('Prior','السابق')+'</th></tr></thead><tbody>'+board+'</tbody></table>'+
     pair(t('90-day plan','خطة التسعين يومًا'),top.length?detail(top[0]).owner:t('Recheck the lowest-rated practice with a new example.','راجع أدنى ممارسة تقييمًا على مثال جديد.'))+
     plan+'<p class="op-caveat">'+clean(text($('.op-end p')))+'</p>',
     '#'+mode[state.mode]);
   for(let j=0;j<8;j+=2){
     let content='<p>'+clean(text($('p',scales[state.mode])))+'</p>';
     for(let k=j*2;k<j*2+4;k++){
       const n=rows[k],d=detail(n);
       const proof=pair(t('Evidence','الإثبات'),d.evidence)+pair(t('Reference','المرجع'),r.refs[k]);
       const old=b?pair(t('First review','التقييم الأول'),rating(b.answers[k])+' · '+(b.refs[k]||'—')):'';
       content+='<div class="op-paper-item"><h3>'+(k+1)+' · '+clean(modules[Math.floor(k/2)])+' · '+clean(n.reason)+'</h3>'+
          '<p><b>'+clean(d.question)+'</b></p>'+pair(t('Rating','التقييم'),text($('.op-verdict',items[k])))+proof+old+
          pair(t('Practice','تطبيق'),d.practice)+'<p class="op-caveat">'+iso('alghas2h-creator.github.io'+d.links[0].pathname+d.links[0].hash)+'</p></div>';
     }
     sheet(who,t('Practices ','الممارسات ')+(j*2+1)+'–'+(j*2+4),content,'#'+mode[state.mode]);
   }
 });
 files(take,valid,restore,()=>restore(empty()));
 const id=location.hash.slice(1);
 if(!initial){
   if(mode.includes(id))state.mode=mode.indexOf(id);
   if(find(id)>=0)active().area=find(id);
 }
 render();if(initial)url(mode[state.mode]);
 bind(take,mount,'#op-questions');
 if(!initial&&find(id)>=0)requestAnimationFrame(()=>jump($('h2',areas[active().area])));
}
mount();

})();
