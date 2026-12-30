(() => {
'use strict';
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

function mount(initial){
const ux=document.querySelector('#ux'), ar=document.documentElement.lang==='ar', t=(en,arabic)=>ar?arabic:en;
const $=id=>ux.querySelector('#ux-'+id), icon=k=>$('symbols').querySelector('.ux-'+k).outerHTML;
const esc=x=>String(x).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const b=x=>'<bdi>'+esc(x)+'</bdi>', btn=(k,x,c='ux-link')=>'<button type="button" data-do="'+k+'" class="'+c+'">'+x+'</button>';
const lang=ar?'ar-SA-u-ca-gregory-nu-latn':'en-GB';
const formats=[0,1,2,3].map(d=>new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}));
const num=(n,d=0)=>formats[d].format(n);
const money=n=>n===null?'—':num(n/100,n%100?2:0), sar=t('SAR','ر.س'), cash=n=>n===null?'—':money(n)+' '+sar;
const pct=(n,d)=>d?num(n/d*100,1)+'%':'—', pad=x=>String(x).padStart(2,'0');
// Keep target checks in integer halalas, order counts or days. Do not let
// one-decimal display rounding disguise a near miss (or an overachievement).
function atTarget(n,d,target){
 const value=n/d,delta=n-target*d;
 if(!delta||Math.abs(delta)*20>d)return num(value,1);
 const close=num(value,3);
 return close===num(target,3)?(delta<0?'< ':'> ')+target:close;
}
function rate(n,d,target){
 return d?atTarget(n*100,d,target)+'%':'—';
}
// Like the import template and all monetary KPIs, use Latin digits in both
// languages. Arabic one, dual and counted forms differ even in short labels.
function orderCount(n,closed=false){
 if(!ar)return n+(closed?' closed':'')+(n===1?' order':' orders');
 if(!n)return closed?'لا توجد أوامر شراء مغلقة':'لا توجد أوامر';
 if(n===1)return closed?'أمر شراء مغلق واحد':'أمر واحد';
 if(n===2)return closed?'أمرا شراء مغلقان':'أمران';
 if(n%100>=3&&n%100<=10)return n+(closed?' أوامر شراء مغلقة':' أوامر');
 if(n%100>=11)return n+(closed?' أمر شراء مغلقًا':' أمرًا');
 return n+(closed?' أمر شراء مغلق':' أمر');
}
function supplierCount(n){
 if(!ar)return n+(n===1?' supplier':' suppliers');
 if(!n)return 'لا يوجد مورّدون';
 if(n===1)return 'مورّد واحد';
 if(n===2)return 'مورّدان';
 return n+(n%100>=3&&n%100<=10?' مورّدين':n%100>=11?' مورّدًا':' مورّد');
}
function dayCount(label){
 if(/^[<>] /.test(label))return t(label[0]+' ',label[0]==='<'?'أقل من ':'أكثر من ')+dayCount(label.slice(2));
 const n=Number(label.replace(/,/g,''));
 if(!ar)return label+(n===1?' day':' days');
 if(n===2)return 'يومان';
 if(n%100>=3&&n%100<=10&&Number.isInteger(n))return label+' أيام';
 return label+(n%100>=11||!Number.isInteger(n)?' يومًا':' يوم');
}
const fmt=new Intl.DateTimeFormat(lang,{month:'short',year:'numeric',timeZone:'UTC'});
const monthShort=new Intl.DateTimeFormat(lang,{month:'short',timeZone:'UTC'});
const month=m=>fmt.format(new Date(m+'-01T00:00:00Z'));
const header='order_id,requested,released,category,supplier,spend_sar,baseline_sar,contract,otif';
const catList=t(['Technology','Logistics','Facilities','Professional services','Operations'],['التقنية','الخدمات اللوجستية','المرافق','الخدمات المهنية','التشغيل']);
const amount=n=>Math.floor(n/100)+'.'+pad(n%100);
function sample(){
 const list=[header];
 for(let i=0;i<12;i++)for(let j=0;j<15;j++){
  const key=i*15+j, m=(i===0?'2025-12':'2026-'+pad(i)), d=1+(i*3+j*7)%12, c=j%5;
  const cost=[23500,18200,14650,11100,7500][c]*[90,98,85,116,104,113,78,101,108,94,125,117][i]+(key*41397)%474000;
  const base=key%13===0?'':amount(cost+Math.floor(cost*((key*31%21)-4)/100));
  list.push(['PO-'+(4100+key),m+'-'+pad(d),m+'-'+pad(d+(key%19===0?11:(key*7)%8)),catList[c],t('Supplier ','مورّد ')+String.fromCharCode(65+c*2+(j>9?1:0)),amount(cost),base,key%7===2?'N':'Y',key%17===0?'NA':key%11===1?'N':'Y'].join(','));
 }
 return list.join('\r\n');
}
function date(s){
 if(!/^20\d\d-\d\d-\d\d$/.test(s))return NaN;
 const v=Date.parse(s+'T00:00:00Z');
 return Number.isFinite(v)&&new Date(v).toISOString().slice(0,10)===s?v/86400000:NaN;
}
function cents(s){
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(s))return 0;
 const [w,f='']=s.split('.'),n=Number(w)*100+Number(f.padEnd(2,'0'));
 return n<=1000000000?n:0;
}
// Single-line fields only. Parse quotes strictly and reject the full file on any bad row.
function cells(s,bad,width=0){
 const row=[];
 for(let i=0;i<=s.length;){
  let x='';
  if(s[i]==='"'){
   i++;let end=false;
   while(i<s.length){
    if(s[i]==='"'){i++;if(s[i]!=='"'){end=true;break}}
    x+=s[i++];
   }
   if(!end||i<s.length&&s[i]!==',')bad('CSV');
  }else{
   const j=s.indexOf(',',i);x=s.slice(i,j<0?s.length:j);i+=x.length;if(x.includes('"'))bad('CSV');
  }
  row.push(x.trim());i++;
  if(row.length>(width||20))bad('CSV');
 }
 if(width&&row.length!==width)bad('CSV');
 return row;
}
function parse(text){
 const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
 if(lines.length<2||lines.length>5001)throw Error(t('Supply 1–5,000 orders.','أدخل من 1 إلى 5000 أمر.'));
 const fail=()=>{throw Error(t('Use the template header exactly.','استخدم عناوين القالب كما هي.'))};
 const names=cells(lines.shift(),fail),columns=names.join(','),width=names.length;
 if(!(width===9&&columns===header||width===20&&columns===extended))fail();
 const ids=new Set(),agreements=new Map(),events=new Map();
 return lines.map((line,i)=>{
  const bad=field=>{throw Error(t('Check row ','تحقق من الصف ')+(i+2)+' · '+field)};
  const [id,req,rel,cat,sup,a,v,contract,otif,...raw]=cells(line,bad,width);
  for(const [key,x] of [['order_id',id],['category',cat],['supplier',sup]]){
   if(!labelOK(x))bad(key);
  }
  if(ids.has(id.toUpperCase()))bad('order_id');ids.add(id.toUpperCase());
  const days=date(rel)-date(req);
  if(!Number.isFinite(days)||days<0)bad('requested / released');
  const cost=cents(a),base=v?cents(v):null;
  if(!cost||base===0)bad('spend_sar / baseline_sar');
  if(!['Y','N'].includes(contract)||!['Y','N','NA'].includes(otif))bad('contract / otif');
  return {id,req,rel,cat,sup,cost,base,contract,otif,days,m:rel.slice(0,7),...parseExtras(raw,contract,cost,sup,agreements,events,bad)};
 });
}
function download(name,txt){
 const csv=name.endsWith('.csv');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff',txt],{type:(csv?'text/csv':'text/plain')+';charset=utf-8'}));
 a.download='SS-Sphere-'+name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function rowsCSV(rows){
 const field=s=>'"'+String(s).replace(/"/g,'""')+'"';
 return [rows[0]?.full?extended:header,...rows.map(r=>[r.id,r.req,r.rel,r.cat,r.sup,amount(r.cost),r.base===null?'':amount(r.base),r.contract,r.otif,...(r.full?extraColumns(r):[])].map(field).join(','))].join('\r\n');
}
// Optional records are only generated for the explicitly labelled fictional sample.
const extended=header+',agreement_id,notice_by,owner,effort_hours,local_scope,eligible_sar,verified_local_sar,event_id,method,bidders,qualified';
const labelOK=x=>/^[\p{L}\p{N}][\p{L}\p{N}\p{M} &.,،()_/'"-]{0,79}$/u.test(x);
function demoFile(data){
 const rows=data.split('\r\n').slice(1);
 return [extended,...rows.map((line,i)=>{
   const fields=line.split(','),m=Math.floor(i/15),c=i%5,s=c*2+(i%15>9?1:0);
   const event=m*10+s,method=event%11===3?'DIRECT':event%8===5?'CALLOFF':event%4===0?'SELECTIVE':'OPEN';
   const compete=['OPEN','SELECTIVE'].includes(method);
   const count=compete&&event%13!==4?1+event*7%6:'';
   const cover=fields[7]==='Y'&&i%29!==2;
   const days=['2026-11-15','2026-12-08','2027-01-18','2027-03-06','2027-06-12','2027-09-01','2026-12-29','2027-02-14','','2027-07-30'];
   const scope=i%13===2?'NA':i%7===0?'N':'Y';
   const eligible=scope==='Y'?Math.round(cents(fields[5])*(50+i%51)/100):null;
   const contribution=eligible===null||i%11===0?null:Math.round(eligible*((i*13)%72)/100);
   const extra=[cover?'AG-'+pad(1+s):'',cover?days[s]:'',i%23===1?'':'B-'+pad((37*i+m)%7+1),
     i%31===1?'':(3.5+(i*7%19)+(i%4)*1.25).toFixed(2),scope,
     eligible===null?'':amount(eligible),contribution===null?'':amount(contribution),
     'EV-'+(300+event),method,count,count?Math.max(1,count-(event%3)):'' ];
   return line+','+extra.join(',');
 })].join('\r\n');
}
function parseExtras(raw,contract,cost,sup,agreements,events,bad){
 const empty={agreement:'',notice:'',owner:'',effort:null,scope:'NA',eligible:null,verified:null,event:'',method:'',bidders:null,qualified:null};
 if(!raw.length)return {full:false,...empty};
 const [agreement,notice,owner,hours,scopeRaw,eligibleRaw,verifiedRaw,event,method,biddersRaw,qualifiedRaw]=raw;
 const scope=scopeRaw||'NA';
 if(agreement&&!labelOK(agreement)||notice&&!agreement||contract!=='Y'&&agreement)bad('agreement_id');
 if(notice&&!Number.isFinite(date(notice)))bad('notice_by');
 const consistent=(map,key,signature,error)=>{
   if(!key)return;
   const alias=key.normalize('NFC').toUpperCase();
   const prior=map.get(alias);
   if(prior&&prior!==signature)bad(error);
   map.set(alias,signature);
 };
 consistent(agreements,agreement,[agreement,sup,notice].join('|'),'agreement_id / supplier / notice_by');
 if(owner&&!labelOK(owner))bad('owner');
 const zeroOrAmount=(s,name,max)=>{
   if(!s)return null;
   if(/^0{1,8}(\.0{1,2})?$/.test(s))return 0;
   const v=cents(s);
   if(!v||v>max)bad(name);
   return v;
 };
 const effort=zeroOrAmount(hours,'effort_hours',1000000);
 if(!['Y','N','NA'].includes(scope)||scope!=='Y'&&(eligibleRaw||verifiedRaw))bad('local_scope');
 const eligible=zeroOrAmount(eligibleRaw,'eligible_sar',cost);
 if(scope==='Y'&&!eligible)bad('eligible_sar');
 const verified=zeroOrAmount(verifiedRaw,'verified_local_sar',eligible);
 if(event&&!labelOK(event)||!event&&(method||biddersRaw||qualifiedRaw))bad('event_id');
 if(event&&!['OPEN','SELECTIVE','DIRECT','CALLOFF'].includes(method))bad('method');
 const count=s=>/^[1-9]\d{0,4}$/.test(s)&&+s<=10000;
 if((biddersRaw||qualifiedRaw)&&(!['OPEN','SELECTIVE'].includes(method)||!count(biddersRaw)||!count(qualifiedRaw)||+qualifiedRaw>+biddersRaw))bad('bidders / qualified');
 const bidders=biddersRaw?+biddersRaw:null,qualified=qualifiedRaw?+qualifiedRaw:null;
 consistent(events,event,[event,method,bidders,qualified].join('|'),'event_id / method / bidders / qualified');
 return {full:true,agreement,notice,owner,effort,scope,eligible,verified,event,method,bidders,qualified};
}
function extraColumns(r){
 const number=n=>n===null?'':amount(n);
 return [r.agreement,r.notice,r.owner,number(r.effort),r.scope,number(r.eligible),number(r.verified),r.event,r.method,r.bidders??'',r.qualified??''];
}

const demo=sample(),fullDemo=demoFile(demo);
let all=parse(fullDemo),custom=false,view=[],goals=[90,95,5],queues=[],lines=[],active='all',page=0,query='',mode='cat';
const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0), total=rows=>sum(rows,r=>r.cost);
const group=(rows,key)=>{
 const a=new Map();
 for(const r of rows)a.set(r[key],(a.get(r[key])||0)+r.cost);
 return [...a.entries()].sort((a,b)=>b[1]-a[1]);
};
const uniques=k=>[...new Set(all.map(r=>r[k]))].sort();
function options(id,vals,first){
 const s=$(id);s.replaceChildren();
 if(first)s.add(new Option(first,''));
 for(const v of vals)s.add(new Option(first?v:month(v),v));
}
// Each view uses the same filtered orders. Monetary and effort amounts are in
// hundredths. No details from the fictional example are attached to a user file.
const views=Array.from(ux.querySelectorAll('[data-view-link]')),names=views.map(a=>a.dataset.viewLink);
let section='procurement',drill=null,board=null,extraBrief=[],boardPage=0,sorting=null;
const prefix=ar?'/ss-sphere/ar/':'/ss-sphere/';
const limit=8,NA='—';
const namesOf={sup:t('Supplier','المورّد'),cat:t('Category','الفئة'),owner:t('Buyer','المشتري'),m:t('Release month','شهر الإصدار')};
const labelOf=(k,v)=>k==='m'?month(v):v||t('Unassigned','غير مسند');
const areaName=k=>views[names.indexOf(k)].textContent.trim();
const input=k=>$(k).value, get=k=>Number(input(k));
const filtered=['from','to','category','supplier'];
const prefs=['minimum','split','asof','notice','vgroup','lgroup','ambition','pgroup','team','capacity'];
const dimension=k=>namesOf[k]||t('Segment','المجموعة');
const values=(rows,k)=>rows.filter(r=>r[k]!==null);
const metric=(name,value,note='',ratio=null)=>({name,value,note,ratio});
const mark=(value,sort,ratio=null)=>({value:String(value),sort,ratio});
const moneyCell=n=>mark(money(n),n);
const countCell=n=>mark(n===null?NA:num(n),n);
const shareCell=(a,d)=>mark(pct(a,d),d?a/d:null,d?a/d:null);
const item=(title,rows,cells)=>({title,rows,cells});
const queue=(name,rows)=>({name,rows});
const avg=(n,d,k=1)=>d?num(n/d,k):NA;
const sumField=(rows,key)=>sum(rows,r=>r[key]);
const ratio=(n,d)=>d?n/d:null;
const sortedDays=rows=>rows.map(r=>r.days).sort((a,b)=>a-b);
const med=a=>a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null;
const p90=a=>a[Math.ceil(a.length*.9)-1];
const short=n=>n===null?NA:num(n,n%1?1:0);
const num2=n=>n===null?NA:num(n,2);

const setList=(key,rows=view)=>{
 const data=new Map();
 for(const r of rows){const v=typeof key==='function'?key(r):r[key];if(!data.has(v))data.set(v,[]);data.get(v).push(r)}
 return [...data].map(([k,rows])=>({k,rows,sum:total(rows)})).sort((a,b)=>b.sum-a.sum);
};
const listFor=(key,rows=view)=>{
 const list=setList(key,rows);
 if(key==='m')list.sort((a,b)=>a.k.localeCompare(b.k));
 return list;
};
const spanMonths=()=>{
 const index=x=>Number(x.slice(0,4))*12+Number(x.slice(5));
 return index(input('to'))-index(input('from'))+1;
};
const coverage=rs=>total(rs.filter(r=>r.contract==='Y'));
const orderText=t('Orders','الأوامر'),costText=t('Spend · SAR','الإنفاق · ر.س'),shareText=t('Spend share','حصة الإنفاق');

function clearSlice(){
 drill=null;board=null;boardPage=0;extraBrief=[];sorting=null;
}
function cycleView(){
 const p=sortedDays(view),late=view.filter(r=>r.days>goals[2]),early=view.length-late.length,ts=spanMonths();
 const ranges=[[0,1],[2,3],[4,5],[6,10],[11,Infinity]];
 const data=ranges.map(([l,h])=>{
   const rows=view.filter(r=>r.days>=l&&r.days<=h);if(!rows.length)return null;
   return item(l+(h===Infinity?'+':'–'+h),rows,[countCell(rows.length),shareCell(rows.length,view.length),moneyCell(total(rows)),countCell(rows.filter(r=>r.days>goals[2]).length)]);
 }).filter(Boolean);
 return {
   title:t('Where do orders slow down?','أين تتأخر الأوامر؟'),
   action:t('Check the slowest requests for avoidable approval waits.','افحص أطول الطلبات بحثًا عن انتظار يمكن اختصاره في الاعتماد.'),
   path:'procurement-journey/#order',link:t('Review order release','راجع إصدار الأمر'),
   stats:[
     metric(t('Median days','وسيط الأيام'),short(med(p)),t('Request to release','من الطلب إلى الإصدار')),
     metric(t('90th percentile days','الأيام عند المئين 90'),num(p90(p)),t('Longest ','الأطول ')+num(p.at(-1))),
     metric(t('Orders within target','أوامر ضمن الهدف'),pct(early,view.length),num(early) + t(' / ',' من ') + num(view.length)+t(' · Maximum ',' · الحد الأقصى ')+dayCount(String(goals[2])),early/view.length),
     metric(t('Spend over cycle target','إنفاق تجاوزت مدته الهدف'),cash(total(late)),orderCount(late.length))],
   heads:[t('Calendar days','أيام تقويمية'),orderText,t('Share of orders','حصة الأوامر'),costText,t('Over target','تجاوز الهدف')],
   data,queues:[queue(t('Over cycle target','تجاوز مدة الإصدار'),late),queue(t('Same day','في اليوم نفسه'),view.filter(r=>!r.days))],
   note:t('The median averages the middle pair for an even count. P90 takes the order at the next whole rank at 90%. This cycle uses calendar days. Stage SLAs use their own working calendar.','الوسيط متوسط القيمتين الوسطيتين للعدد الزوجي. المئين 90 هو القيمة عند رتبة 90٪ مقرّبة للأعلى. تُقاس الدورة بالأيام التقويمية ولكل مرحلة تقويم عمل خاص.')+
   ' '+t('Months with orders in this selection','الأشهر التي تحتوي على أوامر في الاختيار')+' '+new Set(view.map(r=>r.m)).size + t(' / ',' من ') + ts+'.'
 };
}
function supplierView(){
 const groups=setList('sup'),spend=total(view),minimum=get('minimum');
 const assessed=view.filter(r=>r.otif!=='NA'),on=assessed.filter(r=>r.otif==='Y');
 const weak=[],few=[];
 const data=groups.map(({k,rows,sum})=>{
   const d=rows.filter(r=>r.otif!=='NA').length,n=rows.filter(r=>r.otif==='Y').length;
   const small=d<minimum,below=d&&100*n<goals[1]*d;
   if(small)few.push(...rows);else if(below)weak.push(...rows);
   return item(k,rows,[moneyCell(sum),shareCell(sum,spend),countCell(rows.length),countCell(d),
      mark(rate(n,d,goals[1]),ratio(n,d)),countCell(d-n),shareCell(coverage(rows),sum),
      mark(small?t('Small sample','عينة محدودة'):below?t('Review','للمراجعة'):t('Met','محقّق'),small?1:below?2:0)]);
 });
 return {
   title:t('Which suppliers need a review?','أيّ المورّدين يحتاج إلى مراجعة؟'),
   action:t('Separate delivery failures from missing assessments. Look at volume and the individual orders before discussing a corrective plan.','افصل التعثّر عن غياب التقييم. راجع الحجم والأوامر قبل الاتفاق على خطة تصحيح.'),
   path:'toolkit/supplier-scorecard/',link:t('Build a scorecard','أعدّ بطاقة تقييم'),
   stats:[
     metric(t('Active suppliers','المورّدون في العينة'),groups.length,orderCount(view.length)),
     metric(t('Largest supplier share','حصة أكبر مورّد'),pct(groups[0].sum,spend),groups[0].k,groups[0].sum/spend),
     metric(t('On time in full','تسليم كامل في الموعد'),rate(on.length,assessed.length,goals[1]),on.length + t(' / ',' من ') + assessed.length+t(' · Minimum ',' · الحد الأدنى ')+goals[1]+'%',ratio(on.length,assessed.length)),
     metric(t('Below delivery target','دون هدف التسليم'),new Set(weak.map(r=>r.sup)).size,t('Suppliers with ≥ ','مورّدون لديهم على الأقل ')+minimum+t(' assessed',' مُقيّمة'))],
   heads:[dimension('sup'),costText,shareText,orderText,t('Assessed','مُقيّمة'),'OTIF',t('Misses','إخفاقات'),t('Contracted','تغطية تعاقدية'),t('Status','الحالة')],
   data,queues:[queue(t('Late or incomplete','متأخرة أو ناقصة'),view.filter(r=>r.otif==='N')),queue(t('Unassessed','غير مقيّمة'),view.filter(r=>r.otif==='NA')),queue(t('Small samples','عيّنات محدودة'),few),queue(t('Below-target suppliers','مورّدون دون الهدف'),weak)],
   note:t('A supplier is flagged only with enough assessed orders. The minimum is a review rule, not a test of statistical significance. OTIF counts assessed orders equally. Spend share uses all orders.','تتطلب إشارة المراجعة عيّنة كافية. الحد الأدنى قاعدة للمراجعة ولا يثبت الدلالة الإحصائية. تتساوى أوزان الأوامر المقيّمة في التسليم، وتشمل حصة الإنفاق جميع الأوامر.')
 };
}
function spendView(){
 const split=input('split'),spend=total(view),suppliers=setList('sup'),segments=listFor(split);
 let running=0,number=0;
 for(const row of suppliers){if(running*5>=spend*4)break;running+=row.sum;number++}
 const hhi=sum(suppliers,r=>(r.sum/spend)**2)*10000;
 const months=setList('m').sort((a,b)=>b.k.localeCompare(a.k));
 const m=months[0],prior=new Date(input('to')+'-01T00:00:00Z');prior.setUTCMonth(prior.getUTCMonth()-1);
 const pair=m.k===input('to')&&months.length>1&&months[1].k===prior.toISOString().slice(0,7);
 const change=pair?(m.sum-months[1].sum)/months[1].sum:null;
 let cumul=0;
 const data=segments.map(({k,rows,sum})=>{
   cumul+=sum;
   return item(labelOf(split,k),rows,[moneyCell(sum),shareCell(sum,spend),mark(pct(cumul,spend),cumul),countCell(rows.length),
     moneyCell(Math.round(sum/rows.length)),countCell(new Set(rows.map(r=>r.sup)).size),shareCell(coverage(rows),sum)]);
 });
 return {
   title:t('Where is the spend concentrated?','أين يتركّز الإنفاق؟'),
   action:t('Review high-dependency categories with operations. For smaller suppliers, check the transaction cost before consolidating.','راجع الفئات الأعلى اعتمادًا مع التشغيل. افحص تكلفة المعاملات لدى صغار المورّدين قبل الدمج.'),
   path:'toolkit/supplier-concentration/',link:t('Test a supply disruption','اختبر انقطاع الإمداد'),
   stats:[
     metric(t('Invoiced spend','الإنفاق المفوتر'),cash(spend),orderCount(view.length)),
     metric(t('Suppliers for 80%','مورّدون لتغطية 80٪'),number + t(' / ',' من ') + suppliers.length,pct(running,spend)+t(' of spend',' من الإنفاق'),running/spend),
     metric(t('Supplier HHI','مؤشر تركّز المورّدين'),num(hhi),t('Within this selection','داخل هذا الاختيار')),
     metric(t('Last month change','تغيّر الشهر الأخير'),change===null?NA:(change>0?'+':'')+num(change*100,1)+'%',pair?month(m.k)+t(' vs ',' مقابل ')+month(months[1].k):t('Two consecutive months needed','يلزم شهران متتاليان'))],
   heads:[dimension(split),costText,shareText,split==='m'?t('Cumulative by date','تراكمي زمني'):t('Cumulative by spend rank','تراكمي حسب ترتيب الإنفاق'),orderText,t('Mean SAR','المتوسط بالريال'),t('Suppliers','المورّدون'),t('Contracted','تغطية تعاقدية')],
   data,queues:[queue(t('Top 80% group','مجموعة الـ80٪'),suppliers.slice(0,number).flatMap(x=>x.rows)),queue(t('Remaining suppliers','بقية المورّدين'),suppliers.slice(number).flatMap(x=>x.rows))],
   note:t('HHI is the sum of squared supplier spend shares times 10,000. This describes the selected purchase mix only. The smallest set reaching 80% includes the supplier that crosses the threshold. Cumulative shares keep their original rank or month. A month without orders cannot support a comparison.','المؤشر مجموع مربعات حصص إنفاق المورّدين مضروبًا في 10,000 ويصف مزيج المشتريات المختار فقط. تشمل أصغر مجموعة تبلغ 80٪ المورّد الذي تتجاوز به الحد. تبقى النسب التراكمية بحسب ترتيب الإنفاق الأصلي أو الشهر. لا تصحّ المقارنة بشهر بلا أوامر.')
 };
}
function competitionView(){
 const known=view.filter(r=>r.event),events=setList('event',known);
 const compete=events.filter(g=>['OPEN','SELECTIVE'].includes(g.rows[0].method));
 const assessed=compete.filter(g=>g.rows[0].bidders!==null);
 const single=assessed.filter(g=>g.rows[0].bidders===1),thin=assessed.filter(g=>g.rows[0].qualified===1);
 const direct=known.filter(r=>r.method==='DIRECT');
 const methodLabels={OPEN:t('Open','مفتوحة'),SELECTIVE:t('Selective','محدودة'),DIRECT:t('Direct','مباشر'),CALLOFF:t('Call-off','طلب بموجب اتفاقية')};
 const data=events.map(({k,rows,sum})=>{
   const {method,bidders,qualified}=rows[0];
   return item(k,rows,[mark(methodLabels[method],method),countCell(bidders),countCell(qualified),
     shareCell(qualified,bidders),countCell(rows.length),moneyCell(sum)]);
 });
 const amount=total(known);
 return {
   title:t('Was there a real choice?','هل توفّر خيار فعلي؟'),
   action:t('Compare the specification, response window and exclusion reasons for events with limited participation. A single response is a review signal.','راجع المواصفات ومدة التقديم وأسباب الاستبعاد عند محدودية المشاركة. ورود عرض واحد يستدعي المراجعة.'),
   path:'procurement-journey/#tender',link:t('Review the invitation process','راجع طرح المنافسة'),
   stats:[
     metric(t('Events identified','عمليات معرّفة'),events.length||NA,pct(amount,total(view))+t(' of spend linked',' من الإنفاق مرتبط'),amount/total(view)),
     metric(t('Single bidder','متنافس واحد'),pct(single.length,assessed.length),single.length + t(' / ',' من ') + assessed.length,ratio(single.length,assessed.length)),
     metric(t('One qualified bidder','مؤهّل واحد'),pct(thin.length,assessed.length),thin.length + t(' / ',' من ') + assessed.length,ratio(thin.length,assessed.length)),
     metric(t('Direct spend share','حصة الشراء المباشر'),pct(total(direct),amount),amount?cash(total(direct)):NA,ratio(total(direct),amount))],
   heads:[t('Event','العملية'),t('Method','الأسلوب'),t('Bidders','المتنافسون'),t('Qualified','المؤهّلون'),t('Qualification','نسبة التأهيل'),orderText,costText],
   data,queues:[queue(t('One bidder','متنافس واحد'),single.flatMap(g=>g.rows)),queue(t('One qualified','مؤهّل واحد'),thin.flatMap(g=>g.rows)),queue(t('Direct','مباشر'),direct),
      queue(t('Counts missing','غياب عدد المتنافسين'),compete.filter(g=>!g.rows[0].bidders).flatMap(g=>g.rows)),queue(t('Event missing','بلا مرجع للعملية'),view.filter(r=>!r.event))],
   note:t('Count each event ID once within the selection. Only open or selective awards with counts enter the two participation ratios. The same process may appear in both. Direct spend uses linked spend, including call-offs. These records exclude cancelled and unsuccessful tenders. Check the original file before drawing a conclusion.','تُحسب العملية مرة واحدة برمزها داخل النطاق. تشمل نسبتا المشاركة الترسيات المفتوحة أو المحدودة المتوفرة أعدادها، وقد تتداخلان. مقام حصة الشراء المباشر هو الإنفاق المرتبط بما فيه طلبات الاتفاقيات. لا تشمل السجلات المنافسات الملغاة أو التي لم تُرسَّ. راجع الملف الأصلي قبل الاستنتاج.')+
       ' '+t('Competitive events with counts','عمليات تنافسية بأعداد موثقة')+' '+assessed.length + t(' / ',' من ') + compete.length+'.'
 };
}
function contractView(){
 const dateOf=input('asof'),asof=date(dateOf),window=get('notice');
 const cost=total(view),covered=coverage(view),inside=view.filter(r=>r.contract==='Y'),outside=view.filter(r=>r.contract==='N');
 const records=inside.filter(r=>r.agreement),contracts=setList('agreement',records);
 const unlinked=inside.filter(r=>!r.agreement),missing=records.filter(r=>!r.notice);
 const due=[],past=[],data=[];
 let soon=0,elapsed=0;
 const statuses=[t('Passed','مضى الموعد'),t('In window','داخل المدة'),t('Later','لاحقًا'),t('Missing date','بلا تاريخ')];
 for(const {k,rows,sum} of contracts){
   const r=rows[0],days=r.notice?date(r.notice)-asof:null;
   const ix=days===null?3:days<0?0:days<=window?1:2;
   if(ix===1){soon++;due.push(...rows)}
   if(ix===0){elapsed++;past.push(...rows)}
   data.push(item(k,rows,[mark(r.sup,r.sup),mark(r.notice||NA,r.notice||null),countCell(days),mark(statuses[ix],ix),countCell(rows.length),moneyCell(sum)]));
 }
 const any=contracts.some(g=>g.rows[0].notice);
 const gap=Math.max(0,Math.ceil((cost*goals[0]-covered*100)/100));
 return {
   title:t('Which notice dates need action?','أيّ إشعارات العقود تستدعي إجراءً؟'),
   action:t('Confirm the signed notice terms, any notice already sent and the decision owner. Review uncovered purchases separately.','ثبّت شروط الإشعار الموقّعة وما أُرسل فعليًا وصاحب القرار. راجع الشراء خارج العقود على حدة.'),
   path:'procurement-journey/#exit',link:t('Plan renewal or exit','خطّط للتجديد أو الخروج'),
   stats:[
     metric(t('Spend covered','الإنفاق المغطّى'),rate(covered,cost,goals[0]),t('Gap to target ','فجوة الهدف ')+cash(gap),covered/cost),
     metric(t('Outside contract','خارج العقود'),cash(total(outside)),orderCount(outside.length)),
     metric(t('Notices in window','إشعارات ضمن المدة'),any?soon:NA,any?cash(total(due))+t(' linked spend',' إنفاق مرتبط'):t('No dates','لا تواريخ')),
     metric(t('Notice date passed','مضى موعد الإشعار'),any?elapsed:NA,dateOf+' · '+num(contracts.length)+t(' linked agreements',' عقد مرتبط'))],
   heads:[t('Agreement','العقد'),dimension('sup'),t('Notice by','آخر موعد'),t('Days left','الأيام الباقية'),t('Status','الحالة'),orderText,costText],
   data,queues:[queue(t('Due soon','قرب الموعد'),due),queue(t('Passed dates','مواعيد مضت'),past),queue(t('No notice date','بلا موعد'),missing),queue(t('Covered without ID','مغطّى بلا رمز'),unlinked),queue(t('Outside contract','خارج العقود'),outside)],
   note:t('Notice window includes the review date and the following ','تشمل المدة تاريخ المراجعة والأيام التالية وعددها ')+window+t(' calendar days. Amounts are historical invoices linked to agreements, not future commitments. A past date alone cannot establish a missed notice. Coverage comes from the contract flag.',' يومًا تقويميًا. المبالغ فواتير تاريخية مرتبطة بالعقود ولا تمثّل الالتزامات المستقبلية. مضيّ الموعد وحده لا يثبت فوات الإشعار. تُحتسب التغطية من حقل العقد.')+
     ' '+t('Covered spend linked to an ID','الإنفاق المغطّى المرتبط برمز')+' '+pct(total(records),covered)+'.'
 };
}
function valueView(){
 const key=input('vgroup'),calc=rows=>{
   const known=values(rows,'base'),pos=known.filter(r=>r.base>r.cost),neg=known.filter(r=>r.cost>r.base);
   const delta=rs=>sum(rs,r=>r.base-r.cost);
   const gross=known.length?delta(pos):null,loss=known.length?-delta(neg)||0:null;
   return {known,pos,neg,gross,loss,net:known.length?delta(known):null,base:known.length?sumField(known,'base'):null,ratio:ratio(total(known),total(rows))};
 };
 const r=calc(view);
 const data=listFor(key).map(({k,rows,sum})=>{
   const a=calc(rows);
   return item(labelOf(key,k),rows,[moneyCell(a.base),moneyCell(a.known.length?total(a.known):null),moneyCell(a.gross),moneyCell(a.loss),
     moneyCell(a.net),mark(pct(a.net,a.base),ratio(a.net,a.base)),shareCell(total(a.known),sum)]);
 });
 return {
   title:t('What changed against the reference?','ما الفرق عن التكلفة المرجعية؟'),
   action:t('Reconcile volume, scope and timing with Finance before recording realised savings.','طابق الكميات والنطاق والتوقيت مع المالية قبل تسجيل أي وفر محقّق.'),
   path:'savings/',link:t('Review the savings case','راجع حالة الوفر'),
   stats:[
      metric(t('Net variance','صافي الفرق'),cash(r.net),pct(r.net,r.base)+t(' of baseline',' من المرجع')),
      metric(t('Favourable amounts','فروق لصالح المشتري'),cash(r.gross),orderCount(r.pos.length)),
      metric(t('Adverse amounts','فروق لغير صالح المشتري'),cash(r.loss),orderCount(r.neg.length)),
      metric(t('Spend with baseline','إنفاق بمرجع'),pct(total(r.known),total(view)),r.known.length + t(' / ',' من ') + view.length,r.ratio)],
   heads:[dimension(key),t('Reference SAR','المرجع ر.س'),t('Matched spend SAR','المقارن ر.س'),t('Favourable SAR','إيجابي ر.س'),t('Adverse SAR','سلبي ر.س'),t('Net SAR','الصافي ر.س'),t('Net %','الصافي ٪'),t('Coverage','التغطية')],
   data,queues:[queue(t('Above reference','أعلى من المرجع'),r.neg),queue(t('Missing baseline','بلا مرجع'),view.filter(r=>r.base===null)),queue(t('Below reference','أقل من المرجع'),r.pos)],
   note:t('Net equals favourable amounts less adverse amounts. Divide net by the sum of matched reference costs for the percentage. Compare only like-for-like volumes. The unmatched amount stays outside all three variance totals.','الصافي يساوي الفروق الإيجابية مطروحًا منها السلبية. نسبته إلى مجموع التكاليف المرجعية المقارنة. قارن كميات متماثلة فقط، ويبقى الإنفاق بلا مرجع خارج الفروق الثلاثة.')+' '+t('Unmatched spend ','الإنفاق بلا مرجع ')+cash(total(view)-total(r.known))+'.'
 };
}
function localView(){
 const key=input('lgroup'),target=get('ambition');
 function calc(rows){
   const inside=rows.filter(r=>r.scope==='Y'),documented=values(inside,'verified'),excluded=rows.filter(r=>r.scope==='N');
   const eligible=sumField(inside,'eligible'),checked=sumField(documented,'eligible');
   const local=sumField(documented,'verified'),missing=eligible-checked;
   return {inside,excluded,eligible,checked,local,missing,documented};
 }
 const a=calc(view),unassigned=view.filter(r=>r.scope==='NA');
 const data=listFor(key).map(({k,rows,sum})=>{
   const {eligible,checked,local,missing}=calc(rows);
   return item(labelOf(key,k),rows,[moneyCell(sum),moneyCell(eligible||null),moneyCell(checked||null),moneyCell(checked?local:null),
     mark(rate(local,checked,target),ratio(local,checked),ratio(local,checked)),shareCell(checked,eligible),moneyCell(eligible?missing:null)]);
 });
 const lower=rate(a.local,a.eligible,target),upper=rate(a.local+a.missing,a.eligible,target);
 const relation=!a.eligible?t('Scope needed','حدّد النطاق'):a.local*100>=target*a.eligible?t('Supported by the minimum','يتحقق حتى عند الحد الأدنى'):
   (a.local+a.missing)*100<target*a.eligible?t('Above the maximum','يتجاوز الحد الأعلى'):t('Depends on missing evidence','يتوقّف على الإثبات الناقص');
 return {
   title:t('How much contribution is documented?','كم تبلغ المساهمة المحلية الموثّقة؟'),
   action:t('Obtain attributable amounts for the missing orders. Confirm the applicable measure with the authorised local content lead.','استكمل المبالغ المنسوبة للأوامر الناقصة. ثبّت المقياس الواجب مع مسؤول المحتوى المحلي المخوّل.'),
   path:'procurement-journey/#scope',link:t('Set evidence requirements','حدّد متطلبات الإثبات'),
   stats:[
     metric(t('Documented local share','نسبة المساهمة الموثّقة'),rate(a.local,a.checked,target),a.checked?money(a.local) + t(' / ',' من ') + money(a.checked)+' '+sar:t('Evidence needed','يلزم إثبات'),ratio(a.local,a.checked)),
     metric(t('Eligible amount evidenced','تغطية المبلغ المؤهل'),pct(a.checked,a.eligible),a.eligible?cash(a.checked) + t(' / ',' من ') + cash(a.eligible):NA,ratio(a.checked,a.eligible)),
     metric(t('In-scope range','النطاق المحتمل للمشمول'),a.eligible?lower+' – '+upper:NA,target+'% · '+relation),
     metric(t('Unclassified spend','إنفاق غير مصنّف'),cash(total(unassigned)),orderCount(unassigned.length))],
   heads:[dimension(key),costText,t('Eligible SAR','المؤهل ر.س'),t('Evidenced base SAR','أساس موثّق ر.س'),t('Local SAR','محلي ر.س'),t('Local share','الحصة المحلية'),t('Evidence','تغطية الإثبات'),t('Evidence gap SAR','فجوة الإثبات ر.س')],
   data,queues:[queue(t('Find evidence','استكمال الإثبات'),a.inside.filter(r=>r.verified===null)),queue(t('Classify scope','تصنيف النطاق'),unassigned),queue(t('Documented zero','صفر موثّق'),a.documented.filter(r=>r.verified===0)),queue(t('Excluded','مستبعد'),a.excluded)],
   note:t('This is a purchasing scenario only. It cannot establish a Saudi local content percentage, certificate or legal compliance. Divide attributable documented SAR by the eligible SAR on those same orders. Evidence coverage uses all known eligible SAR. The range allows 0% to 100% on missing evidence and excludes unclassified or out-of-scope amounts. Supplier location is never a substitute. The target is illustrative.','هذا سيناريو للشراء فقط ولا يثبت نسبة المحتوى المحلي السعودية أو الشهادة أو الامتثال. اقسم المبالغ المحلية الموثّقة على المؤهل للأوامر ذاتها. تُحتسب تغطية الإثبات من إجمالي المؤهل المعلوم. يسمح النطاق بمساهمة من صفر إلى 100٪ للمبالغ الناقصة الإثبات ويستبعد غير المصنّف وخارج النطاق. لا يُستعاض بموقع المورّد عن الدليل. الهدف افتراضي.'),
   source:['https://my.gov.sa/'+(ar?'ar':'en')+'/services/2159370',t('Saudi local content certificate','شهادة المحتوى المحلي السعودية')]
 };
}
function peopleView(){
 const key=input('pgroup'),periods=spanMonths(),hours=Math.round(get('capacity')*100),fte=Math.round(get('team')*100);
 const known=values(view,'effort'),allEffort=sumField(known,'effort'),months=listFor('m');
 const peaks=months.filter(g=>values(g.rows,'effort').length).map(g=>[g.k,sumField(values(g.rows,'effort'),'effort')]).sort((a,b)=>b[1]-a[1]);
 const cap=hours*fte/100,observed=known.length?allEffort/(periods*hours):null,peak=peaks[0];
 const data=listFor(key).map(({k,rows,sum})=>{
   const records=values(rows,'effort'),effort=records.length?sumField(records,'effort'):null;
   const equiv=effort===null?null:effort/(hours*(key==='m'?1:periods));
   const over=rows.filter(r=>r.days>goals[2]).length;
   return item(labelOf(key,k),rows,[countCell(rows.length),shareCell(records.length,rows.length),moneyCell(effort),mark(num2(equiv),equiv),
       mark(avg(effort,records.length*100,2),ratio(effort,records.length)),shareCell(over,rows.length),moneyCell(sum)]);
 });
 const above=months.filter(g=>sumField(values(g.rows,'effort'),'effort')>cap);
 return {
   title:t('How much capacity does the work use?','كم من الطاقة يستغرق هذا العمل؟'),
   action:t('Compare the busiest month with available capacity. Add planning, supplier development, projects and leave in the staffing model.','قارن الشهر الأعلى جهدًا بالطاقة المتاحة. أضف التخطيط وتطوير المورّدين والمشاريع والإجازات في نموذج القوى العاملة.'),
   path:'staffing/',link:t('Model staffing needs','قدّر احتياجات الفريق'),
   stats:[
    metric(t('Recorded hours','الساعات المسجّلة'),known.length?money(allEffort):NA,t('Tracked orders ','الأوامر المُقاسة ')+known.length + t(' / ',' من ') + view.length,known.length/view.length),
    metric(t('Monthly FTE equivalent','مكافئ الدوام الشهري'),num2(observed),num(periods)+t(' calendar months',' من الأشهر التقويمية')),
    metric(t('Recorded load','الحمل المسجّل'),known.length?pct(allEffort,periods*cap):NA,t('Available FTE ','دوام متاح ')+num2(fte/100),known.length?allEffort/(periods*cap):null),
    metric(t('Peak observed FTE','ذروة مكافئ الدوام'),peak?num2(peak[1]/hours):NA,peak?month(peak[0]):t('Hours needed','أدخل الساعات'))],
   heads:[dimension(key),orderText,t('Hours coverage','تغطية الساعات'),t('Hours','الساعات'),t('FTE equivalent','مكافئ التفرّغ'),t('Hours per tracked order','ساعات لكل أمر مقاس'),t('Slow orders','الأوامر البطيئة'),costText],
   data,queues:[queue(t('Effort missing','بلا ساعات'),view.filter(r=>r.effort===null)),queue(t('Unassigned','بلا مسؤول'),view.filter(r=>!r.owner)),queue(t('Above capacity months','أشهر تجاوز الطاقة'),above.flatMap(g=>g.rows))],
   note:t('FTE means full-time equivalent. Hours are attributed to the PO release month. Divide recorded hours by productive hours per FTE and calendar months selected, including gaps. Load divides that result by allocated FTE for this scope. Missing hours, absent months and ongoing work may understate demand. Avoid ranking individual productivity from these orders.','المكافئ هو دوام موظف متفرّغ. تُنسب الساعات إلى شهر إصدار الأمر. اقسم الساعات المسجّلة على ساعات الموظف الإنتاجية وعدد أشهر الفترة شاملة الفجوات. الحمل هو المكافئ مقسومًا على المتاح للنطاق. قد يقل التقدير بسبب غياب ساعات أو أشهر أو أعمال مستمرة. تجنّب ترتيب إنتاجية الأفراد من هذه الأوامر.')+
     ' '+t('Months represented ','أشهر ممثّلة ')+months.length + t(' / ',' من ') + periods+'.'
 };
}
function ledgerFields(){
 const missing=s=>s||NA,display=x=>x??NA;
 const cols={
   local:[[t('Scope','النطاق'),r=>r.scope],[t('Eligible SAR','المؤهل ر.س'),r=>money(r.eligible)],[t('Local SAR','محلي ر.س'),r=>money(r.verified)]],
   people:[[dimension('owner'),r=>missing(r.owner)],[t('Hours','الساعات'),r=>money(r.effort)]],
   contracts:[[t('Agreement','العقد'),r=>missing(r.agreement)],[t('Notice by','آخر موعد'),r=>missing(r.notice)]],
   competition:[[t('Event','العملية'),r=>missing(r.event)],[t('Method','الأسلوب'),r=>missing(r.method)],[t('Bidders','المتنافسون'),r=>display(r.bidders)],[t('Qualified','المؤهّلون'),r=>display(r.qualified)]],
   value:[[t('Net SAR','الصافي ر.س'),r=>money(r.base===null?null:r.base-r.cost)]],
   procurement:[[t('Requested','الطلب'),r=>r.req]]
 };
 return cols[section]||[];
}
function displayRows(){
 const rows=board.data.map((r,i)=>({...r,i}));
 if(!sorting)return rows;
 const [k,factor]=sorting,key=r=>k?r.cells[k-1].sort:r.title;
 const collator=new Intl.Collator(lang,{numeric:true});
 return rows.sort((x,y)=>{
   const a=key(x),b=key(y);
   if(a===null||b===null)return a===b?0:a===null?1:-1;
   return factor*(typeof a==='number'?a-b:collator.compare(a,b));
 });
}
function rowMatrix(){
 const result=sorting?displayRows():board.data;
 return [board.heads,...result.map(r=>[r.title,...r.cells.map(c=>c.value)])];
}
function bar(ratio){
 return ratio===null?'':'<progress aria-hidden="true" value="'+Math.min(1,Math.max(0,ratio))+'" max="1"></progress>';
}
function displayGrid(){
 const keys=sorting?displayRows():board.data,start=boardPage*limit;
 if(!keys.length){
   $('matrix').innerHTML='<p>'+t('No linked records in this selection. Check the extended template and filters.','لا توجد سجلات مرتبطة ضمن الاختيار. راجع النموذج الموسّع والفلاتر.')+'</p>';
   return;
 }
 const heads=board.heads.map((s,i)=>{
   const on=sorting?.[0]===i,dir=on&&sorting[1]===1?'ascending':'descending';
   return '<th scope="col"'+(on?' aria-sort="'+dir+'"':'')+'><button type="button" data-sort="'+i+'">'+esc(s)+' <span aria-hidden="true">'+(on?(dir==='ascending'?'↑':'↓'):'↕')+'</span></button></th>';
 }).join('');
 const body=keys.slice(start,start+limit).map(({i,title,cells},offset)=>
   '<tr><th scope="row"><button type="button" data-row="'+(i??(start+offset))+'">'+b(title)+icon('next')+'</button></th>'+
   cells.map(c=>'<td>'+b(c.value)+bar(c.ratio)+'</td>').join('')+'</tr>').join('');
 $('matrix').innerHTML='<div class="ux-over" tabindex="0" role="region" aria-labelledby="ux-matrix-title"><table><thead><tr>'+heads+'</tr></thead><tbody>'+body+'</tbody></table></div>'+
    '<div class="ux-row ux-between"><span role="status">'+(start+1)+'–'+Math.min(keys.length,start+limit) + t(' / ',' من ') + keys.length+'</span><div class="ux-row">'+
    (start?'<button type="button" data-shift="-1">'+t('Previous','السابق')+'</button>':'')+
    (start+limit<keys.length?'<button type="button" data-shift="1">'+t('Next','التالي')+'</button>':'')+'</div></div>';
}
function handleInspect(button){
 if(!board)return;
 const d=button.dataset;
 if(d.sort!==undefined){
   const n=Number(d.sort);sorting=[n,sorting?.[0]===n?-sorting[1]:n===0?1:-1];
   boardPage=0;displayGrid();ux.querySelector('[data-sort="'+n+'"]').focus();return;
 }
 if(d.shift){boardPage+=Number(d.shift);displayGrid();$('matrix-title').focus();return}
 if(button.id==='ux-board-file'){
   // Labels and group names come from validated identifiers or the static catalogue.
   const csvCell=s=>{
     let v=String(s);if(/^(\s*[=+@]|\s*-(?!\d))/.test(v))v="'"+v;
     if(/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v))v=v.replace(/,/g,'');
     return '"'+v.replace(/"/g,'""')+'"';
   };
   const rows=rowMatrix();
   download(section+'-'+(ar?'AR':'EN')+'.csv',rows.map((r,i)=>r.map((x,j)=>j===0?'"'+String(x).replace(/"/g,'""')+'"':csvCell(x)).join(',')).join('\r\n')+'\r\n');
   return;
 }

 if(d.plot!==undefined||d.queue!==undefined||d.row!==undefined){
   const entry=d.plot!==undefined?board.plot.marks[+d.plot]:d.row!==undefined?board.data[+d.row]:board.queues[+d.queue];
   drill={label:entry.title||entry.name||entry.label,rows:entry.rows};active='all';page=0;query=$('find').value='';
   table();$('list-title').focus();$('ledger').scrollIntoView({block:'start'});
 }
}
function inspect(){
 const node=$('inspect');if(!node)return;
 for(const el of ['kpis','charts','queuebox'])$(el).hidden=section!=='procurement';
 if(!optionsOK()){
   node.replaceChildren();return;
 }
 const build={procurement:cycleView,suppliers:supplierView,spend:spendView,competition:competitionView,contracts:contractView,value:valueView,local:localView,people:peopleView};
 board=build[section]();
 board.plot=comparison();
 const a=board,mode=areaName(section),full=['local','people','contracts','competition'].includes(section);
 const need=full&&!all[0].full;
 const alerts=need?t('This nine-column file has no extended fields. Use the extended template for this view.','هذا الملف من تسعة أعمدة ولا يشمل الحقول الإضافية. استخدم النموذج الموسّع لهذه اللوحة.'):'';
 const notesTitle=t('Method and limits','المنهج والحدود');
 const heading=t('Select a row to inspect the orders','اختر صفًا لمراجعة أوامره');
 const inspectLabel=t('Inspect matching orders','راجع الأوامر المطابقة');
 const stats=a.stats.map(({name,value,note,ratio})=>'<div><span>'+esc(name)+'</span><strong>'+b(value)+'</strong>'+bar(ratio)+'<small>'+b(note)+'</small></div>').join('');
 const queues=a.queues.map(({name,rows},i)=>!rows.length?'':'<button type="button" data-queue="'+i+'">'+esc(name)+' <bdi>'+orderCount(rows.length)+'</bdi></button>').join('');
 const sources=a.source?' <a href="'+a.source[0]+'" rel="noopener" target="_blank">'+esc(a.source[1])+icon('next')+'</a>':'';
 const scopeText=Array.from($('options').querySelectorAll('[data-options]:not([hidden]) label')).map(l=>{
   const field=l.querySelector('input,select');return l.firstChild.textContent+' '+(field.selectedOptions?field.selectedOptions[0].textContent:field.value);
 });
 extraBrief=['',mode,a.title,...scopeText,alerts,...a.stats.map(s=>s.name+'   '+s.value+'   '+s.note),'',a.action,a.note,...(a.plot?['',a.plot.heading,a.plot.caption,...a.plot.marks.map(m=>[m.label,m.value,m.hint].join('   '))]:[]),
   ...a.queues.filter(q=>q.rows.length).map(q=>q.name+'  '+orderCount(q.rows.length)+'  '+cash(total(q.rows))),
   'https://alghas2h-creator.github.io'+prefix+a.path,'',...rowMatrix().map(r=>r.join('   '))];
 node.innerHTML='<section class="ux-panel ux-analysis" aria-labelledby="ux-board-title"><div class="ux-row ux-between"><div>'+
    '<span class="ux-cap">'+esc(mode)+'</span><h2 tabindex="-1" id="ux-board-title">'+esc(a.title)+'</h2></div>'+
    '<a href="'+prefix+a.path+'" target="_blank" rel="noopener">'+esc(a.link)+icon('next')+'</a></div>'+
    (need?'<p class="ux-notice">'+alerts+' <button type="button" class="ux-link" id="ux-get-template">'+t('Get template','تنزيل النموذج')+icon('down')+'</button></p>':'')+
    '<div class="ux-figures">'+stats+'</div>'+
    renderPlot(board.plot)+'<div class="ux-context"><p>'+esc(a.action)+'</p>'+(section==='local'?'<p>'+esc(a.note)+sources+'</p>':
      '<details><summary>'+notesTitle+'</summary><p>'+esc(a.note)+sources+'</p></details>')+'</div>'+
    (queues?'<div class="ux-row ux-scan" role="group" aria-label="'+inspectLabel+'">'+queues+'</div>':'')+
    '<div class="ux-row ux-between"><h3 tabindex="-1" id="ux-matrix-title">'+heading+'</h3>'+
    (a.data.length?'<button type="button" class="ux-link" id="ux-board-file">'+icon('down')+t('All groups · CSV','جميع المجموعات · CSV')+'</button>':'')+
    '</div><div id="ux-matrix"></div></section>';
 if($('get-template'))$('get-template').onclick=()=>$('full-blank').click();
 displayGrid();
}
function controls(){
 for(const link of views){
   if(link.dataset.viewLink===section)link.setAttribute('aria-current','page');
   else link.removeAttribute('aria-current');
 }
 const matches=$('options').querySelector('[data-options="'+section+'"]');
 $('options').hidden=!matches;
 for(const node of $('options').querySelectorAll('[data-options]'))node.hidden=node!==matches;
 optionsOK();
}
function optionsOK(){
 const invalid=Array.from($('options').querySelectorAll('[data-options]:not([hidden]) input')).filter(f=>!f.value||!f.checkValidity());
 for(const f of $('options').querySelectorAll('input')){if(invalid.includes(f))f.setAttribute('aria-invalid','true');else f.removeAttribute('aria-invalid')}
 const field=invalid[0];
 $('option-error').textContent=field?t('Check ','تحقّق من ')+field.parentNode.firstChild.textContent+' · '+field.min+' – '+field.max:'';
 $('report').disabled=!!field||!view.length;
 return !invalid.length;
}
function setSection(next,update=true){
 if(!names.includes(next))return;
 section=next;controls();
 if($('inspect')){
   clearSlice();active='all';page=0;query='';$('find').value='';
   inspect();table();
 }else refresh();
 if(update&&location.hash!=='#'+section)history.replaceState(null,'','#'+section);
}
function startDashboards(state){
 function take(){
   const map={};
   for(const k of [...prefs,...filtered,'cover','otif','days'])map[k]=input(k);
   return {section,all:custom?all:null,goals,mode,map,cat:$('category').selectedIndex,sup:$('supplier').selectedIndex,
     active:active==='all'?null:queues[active].name,activeIndex:active,page,query,
     slice:drill?.rows.map(r=>r.id),boardPage,sorting,optionsOpen:!$('goals').hidden,importOpen:!$('import').hidden};
 }
 for(const a of views)a.addEventListener('click',e=>{
   if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();setSection(a.dataset.viewLink);
   if(window.innerWidth<=760&&$('board-title')){
     const anchor=section==='procurement'?$('kpis'):$('options').hidden?$('inspect'):$('options');
     anchor.scrollIntoView({block:'start'});
   }
 });
 window.addEventListener('hashchange',()=>setSection(location.hash.slice(1)||'procurement',false));
 for(const k of prefs){
   const f=$(k);
   f.addEventListener('change',()=>{
     if($('inspect')){clearSlice();page=0;query='';active='all';$('find').value='';inspect();table()}
     else optionsOK();
   });
 }
 $('asof').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const id=location.hash.slice(1);
 section=state?.section||(names.includes(id)?id:'procurement');
 if(state){
   if(state.all){all=state.all;custom=true}
   goals=state.goals;
   for(const k of [...prefs,'cover','otif','days'])$(k).value=state.map[k];
 }
 controls();reset();
 if(state){
   mode=state.mode;
   for(const k of filtered)$(k).value=state.map[k];
   if(!custom){
     // Translate sample labels by matching the original record, never by alphabetical rank.
     const old=ar?['Technology','Logistics','Facilities','Professional services','Operations']:['التقنية','الخدمات اللوجستية','المرافق','الخدمات المهنية','التشغيل'];
     const c=old.indexOf(state.map.category);$('category').value=c===-1?'':catList[c];
     $('supplier').value=state.map.supplier?t('Supplier ','مورّد ')+state.map.supplier.slice(-1):'';
   }
   refresh();
   if(state.optionsOpen)$('tune').click();
   if(state.importOpen)$('load').click();
   if($('inspect')&&board){
     sorting=state.sorting;boardPage=state.boardPage;displayGrid();
     if(state.slice){
       const ids=new Set(state.slice),same=g=>g.rows.length===ids.size&&g.rows.every(r=>ids.has(r.id));
       const prev=[...board.queues,...board.data,...(board.plot?.marks||[])].find(same);
       if(prev)drill={label:prev.title||prev.name||prev.label,rows:prev.rows};
     }
     if(state.active&&queues[state.activeIndex])active=state.activeIndex;
     query=state.query;$('find').value=query;page=state.page;table();
   }
   history.replaceState(null,'','#'+section);
 }
 transferLanguage(ux,'dashboard',take,mount,{anchor:'#ux-views',heading:'#ux h1',scripts:['tools','harbor','dashboard','world'],navigation:[0,1,3]});
}

// Short, labelled comparisons. A chart selection always drills to source orders.
function comparison(){
 const m=(label,rows,x,value,hint='',minor=0)=>({label,rows,x,value,hint,minor});
 let heading='',caption='',marks=[],target=null,limit=1,style='horizontal';
 if(section==='procurement'){
   heading=t('Orders by cycle length','الأوامر حسب مدة الإصدار');
   caption=t('Each bar counts orders in one day range. Select a bar to check those orders.','يمثّل كل عمود عدد الأوامر ضمن فترة. اختر عمودًا لمراجعة أوامره.');
   const ranges=[[0,0],[1,1],[2,2],[3,3],[4,4],[5,5],[6,7],[8,10],[11,Infinity]];
   marks=ranges.map(([lo,hi])=>{
     const rows=view.filter(r=>r.days>=lo&&r.days<=hi);
     const label=lo===hi?lo+'':hi===Infinity?'11+':lo+'–'+hi;
     return m(label,rows,rows.length,rows.length+'',t('calendar days','أيام تقويمية'),rows.filter(r=>r.days>goals[2]).length);
   });
   caption+=' '+t('Amber indicates orders over the target.','اللون الكهرماني للأوامر المتجاوزة للهدف.');
   limit=Math.max(...marks.map(p=>p.x));style='columns';
 }else if(section==='suppliers'){
   heading=t('Delivery at the largest suppliers','التسليم لدى أكبر المورّدين');
   caption=t('Top five by spend. The marker shows your delivery target.','أكبر خمسة حسب الإنفاق. الخط يحدّد هدف التسليم.');
   marks=setList('sup').slice(0,5).map(({k,rows})=>{
     const n=rows.filter(r=>r.otif==='Y').length,d=rows.filter(r=>r.otif!=='NA').length;
     return m(k,rows,ratio(n,d),rate(n,d,goals[1]),n + t(' / ',' من ') + d);
   });target=goals[1]/100;
 }else if(section==='spend'){
   heading=t('Cumulative supplier spend','الإنفاق التراكمي للمورّدين');
   caption=t('First six suppliers by spend. The line marks 80% of total spend. Each bar opens the orders accumulated so far.','أكبر ستة مورّدين حسب الإنفاق. يحدّد الخط 80٪ من الإجمالي. يفتح كل شريط أوامر المجموعة حتى ترتيبه.');
   const suppliers=setList('sup'),spend=total(view);
   let n=0,items=[];
   marks=suppliers.slice(0,6).map(({k,rows,sum},i)=>{
     items=items.concat(rows);n+=sum;
     return m(t('Top ','أعلى ')+(i+1),items,n/spend,pct(n,spend),cash(n));
   });target=.8;
 }else if(section==='competition'){
   heading=t('Competitive awards by participation','الترسيات التنافسية حسب المشاركة');
   caption=t('Each competitive event appears in one group. Opening a group shows the linked orders.','تظهر كل عملية تنافسية في مجموعة واحدة. افتح المجموعة لرؤية الأوامر المرتبطة.');
   const events=setList('event',view.filter(r=>['OPEN','SELECTIVE'].includes(r.method)));
   if(!events.length)return null;
   marks=[t('One response','متنافس واحد'),t('Several bids, one qualified','عدة عروض ومؤهّل واحد'),t('Several qualified','عدة مؤهّلين'),t('Counts missing','الأعداد ناقصة')].map((label,i)=>{
     const match=events.filter(({rows:[r]})=>(!r.bidders?3:r.bidders===1?0:r.qualified===1?1:2)===i);
     return m(label,match.flatMap(e=>e.rows),match.length/events.length,num(match.length),pct(match.length,events.length));
   });
 }else if(section==='contracts'){
   const start=date(input('asof')),window=get('notice'),groups=setList('agreement',view.filter(r=>r.agreement));
   if(!groups.length)return null;
   heading=t('Contract notice horizon','مواعيد إشعارات العقود');
   caption=t('Distinct agreements by contractual notice date. Linked spend is shown below each count.','العقود المختلفة حسب موعد الإشعار التعاقدي. يظهر الإنفاق المرتبط تحت كل عدد.');
   marks=[t('Date passed','مضى الموعد'),t('Within window','ضمن المدة'),t('Later','لاحقًا'),t('No date','بلا موعد')].map((label,i)=>{
     const a=groups.filter(({rows:[r]})=>(!r.notice?3:date(r.notice)<start?0:date(r.notice)<=start+window?1:2)===i),rows=a.flatMap(g=>g.rows);
     return m(label,rows,a.length/groups.length,num(a.length),cash(total(rows)));
   });
 }else if(section==='value'){
   heading=t('Largest net differences','أكبر الفروق الصافية');
   caption=t('By absolute difference. Amber is adverse and green is favourable. Select a group to verify its matched orders.','بحسب القيمة المطلقة للفرق. الكهرماني لغير صالح المشتري والأخضر لصالحه. افتح المجموعة للتحقق من الأوامر المقارنة.');
   marks=listFor(input('vgroup')).map(({k,rows})=>{
     const matched=values(rows,'base'),diff=sum(matched,r=>r.base-r.cost);
     return m(labelOf(input('vgroup'),k),matched,diff,(diff>0?'+':'')+cash(diff));
   }).filter(p=>p.rows.length).sort((a,b)=>Math.abs(b.x)-Math.abs(a.x)).slice(0,5);
   style='signed';limit=Math.max(...marks.map(p=>Math.abs(p.x)),1);
 }else if(section==='local'){
   heading=t('Where is evidence incomplete?','أين تنقص الأدلة؟');
   caption=t('Five largest eligible amounts. Green is the evidenced share of eligible SAR. The amount below each bar is still unsupported.','أكبر خمسة مبالغ مؤهلة. الأخضر نسبة الموثّق من المبلغ المؤهل، وتحتها المبلغ المتبقي بلا إثبات.');
   const key=input('lgroup');
   marks=setList(key,view.filter(r=>r.eligible)).map(({k,rows})=>{
     const amount=sumField(rows,'eligible'),recorded=sumField(values(rows,'verified'),'eligible');
     return {...m(labelOf(key,k),rows,recorded/amount,pct(recorded,amount),cash(amount-recorded)),amount};
   }).sort((a,b)=>b.amount-a.amount).slice(0,5);
 }else if(section==='people'){
   heading=t('Recorded hours by month','الساعات المسجّلة حسب الشهر');
   caption=t('Up to 12 most recent months. Line = productive capacity for this scope. A dash means missing hours.','آخر 12 شهرًا كحد أقصى. الخط للطاقة الإنتاجية لهذا النطاق. الشرطة تعني غياب بيانات الساعات.');
   const dateTo=new Date(input('to')+'-01T00:00:00Z'),counts=Math.min(spanMonths(),12);
   const capacity=Math.round(get('team')*100)*Math.round(get('capacity')*100)/100;
   for(let i=counts-1;i>=0;i--){
     const d=new Date(dateTo);d.setUTCMonth(d.getUTCMonth()-i);
     const k=d.toISOString().slice(0,7),rows=values(view.filter(r=>r.m===k),'effort');
     const raw=rows.length?sumField(rows,'effort'):null;
     marks.push(m(k.slice(2,4)+'/'+k.slice(5),rows,raw,money(raw),month(k),raw===null?0:Math.max(0,raw-capacity)));
   }
   if(!marks.some(p=>p.rows.length))return null;
   limit=Math.max(capacity,...marks.map(p=>p.x));target=capacity/limit;style='columns';
 }
 if(!marks.length)return null;
 return {heading,caption,marks,target,limit,style};
}
function renderPlot(p){
 if(!p)return '';
 const {heading,caption,marks,target,limit,style}=p;
 const vertical=style==='columns',signed=style==='signed',rtlBar=ar&&!vertical&&!signed;
 const bars=marks.map(({label,rows,x,value,hint,minor},i)=>{
   const size=x===null?0:Math.min(1,Math.abs(x)/limit);
   const warn=minor/limit;
   // Place the bar and its target in the same coordinate system for either reading direction.
   const origin=signed?(x<0?200-200*size:200):rtlBar?400*(1-size):0;
   const marker=target===null?null:400*(rtlBar?1-target:target);
   const tick=target===null?'':vertical?'<path d="M0 '+(100-100*target)+'h50" stroke="#123857" stroke-width="2" stroke-dasharray="4 2"/>':
       '<line y1="0" y2="16" x1="'+marker+'" x2="'+marker+'" stroke="#092f43" stroke-width="3"/>';
   const graphic=vertical?
     '<svg viewBox="0 0 50 100" preserveAspectRatio="none" aria-hidden="true"><rect width="50" height="100" rx="4" fill="#e8f2ee"/>'+
     '<rect x="6" width="38" y="'+(100-100*size)+'" height="'+(100*size)+'" rx="3" fill="#007568"/>'+
     (warn?'<rect x="6" width="38" y="'+(100-100*size)+'" height="'+(warn*100)+'" rx="2" fill="#ba630c"/>':'')+tick+'</svg>':
     '<svg viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"'+(rtlBar?' class="ux-rtl-bar"':'')+'><rect y="2" width="400" height="12" rx="6" fill="#e5f0ec"/>'+
      '<rect x="'+origin+'" width="'+(signed?200:400)*size+'" y="2" height="12" rx="4" fill="'+(signed&&x<0?'#ac5609':'#007568')+'"/>'+
      (signed?'<path d="M200 0v16" stroke="#16384d" stroke-width="3"/>':tick)+'</svg>';
   return '<button type="button" data-plot="'+i+'"'+(!rows.length?' disabled':'')+' title="'+esc([label,value,hint,orderCount(rows.length)].filter(v=>v!=='').join(' · '))+'">'+
     '<span>'+b(label)+'</span>'+graphic+'<strong>'+b(value)+(hint&&!vertical?'<small>'+b(hint)+'</small>':'')+'</strong><span class="ux-sr">'+esc((vertical?hint+' · ':'')+orderCount(rows.length))+'</span></button>';
 }).join('');
 return '<figure class="ux-plot"><figcaption><h3>'+esc(heading)+'</h3><p>'+esc(caption)+'</p></figcaption><div class="ux-plot-'+style+'">'+bars+'</div></figure>';
}

function reset(){
 const periods=uniques('m');
 for(const s of ['from','to'])options(s,periods);
 $('to').value=periods.at(-1);
 options('category',uniques('cat'),t('All categories','كل الفئات'));
 options('supplier',uniques('sup'),t('All suppliers','كل المورّدين'));
 mode='cat';refresh();
}
function chart(data){
 const title=t('Spend by release month','الإنفاق حسب شهر الإصدار'), note=t('Select a month to filter','اختر شهرًا للتصفية');
 const groups=data.sort(([a],[b])=>a.localeCompare(b)), peak=Math.max(...groups.map(x=>x[1]));
 const tick=n=>n>=1e8?num(n/1e8,1)+'M':n>=1e5?num(n/1e5,1)+'k':money(n);
 const span=groups.map(([k,n])=>{
  const h=Math.max(.65,n/peak*122),label=month(k)+' · '+cash(n);
  const short=monthShort.format(new Date(k+'-01T00:00:00Z'));
  return '<button data-month="'+k+'" aria-label="'+short+' '+k.slice(2,4)+' · '+label+'" title="'+label+'"><svg width="38" height="128" viewBox="0 0 38 128" aria-hidden="true"><rect x="3" y="'+(127-h)+'" width="32" height="'+h+'" rx="4" fill="'+(n===peak?'#076e66':'#398d88')+'"/></svg><span>'+short+'</span><small> '+k.slice(2,4)+'</small></button>';
 }).join('');
 return '<div class="ux-panel"><div class="ux-row ux-between"><h2>'+title+'</h2><small>'+sar+'</small></div><div class="ux-flexchart"><div aria-hidden="true" class="ux-axis"><span>'+tick(peak)+'</span><span>'+tick(Math.round(peak/2))+'</span><span>0</span></div><div class="ux-over"><div class="ux-bars">'+span+'</div></div></div><div class="ux-row ux-between"><small id="ux-hint">'+note+'</small><details><summary>'+t('Data table','جدول البيانات')+'</summary><dl>'+groups.map(([m,n])=>'<div><dt>'+month(m)+'</dt><dd>'+b(cash(n))+'</dd></div>').join('')+'</dl></details></div></div>';
}
const hues=['#0a3154','#08776c','#cd8232','#5678b4','#8fcab9','#9679aa'];
function mix(){
 const items=group(view,mode), spend=total(view), top=items.slice(0,5);
 if(items.length>5)top.push([t('Other','أخرى'),sum(items.slice(5),x=>x[1])]);
 let progress=0;
 const arcs=top.map(([,n],i)=>{
  const ratio=n/spend*100, tag='<circle r="46" cx="55" cy="55" pathLength="100" stroke="'+hues[i]+'" stroke-dasharray="'+Math.max(0,ratio-(top.length>1?.65:0))+' 100" stroke-dashoffset="-'+progress+'"/>';
  progress+=ratio;return tag;
 }).join('');
 const key=top.map(([s,n],i)=>{
  const v='<svg aria-hidden="true" width="11" height="11"><circle r="5" cx="5.5" cy="5.5" fill="'+hues[i]+'"/></svg>'+b(s)+'<strong>'+pct(n,spend)+'</strong>';
  return i===5?'<div>'+v+'</div>':'<button data-part="'+i+'" title="'+esc(cash(n))+'">'+v+'</button>';
 }).join('');
 return '<div class="ux-row ux-between"><h2>'+t('Spend mix','توزيع الإنفاق')+'</h2><div class="ux-seg">'+['cat','sup'].map((k,i)=>'<button data-mode="'+k+'" aria-pressed="'+(k===mode)+'">'+(i?t('Suppliers','المورّدون'):t('Categories','الفئات'))+'</button>').join('')+'</div></div><div class="ux-mix"><div class="ux-ring" aria-hidden="true"><svg viewBox="0 0 110 110" fill="none" stroke-width="15"><g transform="rotate(-90 55 55)">'+arcs+'</g></svg><strong>'+items.length+'</strong></div><div class="ux-key">'+key+'</div></div>';
}

function refresh(){
 const from=$('from').value,to=$('to').value, cat=$('category').value,sup=$('supplier').value;
 view=all.filter(r=>r.m>=from&&r.m<=to&&(!cat||cat===r.cat)&&(!sup||sup===r.sup));
 const n=view.length, result=$('result');
 result.setAttribute('aria-busy','false');clearSlice();active='all';page=0;query='';
 $('report').disabled=!n;
 $('source').textContent=custom?t('Local CSV','ملف محلي'):t('Fictional data','بيانات افتراضية');
 $('demo').hidden=!custom;
 $('scope').textContent=orderCount(n,true)+t(' · SAR excluding VAT',' · ريال سعودي قبل الضريبة');
 lines=['SS Sphere  /  '+ux.querySelector('h1').textContent,$('source').textContent,$('scope').textContent,from+' — '+to,cat||t('All categories','كل الفئات'),sup||t('All suppliers','كل المورّدين'),''];
 if(!n){
  const msg=from>to?t('The start month must precede or match the end month.','يجب ألا يسبق شهر النهاية شهر البداية.'):t('No orders match these filters. Try another selection.','لا توجد أوامر مطابقة. جرّب خيارات أخرى.');
  result.innerHTML='<div class="ux-panel" role="alert">'+msg+' '+btn('reset',t('Reset filters','إعادة ضبط الفلاتر'))+'</div>';return;
 }
 const spend=total(view),covered=total(view.filter(r=>r.contract==='Y')),eligible=view.filter(r=>r.base!==null);
 const net=eligible.length?sum(eligible,r=>r.base-r.cost):null,assessed=view.filter(r=>r.otif!=='NA').length,ok=view.filter(r=>r.otif==='Y').length;
 const days=sum(view,r=>r.days), [main,share]=group(view,'sup')[0],vendors=group(view,'sup').length;
 const count=(v,d)=>v+t(' / ',' من ')+d;
 const minimum=goal=>t('Target ≥ ','الحد الأدنى ')+goal+'%';
 // The minimum increase in contracted spend at a fixed denominator, in whole halalas.
 const gap=Math.ceil((spend*goals[0]-covered*100)/100);
 const shortfall=gap>0?' · '+t('Shortfall ','الفجوة ')+cash(gap):'';
 const marks=[
 ['chart',t('Invoiced spend','الإنفاق المفوتر'),money(spend),sar+' · '+supplierCount(vendors)],
 ['price',t('Net variance','صافي الفرق'),money(net),sar+' · '+count(eligible.length,n)+' '+t('with baseline','بمرجع'),net===null?null:net>=0],
 ['contract',t('Contract coverage','التغطية التعاقدية'),rate(covered,spend,goals[0]),minimum(goals[0])+shortfall,covered*100>=spend*goals[0]],
 ['truck',t('On time in full','التسليم الكامل في الموعد'),rate(ok,assessed,goals[1]),count(ok,assessed)+' · '+minimum(goals[1]),assessed?ok*100>=goals[1]*assessed:null],
 ['clock',t('PO cycle','مدة إصدار الأمر'),dayCount(atTarget(days,n,goals[2])),t('Target ≤ ','الحد الأقصى ')+dayCount(String(goals[2])),days<=goals[2]*n]
 ];
 const kpis=marks.map(([symbol,name,value,note,good],i)=>{
  const state=good===undefined?'':good===null?t('No data','غير متاح'):i===1?(net===0?t('Even','متعادل'):good?t('Favourable','إيجابي'):t('Adverse','سلبي')):good?t('Met','محقق'):t('Review','للمراجعة');
  lines.push(name+'   '+value+'   '+note+'   '+state);
  return '<div class="ux-panel ux-kpi"><div class="ux-row ux-between">'+icon(symbol)+(state?'<small class="'+(good===false?'warn':'')+'">'+state+'</small>':'')+'</div><h2>'+name+'</h2><strong><bdi dir="'+(ar&&symbol==='clock'?'rtl':'ltr')+'">'+esc(value)+'</bdi></strong><span>'+esc(note)+'</span></div>';
 }).join('');
 queues=[
 ['coverage',t('Outside contract','خارج العقود'),r=>r.contract==='N'],
 ['delivery',t('Late or incomplete','تسليم متأخر أو ناقص'),r=>r.otif==='N'],
 ['value',t('Above reference cost','أعلى من التكلفة المرجعية'),r=>r.base!==null&&r.cost>r.base],
 ['cycle',t('Over cycle target','تجاوز مدة الإصدار'),r=>r.days>goals[2]],
 ['value',t('Missing reference','مرجع غير متوفر'),r=>r.base===null],
 ['delivery',t('Unassessed delivery','تسليم غير مُقيّم'),r=>r.otif==='NA']
 ].map(([key,name,f])=>{const rows=view.filter(f);return {key,name,rows,amount:total(rows)}}).filter(q=>q.rows.length).sort((a,b)=>b.amount-a.amount);
 const heading=t('Review priorities','أولويات المراجعة'),note=t('Ordered by affected spend. Orders may appear in more than one group.','مرتّبة حسب الإنفاق المتأثر. قد يتكرر الأمر في أكثر من مجموعة.');
 const leading=t('Largest supplier','أكبر مورّد')+' · '+main+' · '+pct(share,spend);
 lines.push('',t('Spend covered','الإنفاق المغطى')+'   '+cash(covered),leading,t('Variance is not validated savings.','الفرق ليس وفرًا معتمدًا.'),'',heading,note);
 const href=ux.querySelector('.ux-links a').getAttribute('href');
 const qhtml=queues.map(({key,name,rows,amount},i)=>{
  lines.push(name+'   '+cash(amount)+'   '+orderCount(rows.length));
  return '<div class="ux-queue"><strong>'+name+'</strong>'+b(cash(amount))+btn('q'+i,orderCount(rows.length))+'<a href="'+href+'#'+key+'">'+t('Review guide','دليل المراجعة')+icon('next')+'</a></div>';
 }).join('');
 for(const [k,title] of [['m',t('Month','الشهر')],['cat',t('Category','الفئة')],['sup',t('Supplier','المورّد')]]){
  lines.push('',title);
  for(const [name,amount] of group(view,k).sort((a,b)=>k==='m'?a[0].localeCompare(b[0]):b[1]-a[1]))lines.push(name+'   '+cash(amount)+'   '+pct(amount,spend));
 }
 lines.push('',t('Decision / Owner / Due date','القرار / المسؤول / الموعد'),'___________________________________');
 result.innerHTML='<div id="ux-kpis">'+kpis+'</div><div id="ux-charts">'+chart(group(view,'m'))+'<div class="ux-panel" id="ux-breakdown">'+mix()+'</div></div>'+
 '<div id="ux-inspect"></div><div class="ux-panel" id="ux-queuebox"><div class="ux-row ux-between"><h2>'+heading+'</h2><a href="'+href+'#resilience">'+b(leading)+icon('next')+'</a></div><p>'+note+'</p>'+(qhtml||t('No exceptions in these checks.','لا توجد استثناءات ضمن هذه الفحوص.'))+'</div>'+
 '<div class="ux-panel" id="ux-ledger"><div class="ux-row ux-between"><h2 tabindex="-1" id="ux-list-title"></h2>'+btn('clear',t('All filtered orders','كل الأوامر المطابقة'))+'</div><div class="ux-row ux-between"><input id="ux-find" type="search" autocomplete="off" placeholder="'+t('Find order ID','ابحث برقم الأمر')+'" aria-label="'+t('Find order ID','ابحث برقم الأمر')+'">'+btn('export',icon('down')+t('Export rows · CSV','تنزيل الصفوف · CSV'))+'</div><div id="ux-table"></div></div>';
 $('find').oninput=()=>{query=$('find').value.trim().toLowerCase();page=0;table()};
 for(const el of ux.querySelectorAll('[data-month]')){
  el.onmouseenter=el.onfocus=()=>$('hint').textContent=el.title;
  el.onmouseleave=el.onblur=()=>$('hint').textContent=t('Select a month to filter','اختر شهرًا للتصفية');
 }
 for(const a of ux.querySelectorAll('a[href*="excellence/"],a[href*="Library-"]')){
  a.target='_blank';a.rel='noopener';a.title=t('Opens a guide in a new tab','يفتح الدليل في علامة تبويب جديدة');
 }
 inspect();table();
}
function listed(){
 return (drill?drill.rows:active==='all'?view:queues[active].rows).filter(r=>r.id.toLowerCase().includes(query)).slice().sort((a,b)=>b.cost-a.cost);
}
function table(){
 const rows=listed(),start=page*10, n=rows.length;
 $('list-title').textContent=drill?drill.label:active==='all'?t('Order detail','تفاصيل الأوامر'):queues[active].name;
 const heads=t(['Order','Released','Category','Supplier','Spend','Baseline','Contract','OTIF','Days'],['الأمر','الإصدار','الفئة','المورّد','الإنفاق','المرجع','عقد','تسليم كامل في الموعد','الأيام']);
 const yn=x=>x==='Y'?t('Yes','نعم'):x==='N'?t('No','لا'):'—';
 const details=ledgerFields();
 heads.push(...details.map(d=>d[0]));
 const body=rows.slice(start,start+10).map(r=>'<tr>'+[r.id,r.rel,r.cat,r.sup,money(r.cost),money(r.base),yn(r.contract),yn(r.otif),r.days,...details.map(d=>d[1](r))].map(x=>'<td>'+b(x)+'</td>').join('')+'</tr>').join('');
 ux.querySelector('[data-do="export"]').disabled=!n;
 $('table').innerHTML=(n?'<div class="ux-over" tabindex="0" role="region" aria-labelledby="ux-list-title"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>':'')+
 '<div class="ux-row ux-between"><span role="status">'+(n?(start+1)+'–'+Math.min(n,start+10)+t(' / ',' من ')+n:t('No matches','لا توجد نتائج'))+'</span><div class="ux-row">'+(page>0?btn('back',t('Previous','السابق')):'')+(start+10<n?btn('next',t('Next','التالي')):'')+'</div></div>';
}
$('result').onclick=e=>{
 const button=e.target.closest('button');if(!button)return;
 if(button.closest('#ux-inspect')){handleInspect(button);return}
 const {do:k,mode:m,month:period,part}=button.dataset;
 if(m){mode=m;$('breakdown').innerHTML=mix();ux.querySelector('[data-mode="'+m+'"]').focus();return}
 if(period){$('from').value=$('to').value=period;refresh();$('from').focus();return}
 if(part!==undefined){const f=$(mode==='cat'?'category':'supplier');f.value=group(view,mode)[+part][0];refresh();f.focus();return}
 if(k==='reset'){reset();$('from').focus();return}
 if(k==='export'){download('orders.csv',rowsCSV(listed()));return}
 if(k==='next'||k==='back')page+=k==='next'?1:-1;
 else{drill=null;active=k==='clear'?'all':Number(k.slice(1));page=0;query=$('find').value=''}
 table();$('list-title').focus();$('ledger').scrollIntoView({block:'start'});
};
for(const [trigger,panel] of [['load','import'],['tune','goals']])$(trigger).onclick=()=>{
 $(panel).hidden=!$(panel).hidden;$(trigger).setAttribute('aria-expanded',!$(panel).hidden);
};
for(const id of ['from','to','category','supplier'])$(id).onchange=refresh;
$('reset').onclick=reset;
$('apply').onclick=()=>{
 const fields=['cover','otif','days'].map($);
 for(const f of fields)if(!f.value||!f.checkValidity()){
  $('confirm').textContent=t('Use 0–100% and 1–365 whole days. Targets unchanged.','أدخل 0–100٪ ومدة من 1 إلى 365 يومًا بأعداد صحيحة. لم تتغير الأهداف.');f.focus();return;
 }
 goals=fields.map(f=>Number(f.value));refresh();$('confirm').textContent=t('Targets applied.','تم تطبيق الأهداف.');
};
$('report').onclick=()=>download('brief-'+(ar?'AR':'EN')+'.txt',[...lines,...extraBrief].join('\r\n'));
$('full-example').onclick=()=>download('extended-example.csv',fullDemo);
$('full-blank').onclick=()=>download('extended-template.csv',extended+'\r\n');
$('example').onclick=()=>download('example.csv',demo);
$('blank').onclick=()=>download('template.csv',header+'\r\n');
let generation=0;
$('demo').onclick=()=>{generation++;all=parse(fullDemo);custom=false;$('error').textContent='';$('file').value='';reset();$('load').focus()};
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;
 const current=++generation;$('file').value='';
 $('error').textContent='';
 try{
  if(f.size>2097152||!f.name.toLowerCase().endsWith('.csv'))throw Error(t('Choose a CSV up to 2 MiB.','اختر ملف CSV حتى 2 ميبيبايت.'));
  const data=await f.arrayBuffer();
  if(current!==generation)return;
  const next=parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
  all=next;custom=true;reset();if(!$('import').hidden)$('load').click();$('load').focus();
 }catch(err){
  $('error').textContent=(err instanceof TypeError?t('Use UTF-8.','استخدم UTF-8.'):err.message)+' · '+t('Data unchanged.','لم تتغير البيانات.');
 }
};
startDashboards(initial);
}
mount();
})();
